package com.simpc.app.overlay

/**
 * Pure Kotlin state tracker for the system-wide Floating PC Taskbar (Sentio Desktop style).
 * Tracks recently launched packages (most recent first, deduplicated, bounded) and whether
 * the floating bar should be visible (hidden while SimPC's own full Taskbar is in foreground).
 */
class FloatingTaskbarState(private val maxRecent: Int = 6) {

    private val recentPackages = ArrayDeque<String>()

    var isSimPcForeground: Boolean = true
        private set

    var isCollapsed: Boolean = false
        private set

    fun recordLaunchedPackage(packageName: String) {
        if (packageName.isBlank()) return
        recentPackages.remove(packageName)
        recentPackages.addFirst(packageName)
        while (recentPackages.size > maxRecent) {
            recentPackages.removeLast()
        }
    }

    fun getRecentPackages(): List<String> = recentPackages.toList()

    fun setSimPcForeground(inForeground: Boolean) {
        isSimPcForeground = inForeground
    }

    fun toggleCollapsed(): Boolean {
        isCollapsed = !isCollapsed
        return isCollapsed
    }

    fun setCollapsed(collapsed: Boolean) {
        isCollapsed = collapsed
    }

    /**
     * Floating overlay taskbar is visible ONLY when SimPC is NOT in foreground
     * (so the user never sees two stacked taskbars!).
     */
    fun shouldShowOverlay(overlayEnabled: Boolean): Boolean {
        return overlayEnabled && !isSimPcForeground
    }
}

