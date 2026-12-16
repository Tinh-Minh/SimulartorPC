package com.simpc.app.desktop

import android.app.ActivityOptions
import android.content.Context
import android.content.Intent
import android.graphics.Rect
import android.os.Build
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

    private var cascadeCounter = 0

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
        // Use NEW_TASK (without LAUNCH_ADJACENT so Android never squeezes SimPC into half-screen split!).
        // If OEM ROM permits Freeform bounds -> opens as floating window; otherwise -> fullscreen with
        // SimPC's system-wide Floating PC Taskbar automatically pinned along the bottom edge!
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

        val bounds = computeSentioBounds(cascadeCounter++, screenWidth, screenHeight)
        val rect = Rect(bounds.x, bounds.y, bounds.right, bounds.bottom)

        // Attempt Sentio-style Freeform launch bounds first (works whenever ROM permits freeform)
        val freeformOk = runCatching {
            val options = ActivityOptions.makeBasic()
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                options.setLaunchBounds(rect)
            }
            // Best-effort hidden setLaunchWindowingMode(5 = WINDOWING_MODE_FREEFORM)
            runCatching {
                val method = ActivityOptions::class.java.getMethod(
                    "setLaunchWindowingMode",
                    Int::class.javaPrimitiveType
                )
                method.invoke(options, WINDOWING_MODE_FREEFORM)
            }
            context.startActivity(intent, options.toBundle())
            true
        }.getOrDefault(false)

        if (freeformOk) return SentioLaunchOutcome.LAUNCHED_FREEFORM_HINT

        // Clean standard launch fallback (never crashes or blocks user on 4G)
        return runCatching {
            val plainIntent = context.packageManager.getLaunchIntentForPackage(app.packageName)
                ?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                ?: intent
            context.startActivity(plainIntent)
            SentioLaunchOutcome.LAUNCHED_STANDARD
        }.getOrDefault(SentioLaunchOutcome.FAILED)
    }

    private const val WINDOWING_MODE_FREEFORM = 5
}

