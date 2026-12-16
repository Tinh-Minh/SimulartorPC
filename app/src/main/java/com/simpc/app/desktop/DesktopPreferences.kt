package com.simpc.app.desktop

import android.content.Context

enum class DesktopIconSize(val label: String, val iconDp: Int, val cellWidthDp: Int) {
    COMPACT("Nhỏ (DeX)", 30, 66),
    MEDIUM("Vừa", 36, 76),
    LARGE("Lớn", 44, 88)
}

enum class DexDpiScale(val label: String, val multiplier: Float, val minDpi: Int, val maxDpi: Int) {
    COMPACT("Nhỏ (DeX PC)", 0.50f, 140, 210),
    BALANCED("Vừa", 0.65f, 170, 260),
    LARGE("Lớn", 0.82f, 210, 320)
}

/**
 * Persists Samsung DeX-style customization preferences:
 * - Desktop & Start Menu icon size
 * - VirtualDisplay DPI scale (controls how compact icons & UI inside launched apps appear!)
 * - Auto-enter Mode 2 (PC Game) when external keyboard/mouse is connected and a game window is opened
 */
class DesktopPreferences(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    var iconSize: DesktopIconSize
        get() = DesktopIconSize.entries.firstOrNull { it.name == prefs.getString(KEY_ICON_SIZE, null) }
            ?: DesktopIconSize.COMPACT
        set(value) {
            prefs.edit().putString(KEY_ICON_SIZE, value.name).apply()
        }

    var dpiScale: DexDpiScale
        get() = DexDpiScale.entries.firstOrNull { it.name == prefs.getString(KEY_DPI_SCALE, null) }
            ?: DexDpiScale.COMPACT
        set(value) {
            prefs.edit().putString(KEY_DPI_SCALE, value.name).apply()
        }

    var autoGameModeOnPeripheral: Boolean
        get() = prefs.getBoolean(KEY_AUTO_GAME_MODE, true)
        set(value) {
            prefs.edit().putBoolean(KEY_AUTO_GAME_MODE, value).apply()
        }

    /**
     * Global default window scaling mode. Defaults to [WindowScaleMode.FIT_16_9] so EVERY game
     * and app displays 100% intact horizontally & vertically at every resized window dimension.
     */
    var defaultScaleMode: WindowScaleMode
        get() = WindowScaleMode.entries.firstOrNull { it.name == prefs.getString(KEY_DEFAULT_SCALE_MODE, null) }
            ?: WindowScaleMode.FIT_16_9
        set(value) {
            prefs.edit().putString(KEY_DEFAULT_SCALE_MODE, value.name).apply()
        }

    /** Defaults to true so SimPC opens straight into Laptop horizontal orientation! */
    var laptopLandscapeDefault: Boolean
        get() = prefs.getBoolean(KEY_LAPTOP_LANDSCAPE, true)
        set(value) {
            prefs.edit().putBoolean(KEY_LAPTOP_LANDSCAPE, value).apply()
        }

    /** Defaults to true so the system-wide Sentio-style Floating PC Taskbar is enabled by default! */
    var floatingTaskbarEnabled: Boolean
        get() = prefs.getBoolean(KEY_FLOATING_TASKBAR, true)
        set(value) {
            prefs.edit().putBoolean(KEY_FLOATING_TASKBAR, value).apply()
        }

    var hasPromptedOverlayPermission: Boolean
        get() = prefs.getBoolean(KEY_PROMPTED_OVERLAY, false)
        set(value) {
            prefs.edit().putBoolean(KEY_PROMPTED_OVERLAY, value).apply()
        }

    fun getScaleModeForPackage(packageName: String): WindowScaleMode {
        val raw = prefs.getString("$KEY_PKG_SCALE_PREFIX$packageName", null)
        return WindowScaleMode.entries.firstOrNull { it.name == raw } ?: defaultScaleMode
    }

    fun setScaleModeForPackage(packageName: String, mode: WindowScaleMode) {
        prefs.edit().putString("$KEY_PKG_SCALE_PREFIX$packageName", mode.name).apply()
    }

    companion object {
        private const val PREFS_NAME = "simpc_dex_prefs"
        private const val KEY_ICON_SIZE = "desktop_icon_size"
        private const val KEY_DPI_SCALE = "dex_dpi_scale"
        private const val KEY_AUTO_GAME_MODE = "auto_game_mode_peripheral"
        private const val KEY_DEFAULT_SCALE_MODE = "default_window_scale_mode"
        private const val KEY_PKG_SCALE_PREFIX = "pkg_scale_mode_"
        private const val KEY_LAPTOP_LANDSCAPE = "laptop_landscape_default"
        private const val KEY_FLOATING_TASKBAR = "floating_taskbar_enabled"
        private const val KEY_PROMPTED_OVERLAY = "prompted_overlay_permission"
    }
}

