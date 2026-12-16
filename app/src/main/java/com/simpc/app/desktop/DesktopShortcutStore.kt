package com.simpc.app.desktop

import android.content.Context

/**
 * Persists package names pinned as desktop icons on the SimPC PC wallpaper.
 */
class DesktopShortcutStore(context: Context) {

    private val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    fun loadPinnedPackages(): List<String> {
        val raw = prefs.getString(KEY_PINNED, null) ?: return emptyList()
        return raw.split('|').filter { it.isNotBlank() }
    }

    fun hasInitialized(): Boolean = prefs.getBoolean(KEY_INITIALIZED, false)

    fun savePinnedPackages(packages: List<String>) {
        prefs.edit()
            .putString(KEY_PINNED, packages.distinct().joinToString("|"))
            .putBoolean(KEY_INITIALIZED, true)
            .apply()
    }

    fun togglePin(packageName: String): Boolean {
        val list = loadPinnedPackages().toMutableList()
        val pinnedNow = if (list.contains(packageName)) {
            list.remove(packageName)
            false
        } else {
            list.add(packageName)
            true
        }
        savePinnedPackages(list)
        return pinnedNow
    }

    companion object {
        private const val PREFS_NAME = "simpc_desktop_shortcuts"
        private const val KEY_PINNED = "pinned_packages"
        private const val KEY_INITIALIZED = "initialized_v2"
    }
}

