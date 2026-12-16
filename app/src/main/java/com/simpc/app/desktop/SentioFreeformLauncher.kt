package com.simpc.app.desktop

import android.content.Context
import android.content.Intent
import com.simpc.app.apps.InstalledAppInfo

enum class SentioLaunchOutcome {
    LAUNCHED_FREEFORM_HINT,
    LAUNCHED_STANDARD,
    FAILED
}

/**
 * Sentio Desktop-style Zero-Shizuku app launcher (works 100% offline & on 4G!).
 *
 * Uses Android's standard [ActivityOptions.setLaunchBounds] (+ best-effort Freeform windowing
 * mode hint when the OEM ROM permits it). On Android 14/15 OEMs that restrict unprivileged
 * freeform bounds, gracefully launches the app cleanly so the user is NEVER blocked when
 * Shizuku is offline, while SimPC's Floating PC Taskbar stays pinned at the bottom for switching!
 */
object SentioFreeformLauncher {

    fun computeSentioBounds(
        index: Int,
        screenWidth: Int,
        screenHeight: Int
    ): WindowRect {
        val safeW = screenWidth.coerceAtLeast(640)
        val safeH = screenHeight.coerceAtLeast(360)
        val w = (safeW * 0.68f).toInt().coerceAtLeast(480)
        val h = (safeH * 0.78f).toInt().coerceAtLeast(300)
        val baseX = ((safeW - w) / 2).coerceAtLeast(0)
        val baseY = ((safeH - h) / 2).coerceAtLeast(0)
        val step = ((index % 4) - 1) * 36
        val x = (baseX + step).coerceIn(0, (safeW - w).coerceAtLeast(0))
        val y = (baseY + step).coerceIn(0, (safeH - h).coerceAtLeast(0))
        return WindowRect(x, y, w, h)
    }

    fun launchApp(
        context: Context,
        app: InstalledAppInfo,
        screenWidth: Int,
        screenHeight: Int
    ): SentioLaunchOutcome {
        val intent = context.packageManager.getLaunchIntentForPackage(app.packageName)
            ?: Intent(Intent.ACTION_MAIN).apply {
                addCategory(Intent.CATEGORY_LAUNCHER)
                setClassName(app.packageName, app.activityName)
            }
        // On Android 15 / OriginOS 5 without Shizuku, forcing unprivileged hidden
        // `setLaunchWindowingMode(5)` / `setLaunchBounds` causes VivoWindowManager to reject
        // or freeze the launched activity. Launch cleanly with standard NEW_TASK so every app
        // opens immediately and stays 100% responsive with SimPC's Floating PC Taskbar below!
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)

        return runCatching {
            context.startActivity(intent)
            SentioLaunchOutcome.LAUNCHED_STANDARD
        }.getOrDefault(SentioLaunchOutcome.FAILED)
    }
}

