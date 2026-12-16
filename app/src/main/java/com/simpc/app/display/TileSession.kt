package com.simpc.app.display

import android.content.Context
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.util.Log
import android.view.KeyEvent
import android.view.Surface
import com.simpc.app.apps.InstalledAppInfo
import com.simpc.app.desktop.DexDpiScale
import com.simpc.app.shizuku.ISimPcShellService

enum class DisplayBackend {
    NONE,
    SHELL_VIRTUAL_DISPLAY,
    APP_VIRTUAL_DISPLAY,
    FREEFORM_FALLBACK
}

data class TileSnapshot(
    val tileIndex: Int,
    val displayId: Int = -1,
    val width: Int = 0,
    val height: Int = 0,
    val densityDpi: Int = 320,
    val packageName: String? = null,
    val activityName: String? = null,
    val appLabel: String? = null,
    val backend: DisplayBackend = DisplayBackend.NONE,
    val statusMessage: String? = null,
    val errorMessage: String? = null,
    val allowMode1Keyboard: Boolean = false
) {
    val hasApp: Boolean get() = !packageName.isNullOrBlank()
    val hasDisplay: Boolean get() = displayId > 0
}

/**
 * Manages a single desktop tile's VirtualDisplay lifecycle and the app/game running inside it.
 */
