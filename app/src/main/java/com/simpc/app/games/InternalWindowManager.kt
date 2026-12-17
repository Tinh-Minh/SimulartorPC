package com.simpc.app.games

import com.simpc.app.desktop.WindowBoundsEngine
import com.simpc.app.desktop.WindowRect
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class InternalDesktopState(
    val windows: List<InternalWindowState> = emptyList(),
    val focusedWindowId: Int? = null
) {
    val focusedWindow: InternalWindowState?
        get() = windows.firstOrNull { it.windowId == focusedWindowId && !it.isMinimized }
            ?: windows.filterNot { it.isMinimized }.maxByOrNull { it.zIndex }
}

/**
 * Manages up to [MAX_INTERNAL_WINDOWS] concurrent zero-Shizuku native PC windows
 * (built-in games with multi-account slots + multi-tab PC Web Browsers) with full
 * 8-edge free resizing, Z-order stacking, minimize-to-taskbar, maximize, and snap grid.
 */
class InternalWindowManager {

    private var nextWindowId = 1001
    private var nextZIndex = 100

    private val _state = MutableStateFlow(InternalDesktopState())
    val state: StateFlow<InternalDesktopState> = _state.asStateFlow()

    fun openGameWindow(
        game: BuiltInGameInfo,
        desktopWidth: Int,
        desktopHeight: Int,
        minWidth: Int,
        minHeight: Int,
        cascadeStepPx: Int,
        forceNewSlot: Boolean = false
    ): InternalWindowState? {
        val current = _state.value.windows
        if (!forceNewSlot && !game.supportsMultiSlot) {
            val existing = current.firstOrNull { it.appKey == game.id }
            if (existing != null) {
                bringToFront(existing.windowId)
                return existing
            }
        }
        if (current.size >= MAX_INTERNAL_WINDOWS) return null

        val usedSlots = current.filter { it.appKey == game.id }.mapTo(HashSet()) { it.slotNumber }
        var slot = 1
        while (slot in usedSlots) slot++

        val id = nextWindowId++
        val z = nextZIndex++
        val rect = WindowBoundsEngine.defaultCascadedRect(
            openIndex = current.size,
            desktopWidth = desktopWidth.coerceAtLeast(minWidth),
            desktopHeight = desktopHeight.coerceAtLeast(minHeight),
            minWidth = minWidth,
            minHeight = minHeight,
            cascadeStepPx = cascadeStepPx,
            preferredContentAspect = 16f / 9f,
            chromeWidthPx = 8,
            chromeHeightPx = 42
        )

        val title = if (slot > 1 || game.id == "dragonsoul") {
            "${game.title} (Acc #$slot)"
        } else {
            game.title
        }

        val win = InternalWindowState(
            windowId = id,
            kind = InternalWindowKind.GAME,
            appKey = game.id,
            title = title,
            initialUrl = SimPcGameCatalog.gameUrl(game, slot),
            slotNumber = slot,
            bounds = rect,
            restoreBounds = rect,
            zIndex = z,
            accentHex = game.accentHex
        )
        _state.value = InternalDesktopState(windows = current + win, focusedWindowId = id)
        return win
    }

    fun openBrowserWindow(
        initialUrl: String = DEFAULT_BROWSER_URL,
        title: String = "Trình duyệt PC",
        desktopWidth: Int,
        desktopHeight: Int,
        minWidth: Int,
        minHeight: Int,
        cascadeStepPx: Int
    ): InternalWindowState? {
        val current = _state.value.windows
        if (current.size >= MAX_INTERNAL_WINDOWS) return null

        val id = nextWindowId++
        val z = nextZIndex++
        val browserCount = current.count { it.kind == InternalWindowKind.BROWSER } + 1
        val rect = WindowBoundsEngine.defaultCascadedRect(
            openIndex = current.size,
            desktopWidth = desktopWidth.coerceAtLeast(minWidth),
            desktopHeight = desktopHeight.coerceAtLeast(minHeight),
            minWidth = minWidth,
            minHeight = minHeight,
            cascadeStepPx = cascadeStepPx
        )

        val label = if (browserCount > 1) "$title #$browserCount" else title
        val win = InternalWindowState(
            windowId = id,
            kind = InternalWindowKind.BROWSER,
            appKey = "browser_$id",
            title = label,
            initialUrl = initialUrl,
            slotNumber = browserCount,
            bounds = rect,
            restoreBounds = rect,
            zIndex = z,
            accentHex = "#38BDF8"
        )
        _state.value = InternalDesktopState(windows = current + win, focusedWindowId = id)
        return win
    }

