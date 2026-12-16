package com.simpc.app.desktop

import android.content.Context
import android.view.Surface
import com.simpc.app.apps.InstalledAppInfo
import com.simpc.app.display.TileSession
import com.simpc.app.display.TileSnapshot
import com.simpc.app.shizuku.ISimPcShellService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class DesktopWindowState(
    val windowId: Int,
    val app: InstalledAppInfo,
    val bounds: WindowRect,
    val restoreBounds: WindowRect,
    val isMaximized: Boolean = false,
    val isMinimized: Boolean = false,
    val zIndex: Int = 0,
    val scaleMode: WindowScaleMode = WindowScaleMode.FIT_16_9,
    val tileSnapshot: TileSnapshot
)

data class DesktopUiState(
    val windows: List<DesktopWindowState> = emptyList(),
    val focusedWindowId: Int? = null
) {
    val focusedWindow: DesktopWindowState?
        get() = windows.firstOrNull { it.windowId == focusedWindowId && !it.isMinimized }
            ?: windows.filterNot { it.isMinimized }.maxByOrNull { it.zIndex }
}

/**
 * Manages up to [MAX_WINDOWS] concurrent freeform PC-style floating windows, each backed by
 * its own live [TileSession] (`VirtualDisplay` + Shizuku).
 */
class DesktopWindowManager(private val context: Context) {

    private val sessions = LinkedHashMap<Int, TileSession>()
    private var nextWindowId = 1
    private var nextZIndex = 1

    private val _uiState = MutableStateFlow(DesktopUiState())
    val uiState: StateFlow<DesktopUiState> = _uiState.asStateFlow()

    @Volatile
    var dpiScale: DexDpiScale = DexDpiScale.COMPACT
        set(value) {
            field = value
            sessions.values.forEach { it.dpiScale = value }
        }

    fun getSession(windowId: Int): TileSession? = sessions[windowId]

    /**
     * Opens [app] in a new cascaded floating window, or restores & focuses it if already running.
     * Returns the windowId (or null if [MAX_WINDOWS] limit reached).
     */
    fun openOrFocusApp(
        app: InstalledAppInfo,
        desktopWidth: Int,
        desktopHeight: Int,
        minWidth: Int,
        minHeight: Int,
        cascadeStepPx: Int,
        initialScaleMode: WindowScaleMode = WindowScaleMode.FIT_16_9,
        chromeWidthPx: Int = 0,
        chromeHeightPx: Int = 0
    ): Int? {
        val existing = _uiState.value.windows.firstOrNull { it.app.packageName == app.packageName }
        if (existing != null) {
            bringToFront(existing.windowId)
            return existing.windowId
        }

        if (_uiState.value.windows.size >= MAX_WINDOWS) {
            return null
        }

        val id = nextWindowId++
        val z = nextZIndex++
        val rect = WindowBoundsEngine.defaultCascadedRect(
            openIndex = _uiState.value.windows.size,
            desktopWidth = desktopWidth.coerceAtLeast(minWidth),
            desktopHeight = desktopHeight.coerceAtLeast(minHeight),
            minWidth = minWidth,
            minHeight = minHeight,
            cascadeStepPx = cascadeStepPx,
            preferredContentAspect = initialScaleMode.aspectRatio,
            chromeWidthPx = chromeWidthPx,
            chromeHeightPx = chromeHeightPx
        )

        val session = TileSession(tileIndex = id, context = context.applicationContext).apply {
            dpiScale = this@DesktopWindowManager.dpiScale
        }
        sessions[id] = session

        val initialSnapshot = TileSnapshot(
            tileIndex = id,
            packageName = app.packageName,
            activityName = app.activityName,
            appLabel = app.label,
            statusMessage = "Đang khởi tạo cửa sổ..."
        )

        val window = DesktopWindowState(
            windowId = id,
            app = app,
            bounds = rect,
            restoreBounds = rect,
            zIndex = z,
            scaleMode = initialScaleMode,
            tileSnapshot = initialSnapshot
        )

        _uiState.value = DesktopUiState(
            windows = _uiState.value.windows + window,
            focusedWindowId = id
        )
        return id
    }