class TileSession(
    val tileIndex: Int,
    private val context: Context
) {
    @Volatile
    var snapshot: TileSnapshot = TileSnapshot(tileIndex = tileIndex)
        private set

    private var appOwnedVirtualDisplay: VirtualDisplay? = null
    private var currentSurface: Surface? = null
    private var lastAttachedSurface: Surface? = null
    private var lastAttachedService: ISimPcShellService? = null

    @Volatile
    var dpiScale: DexDpiScale = DexDpiScale.COMPACT

    fun computeTileDensity(width: Int, height: Int): Int {
        val baseDpi = context.resources.displayMetrics.densityDpi
        val minDim = minOf(width, height)
        val sizeFactor = when {
            minDim < 420 -> 0.85f
            minDim < 720 -> 0.95f
            else -> 1.0f
        }
        val target = (baseDpi * dpiScale.multiplier * sizeFactor).toInt()
        return target.coerceIn(dpiScale.minDpi, dpiScale.maxDpi)
    }

    /**
     * Attaches or resizes the VirtualDisplay bound to this tile's SurfaceView.
     */
    @Synchronized
    fun onSurfaceAvailableOrChanged(
        surface: Surface,
        width: Int,
        height: Int,
        shellService: ISimPcShellService?
    ): TileSnapshot {
        if (width < 64 || height < 64 || !surface.isValid) {
            return snapshot
        }
        currentSurface = surface
        val dpi = computeTileDensity(width, height)

        // If display already exists, handle surface re-attach or layout/DPI resize
        if (snapshot.displayId > 0) {
            val majorResize = kotlin.math.abs(snapshot.width - width) > 20 ||
                kotlin.math.abs(snapshot.height - height) > 20 ||
                kotlin.math.abs(snapshot.densityDpi - dpi) > 10

            when (snapshot.backend) {
                DisplayBackend.SHELL_VIRTUAL_DISPLAY -> {
                    // On Android 13-15, VirtualDisplay.resize() can leave InputDispatcher's
                    // DisplayViewport stuck at the old dimensions, causing touch offset/scaling bugs.
                    // On a major layout resize (e.g. 2H -> 2x2 or screen rotation), recreate the
                    // VirtualDisplay cleanly and move the existing task onto the fresh displayId.
                    if (majorResize && snapshot.hasApp && shellService != null) {
                        val pkg = snapshot.packageName
                        val act = snapshot.activityName
                        releaseDisplayOnly(shellService)
                        val recreated = ensureDisplayCreated(surface, width, height, dpi, shellService)
                        if (recreated.displayId > 0 && !pkg.isNullOrBlank()) {
                            runCatching {
                                shellService.launchAppOnDisplay(pkg, act ?: "", recreated.displayId)
                            }
                            snapshot = recreated.copy(
                                errorMessage = null,
                                statusMessage = "Display #${recreated.displayId} (${recreated.width}×${recreated.height})"
                            )
                        }
                        return snapshot
                    }

                    if (!majorResize && surface === lastAttachedSurface && shellService === lastAttachedService) {
                        // Fixed-aspect viewport resized visually in TextureView while VirtualDisplay
                        // dimensions & DPI stayed identical -> 0 IPC overhead, 0 game reload/flicker!
                        return snapshot
                    }

                    val attached = runCatching {
                        shellService?.setVirtualDisplaySurface(snapshot.displayId, surface) ?: false
                    }.getOrDefault(false)

                    if (attached) {
                        lastAttachedSurface = surface
                        lastAttachedService = shellService
                        val live = runCatching { shellService?.getDisplayMetrics(snapshot.displayId) }.getOrNull()
                        val actualW = if (live != null && live.size >= 2 && live[0] > 0) live[0] else width
                        val actualH = if (live != null && live.size >= 2 && live[1] > 0) live[1] else height
                        snapshot = snapshot.copy(width = actualW, height = actualH, densityDpi = dpi)
                        return snapshot
                    }
                    // Shell service may have restarted; recreate cleanly below
                    releaseDisplayOnly(shellService)
                }

                DisplayBackend.APP_VIRTUAL_DISPLAY -> {
                    val vd = appOwnedVirtualDisplay
                    if (vd != null) {
                        runCatching {
                            vd.surface = surface
                            if (majorResize) {
                                vd.resize(width, height, dpi)
                            }
                        }
                        snapshot = snapshot.copy(width = width, height = height, densityDpi = dpi)
                        return snapshot
                    }
                }

                else -> Unit
            }
        }

        // Create a fresh VirtualDisplay if an app is assigned (or pre-create when Shizuku is ready)
        if (!snapshot.hasApp) {
            snapshot = snapshot.copy(width = width, height = height, densityDpi = dpi)
            return snapshot
        }

        return ensureDisplayCreated(surface, width, height, dpi, shellService)
    }

    @Synchronized
    fun onSurfaceDestroyed(shellService: ISimPcShellService?) {
        currentSurface = null
        lastAttachedSurface = null
        // Detach surface without killing display so transient visibility/layout changes keep app alive
        if (snapshot.displayId > 0) {
            when (snapshot.backend) {
                DisplayBackend.SHELL_VIRTUAL_DISPLAY -> {
                    runCatching { shellService?.setVirtualDisplaySurface(snapshot.displayId, null) }
                }
                DisplayBackend.APP_VIRTUAL_DISPLAY -> {
                    runCatching { appOwnedVirtualDisplay?.surface = null }
                }
                else -> Unit
            }
        }
    }

    /**
     * Launches an installed app/game inside this tile's VirtualDisplay.
     */
    @Synchronized
    fun launchApp(app: InstalledAppInfo, shellService: ISimPcShellService?): TileSnapshot {
        snapshot = snapshot.copy(
            packageName = app.packageName,
            activityName = app.activityName,
            appLabel = app.label,
            errorMessage = null,
            statusMessage = "Đang khởi chạy ${app.label}..."
        )

        if (shellService == null) {
            snapshot = snapshot.copy(
                errorMessage = "Shizuku chưa kết nối. Hãy mở Shizuku để chạy ứng dụng vào ô này.",
                statusMessage = null
            )
            return snapshot
        }

        val surface = currentSurface
        if (surface == null || !surface.isValid || snapshot.width < 64 || snapshot.height < 64) {
            snapshot = snapshot.copy(
                statusMessage = "Đang chờ khung hình khởi tạo..."
            )
            return snapshot
        }

        val dpi = computeTileDensity(snapshot.width, snapshot.height)
        val afterDisplay = ensureDisplayCreated(surface, snapshot.width, snapshot.height, dpi, shellService)
        if (afterDisplay.displayId <= 0) {
            return afterDisplay
        }

        val ok = runCatching {
            shellService.launchAppOnDisplay(app.packageName, app.activityName, afterDisplay.displayId)
        }.getOrDefault(false)

        snapshot = if (ok) {
            afterDisplay.copy(
                errorMessage = null,
                statusMessage = "Display #${afterDisplay.displayId} (${afterDisplay.width}×${afterDisplay.height})"
            )
        } else {
            val detail = runCatching { shellService.lastError }.getOrDefault("Không rõ lỗi")
            afterDisplay.copy(
                errorMessage = "Không mở được ${app.label} lên Display #${afterDisplay.displayId}: $detail",
                statusMessage = null
            )
        }
        return snapshot
    }

    /**
     * Fallback: launches the tile's app in Android system Freeform windowing mode (`--windowingMode 5`).
     */
    @Synchronized
    fun launchInFreeformFallback(shellService: ISimPcShellService?): TileSnapshot {
        val pkg = snapshot.packageName ?: return snapshot
        val act = snapshot.activityName ?: ""
        if (shellService == null) {
            snapshot = snapshot.copy(errorMessage = "Cần kết nối Shizuku để mở cửa sổ nổi (Freeform).")
            return snapshot
        }
        runCatching { shellService.enableMultiWindowFlags() }
        val ok = runCatching {
            shellService.launchAppFreeform(pkg, act, 60 + tileIndex * 40, 60 + tileIndex * 40, 960, 620)
        }.getOrDefault(false)

        snapshot = if (ok) {
            snapshot.copy(
                backend = DisplayBackend.FREEFORM_FALLBACK,
                errorMessage = null,
                statusMessage = "Đã mở ${snapshot.appLabel} bằng cửa sổ Freeform hệ thống"
            )
        } else {
            val err = runCatching { shellService.lastError }.getOrDefault("ROM không hỗ trợ Freeform")
            snapshot.copy(errorMessage = "Mở Freeform thất bại: $err")
        }
        return snapshot
    }

    @Synchronized
    fun sendBackKey(shellService: ISimPcShellService?): Boolean {
        val displayId = snapshot.displayId
        if (displayId <= 0 || shellService == null) return false
        val now = android.os.SystemClock.uptimeMillis()
        val down = KeyEvent(now, now, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_BACK, 0)
        val up = KeyEvent(now, now + 20, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_BACK, 0)
        val dOk = runCatching { shellService.injectKeyEvent(down, displayId) }.getOrDefault(false)
        val uOk = runCatching { shellService.injectKeyEvent(up, displayId) }.getOrDefault(false)
        return dOk && uOk
    }

    @Synchronized
    fun toggleAllowMode1Keyboard(): TileSnapshot {
        snapshot = snapshot.copy(allowMode1Keyboard = !snapshot.allowMode1Keyboard)
        return snapshot
    }

    @Synchronized
    fun closeTile(shellService: ISimPcShellService?): TileSnapshot {
        releaseDisplayOnly(shellService)
        snapshot = TileSnapshot(
            tileIndex = tileIndex,
            width = snapshot.width,
            height = snapshot.height,
            densityDpi = snapshot.densityDpi
        )
        return snapshot
    }

    @Synchronized
    fun releaseDisplayOnly(shellService: ISimPcShellService?) {
        if (snapshot.displayId > 0 && snapshot.backend == DisplayBackend.SHELL_VIRTUAL_DISPLAY) {
            runCatching { shellService?.releaseVirtualDisplay(snapshot.displayId) }
        }
        appOwnedVirtualDisplay?.let { vd ->
            runCatching { vd.release() }
        }
        appOwnedVirtualDisplay = null
        lastAttachedSurface = null
        lastAttachedService = null
        snapshot = snapshot.copy(displayId = -1, backend = DisplayBackend.NONE)
    }

    private fun ensureDisplayCreated(
        surface: Surface,
        width: Int,
        height: Int,
        dpi: Int,
        shellService: ISimPcShellService?
    ): TileSnapshot {
        if (snapshot.displayId > 0) return snapshot

        // Primary attempt: Shell-owned VirtualDisplay via Shizuku UserService (supports SUPPORTS_TOUCH / TRUSTED tiers)
        if (shellService != null) {
            val shellDisplayId = runCatching {
                shellService.createVirtualDisplay(
                    "SimPC_Tile_${tileIndex + 1}",
                    width,
                    height,
                    dpi,
                    surface
                )
            }.getOrDefault(-1)

            if (shellDisplayId > 0) {
                lastAttachedSurface = surface
                lastAttachedService = shellService
                snapshot = snapshot.copy(
                    displayId = shellDisplayId,
                    width = width,
                    height = height,
                    densityDpi = dpi,
                    backend = DisplayBackend.SHELL_VIRTUAL_DISPLAY,
                    errorMessage = null
                )
                return snapshot
            } else {
                val shellErr = runCatching { shellService.lastError }.getOrDefault("")
                Log.w(TAG, "Tile $tileIndex shell VirtualDisplay failed ($shellErr), trying app-owned VirtualDisplay")
            }
        }

        // Fallback attempt: App-owned public VirtualDisplay (no hidden API needed; Shizuku still launches & injects!)
        return try {
            val dm = context.getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
            val flags = DisplayManager.VIRTUAL_DISPLAY_FLAG_PUBLIC or
                DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION
            val vd = dm.createVirtualDisplay(
                "SimPC_AppTile_${tileIndex + 1}",
                width,
                height,
                dpi,
                surface,
                flags
            )
            if (vd != null) {
                appOwnedVirtualDisplay = vd
                val displayId = vd.display.displayId
                Log.i(TAG, "Tile $tileIndex created App-owned VirtualDisplay #$displayId (${width}x$height)")
                snapshot = snapshot.copy(
                    displayId = displayId,
                    width = width,
                    height = height,
                    densityDpi = dpi,
                    backend = DisplayBackend.APP_VIRTUAL_DISPLAY,
                    errorMessage = null
                )
            } else {
                snapshot = snapshot.copy(
                    errorMessage = "Không thể tạo màn hình ảo (VirtualDisplay). Thử mở bằng chế độ Freeform."
                )
            }
            snapshot
        } catch (t: Throwable) {
            snapshot = snapshot.copy(
                errorMessage = "Tạo màn hình ảo thất bại: ${t.message}. Hãy thử nút Freeform."
            )
            snapshot
        }
    }

    companion object {
        private const val TAG = "TileSession"
    }
}

