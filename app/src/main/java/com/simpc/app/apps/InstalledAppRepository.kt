package com.simpc.app.apps

import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.os.Build
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class InstalledAppRepository(private val context: Context) {

    suspend fun loadLaunchableApps(): List<InstalledAppInfo> = withContext(Dispatchers.IO) {
        val pm = context.packageManager
        val mainIntent = Intent(Intent.ACTION_MAIN, null).apply {
            addCategory(Intent.CATEGORY_LAUNCHER)
        }
        val resolveInfos = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.queryIntentActivities(mainIntent, PackageManager.ResolveInfoFlags.of(0L))
        } else {
            @Suppress("DEPRECATION")
            pm.queryIntentActivities(mainIntent, 0)
        }

        val myPkg = context.packageName
        val seen = HashSet<String>()

        resolveInfos.mapNotNull { ri ->
            val activityInfo = ri.activityInfo ?: return@mapNotNull null
            val pkg = activityInfo.packageName ?: return@mapNotNull null
            if (pkg == myPkg || !seen.add(pkg)) return@mapNotNull null

            val appInfo = activityInfo.applicationInfo
            val isGame = isGamePackage(appInfo, pkg)
            val label = runCatching { ri.loadLabel(pm).toString() }.getOrDefault(pkg)
            val icon = runCatching { ri.loadIcon(pm) }.getOrNull()

            InstalledAppInfo(
                packageName = pkg,
                activityName = activityInfo.name,
                label = label,
                isGame = isGame,
                icon = icon
            )
        }.sortedWith(
            compareByDescending<InstalledAppInfo> { it.isGame }
                .thenBy(String.CASE_INSENSITIVE_ORDER) { it.label }
        )
    }

    private fun isGamePackage(appInfo: ApplicationInfo, pkg: String): Boolean {
        if (appInfo.category == ApplicationInfo.CATEGORY_GAME) return true
        @Suppress("DEPRECATION")
        if ((appInfo.flags and ApplicationInfo.FLAG_IS_GAME) != 0) return true
        val lower = pkg.lowercase()
        return KNOWN_GAME_HINTS.any { lower.contains(it) }
    }

    companion object {
        private val KNOWN_GAME_HINTS = listOf(
            "garena", "freefire", "pubg", "ig", "tencent", "riotgames",
            "mihoyo", "hoyoverse", "genshin", "konami", "ea.gp.fifamobile",
            "mojang", "minecraft", "supercell", "mobilelegends", "activision",
            "dragonboy", "ngocrong", "teamobi"
        )
    }
}