    /**
     * Cycles a window's scaling mode: 16:9 (Fit) -> 20:9 (Ultrawide Fit) -> 9:16 (Portrait Fit) -> Tự do (Reflow).
     */
    fun cycleWindowScaleMode(windowId: Int): Pair<String, WindowScaleMode>? {
        var result: Pair<String, WindowScaleMode>? = null
        val updated = _uiState.value.windows.map { w ->
            if (w.windowId != windowId) return@map w
            val nextMode = w.scaleMode.next()
            result = w.app.packageName to nextMode
            w.copy(scaleMode = nextMode)
        }
        if (result != null) {
            _uiState.value = _uiState.value.copy(windows = updated)
        }
        return result
    }

    fun bringToFront(windowId: Int) {
        val current = _uiState.value.windows
        if (current.none { it.windowId == windowId }) return
        val z = nextZIndex++
        val updated = current.map { w ->
            if (w.windowId == windowId) w.copy(isMinimized = false, zIndex = z) else w
        }
        _uiState.value = DesktopUiState(windows = updated, focusedWindowId = windowId)
    }

    fun minimizeWindow(windowId: Int) {
        val updated = _uiState.value.windows.map { w ->
            if (w.windowId == windowId) w.copy(isMinimized = true) else w
        }
        val nextFocus = updated.filterNot { it.isMinimized }.maxByOrNull { it.zIndex }?.windowId
        _uiState.value = DesktopUiState(windows = updated, focusedWindowId = nextFocus)
    }

    /**
     * Samsung DeX Home button behavior: minimizes all open windows cleanly to reveal Desktop
     * while keeping apps alive in the background on the Taskbar.
     */
    fun minimizeAllWindows() {
        val updated = _uiState.value.windows.map { it.copy(isMinimized = true) }
        _uiState.value = DesktopUiState(windows = updated, focusedWindowId = null)
    }

    /**
     * Exact Windows taskbar click behavior:
     * - Minimized -> restore & focus
     * - Background -> bring to front
     * - Already topmost focused -> minimize to taskbar
     */
    fun onTaskbarTabClicked(windowId: Int) {
        val win = _uiState.value.windows.firstOrNull { it.windowId == windowId } ?: return
        val currentTopId = _uiState.value.focusedWindow?.windowId
        if (win.isMinimized || currentTopId != windowId) {
            bringToFront(windowId)
        } else {
            minimizeWindow(windowId)
        }
    }

    fun toggleMaximize(windowId: Int, desktopWidth: Int, desktopHeight: Int) {
        val z = nextZIndex++
        val updated = _uiState.value.windows.map { w ->
            if (w.windowId != windowId) return@map w
            if (!w.isMaximized) {
                w.copy(
                    restoreBounds = w.bounds,
                    bounds = WindowRect(0, 0, desktopWidth, desktopHeight),
                    isMaximized = true,
                    isMinimized = false,
                    zIndex = z
                )
            } else {
                w.copy(
                    bounds = w.restoreBounds,
                    isMaximized = false,
                    isMinimized = false,
                    zIndex = z
                )
            }
        }
        _uiState.value = DesktopUiState(windows = updated, focusedWindowId = windowId)
    }

    /**
     * Updates window position/size smoothly during drag/resize without tearing down VirtualDisplay.
     */
    fun updateBoundsLive(windowId: Int, newBounds: WindowRect, exitMaximized: Boolean = true) {
        val updated = _uiState.value.windows.map { w ->
            if (w.windowId != windowId) return@map w
            val nextMax = if (exitMaximized) false else w.isMaximized
            w.copy(
                bounds = newBounds,
                restoreBounds = if (!nextMax) newBounds else w.restoreBounds,
                isMaximized = nextMax
            )
        }
        _uiState.value = _uiState.value.copy(windows = updated)
    }