    fun bringToFront(windowId: Int) {
        val current = _state.value.windows
        if (current.none { it.windowId == windowId }) return
        val z = nextZIndex++
        val updated = current.map { w ->
            if (w.windowId == windowId) w.copy(isMinimized = false, zIndex = z) else w
        }
        _state.value = InternalDesktopState(windows = updated, focusedWindowId = windowId)
    }

    fun minimizeWindow(windowId: Int) {
        val updated = _state.value.windows.map { w ->
            if (w.windowId == windowId) w.copy(isMinimized = true) else w
        }
        val nextFocus = updated.filterNot { it.isMinimized }.maxByOrNull { it.zIndex }?.windowId
        _state.value = InternalDesktopState(windows = updated, focusedWindowId = nextFocus)
    }

    fun minimizeAll() {
        val updated = _state.value.windows.map { it.copy(isMinimized = true) }
        _state.value = InternalDesktopState(windows = updated, focusedWindowId = null)
    }

    fun onTaskbarTabClicked(windowId: Int) {
        val win = _state.value.windows.firstOrNull { it.windowId == windowId } ?: return
        val topId = _state.value.focusedWindow?.windowId
        if (win.isMinimized || topId != windowId) {
            bringToFront(windowId)
        } else {
            minimizeWindow(windowId)
        }
    }

    fun toggleMaximize(windowId: Int, desktopWidth: Int, desktopHeight: Int) {
        val z = nextZIndex++
        val updated = _state.value.windows.map { w ->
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
        _state.value = InternalDesktopState(windows = updated, focusedWindowId = windowId)
    }

    fun updateBoundsLive(windowId: Int, newBounds: WindowRect) {
        val updated = _state.value.windows.map { w ->
            if (w.windowId != windowId) return@map w
            w.copy(bounds = newBounds, restoreBounds = newBounds, isMaximized = false)
        }
        _state.value = _state.value.copy(windows = updated)
    }

    fun updateTitle(windowId: Int, newTitle: String) {
        if (newTitle.isBlank()) return
        val updated = _state.value.windows.map { w ->
            if (w.windowId == windowId) w.copy(title = newTitle) else w
        }
        _state.value = _state.value.copy(windows = updated)
    }

    fun snapVisibleWindows(desktopWidth: Int, desktopHeight: Int, gapPx: Int = 6) {
        val visible = _state.value.windows.filterNot { it.isMinimized }.sortedBy { it.windowId }
        if (visible.isEmpty()) return
        val rects = WindowBoundsEngine.computeSnapGrid(visible.size, desktopWidth, desktopHeight, gapPx)
        val map = visible.mapIndexed { idx, w -> w.windowId to rects[idx] }.toMap()
        val updated = _state.value.windows.map { w ->
            val r = map[w.windowId] ?: return@map w
            w.copy(bounds = r, restoreBounds = r, isMaximized = false)
        }
        _state.value = _state.value.copy(windows = updated)
    }

    fun closeWindow(windowId: Int) {
        val remaining = _state.value.windows.filterNot { it.windowId == windowId }
        val nextFocus = remaining.filterNot { it.isMinimized }.maxByOrNull { it.zIndex }?.windowId
        _state.value = InternalDesktopState(windows = remaining, focusedWindowId = nextFocus)
    }

    companion object {
        const val MAX_INTERNAL_WINDOWS = 6
        const val DEFAULT_BROWSER_URL = "https://m.youtube.com"
    }
}