    /**
     * Snaps all visible (non-minimized) windows into a clean tiled grid; users can still
     * freely drag any window edge right afterwards.
     */
    fun snapVisibleWindows(desktopWidth: Int, desktopHeight: Int, gapPx: Int = 6) {
        val visible = _uiState.value.windows.filterNot { it.isMinimized }.sortedBy { it.windowId }
        if (visible.isEmpty()) return
        val rects = WindowBoundsEngine.computeSnapGrid(visible.size, desktopWidth, desktopHeight, gapPx)
        val rectById = visible.mapIndexed { idx, w -> w.windowId to rects[idx] }.toMap()

        val updated = _uiState.value.windows.map { w ->
            val r = rectById[w.windowId] ?: return@map w
            w.copy(bounds = r, restoreBounds = r, isMaximized = false)
        }
        _uiState.value = _uiState.value.copy(windows = updated)
    }

    fun cycleFocusWindow(): Int? {
        val visible = _uiState.value.windows.filterNot { it.isMinimized }.sortedBy { it.windowId }
        if (visible.isEmpty()) return null
        val curId = _uiState.value.focusedWindow?.windowId
        val curIdx = visible.indexOfFirst { it.windowId == curId }
        val next = visible[(curIdx + 1) % visible.size]
        bringToFront(next.windowId)
        return next.windowId
    }

    /**
     * Binds or resizes the window's VirtualDisplay to match its TextureView content size,
     * launching the app on first surface creation.
     */
    fun commitWindowSurface(
        windowId: Int,
        surface: Surface,
        contentWidth: Int,
        contentHeight: Int,
        shellService: ISimPcShellService?
    ) {
        val session = sessions[windowId] ?: return
        val win = _uiState.value.windows.firstOrNull { it.windowId == windowId } ?: return
        val (targetW, targetH) = win.scaleMode.resolveDisplaySize(contentWidth, contentHeight)

        val hadDisplayBefore = session.snapshot.hasDisplay
        val updated = session.onSurfaceAvailableOrChanged(surface, targetW, targetH, shellService)
        val finalSnapshot = if (!hadDisplayBefore) {
            session.launchApp(win.app, shellService)
        } else {
            updated
        }
        publishSnapshot(windowId, finalSnapshot)
    }

    fun onWindowSurfaceDestroyed(windowId: Int, shellService: ISimPcShellService?) {
        sessions[windowId]?.onSurfaceDestroyed(shellService)
    }

    fun launchWindowFreeform(windowId: Int, shellService: ISimPcShellService?) {
        val session = sessions[windowId] ?: return
        val updated = session.launchInFreeformFallback(shellService)
        publishSnapshot(windowId, updated)
    }

    fun sendBackToWindow(windowId: Int, shellService: ISimPcShellService?): Boolean {
        return sessions[windowId]?.sendBackKey(shellService) ?: false
    }

    fun closeWindow(windowId: Int, shellService: ISimPcShellService?) {
        sessions.remove(windowId)?.closeTile(shellService)
        val remaining = _uiState.value.windows.filterNot { it.windowId == windowId }
        val nextFocus = remaining.filterNot { it.isMinimized }.maxByOrNull { it.zIndex }?.windowId
        _uiState.value = DesktopUiState(windows = remaining, focusedWindowId = nextFocus)
    }

    fun releaseAll(shellService: ISimPcShellService?) {
        sessions.values.forEach { it.releaseDisplayOnly(shellService) }
        sessions.clear()
        _uiState.value = DesktopUiState()
    }

    private fun publishSnapshot(windowId: Int, snapshot: TileSnapshot) {
        val updated = _uiState.value.windows.map { w ->
            if (w.windowId == windowId) w.copy(tileSnapshot = snapshot) else w
        }
        _uiState.value = _uiState.value.copy(windows = updated)
    }

    companion object {
        const val MAX_WINDOWS = 6
    }
}

