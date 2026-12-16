package com.simpc.app.overlay

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ServiceInfo
import android.graphics.PixelFormat
import android.os.BatteryManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.view.ContextThemeWrapper
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.WindowManager
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import com.simpc.app.R
import com.simpc.app.apps.InstalledAppInfo
import com.simpc.app.desktop.DesktopPreferences
import com.simpc.app.desktop.DesktopShortcutStore
import com.simpc.app.desktop.SentioFreeformLauncher
import com.simpc.app.ui.MainActivity
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Sentio Desktop / Windows-style persistent system-wide Floating PC Taskbar.
 *
 * Works 100% WITHOUT Shizuku (even on 4G after reboot!), using standard Android
 * `SYSTEM_ALERT_WINDOW` permission:
 * - Automatically hides while SimPC Desktop itself is in foreground (never doubles up!)
 * - Automatically appears along the bottom edge over any opened app (Winlator, NRO, Chrome...)
 * - Supports 1-tap collapse into a discreet `PC ▴` corner pill during fullscreen gaming
 */
class FloatingTaskbarService : Service() {

    private var windowManager: WindowManager? = null
    private var rootView: View? = null
    private var layoutParams: WindowManager.LayoutParams? = null
    private lateinit var prefs: DesktopPreferences
    private lateinit var shortcutStore: DesktopShortcutStore

    private val handler = Handler(Looper.getMainLooper())
    private val timeFormat = SimpleDateFormat("HH:mm", Locale.getDefault())
    private val clockTicker = object : Runnable {
        override fun run() {
            updateClockAndBattery()
            handler.postDelayed(this, 25_000L)
        }
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        prefs = DesktopPreferences(applicationContext)
        shortcutStore = DesktopShortcutStore(applicationContext)
        windowManager = getSystemService(Context.WINDOW_SERVICE) as? WindowManager
        startForegroundNotification()
        handler.post(clockTicker)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP -> {
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_SIMPC_FOREGROUND -> {
                state.setSimPcForeground(intent.getBooleanExtra(EXTRA_IN_FOREGROUND, false))
            }
            ACTION_RECORD_APP -> {
                val pkg = intent.getStringExtra(EXTRA_PACKAGE_NAME).orEmpty()
                if (pkg.isNotBlank()) state.recordLaunchedPackage(pkg)
            }
            ACTION_SYNC -> Unit
        }

        if (!Settings.canDrawOverlays(this) || !prefs.floatingTaskbarEnabled) {
            detachOverlay()
            stopSelf()
            return START_NOT_STICKY
        }

        // Only attach the overlay window when actually needed OUTSIDE SimPC (zero invisible overlay
        // ever lingering over SimPC or blocking touches on Android 15 / OriginOS 5!)
        if (!state.shouldShowOverlay(prefs.floatingTaskbarEnabled)) {
            detachOverlay()
            return START_STICKY
        }

        ensureOverlayAttached()
        refreshOverlayVisibilityAndContent()
        return START_STICKY
    }

    override fun onDestroy() {
        handler.removeCallbacks(clockTicker)
        detachOverlay()
        super.onDestroy()
    }

    private fun startForegroundNotification() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                CHANNEL_ID,
                "Thanh Taskbar PC SimPC",
                NotificationManager.IMPORTANCE_MIN
            ).apply {
                description = "Giữ thanh Taskbar PC nổi ổn định khi chuyển giữa các ứng dụng"
                setShowBadge(false)
            }
            nm.createNotificationChannel(ch)
        }

        val openIntent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
        }
        val pi = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_dex_grid)
            .setContentTitle("SimPC Taskbar đang bật")
            .setContentText("Chạm để quay về màn hình Laptop Desktop")
            .setContentIntent(pi)
            .setOngoing(true)
            .setSilent(true)
            .setPriority(NotificationCompat.PRIORITY_MIN)
            .build()

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun ensureOverlayAttached() {
        if (rootView != null || !Settings.canDrawOverlays(this)) return
        val wm = windowManager ?: return

        val themedCtx = ContextThemeWrapper(this, R.style.Theme_SimPC)
        val view = LayoutInflater.from(themedCtx).inflate(R.layout.overlay_floating_taskbar, null)

        val density = resources.displayMetrics.density
        val barHeightPx = (38 * density).toInt()

        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT,
            barHeightPx,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.START
            // Keep alpha strictly <= 0.78f so Android 12-15 Untrusted Touch Protection NEVER blocks
            // touches on games or apps underneath the overlay!
            alpha = 0.78f
        }

        view.findViewById<View>(R.id.btnFloatStart).setOnClickListener {
            bringSimPcToFront(openExeDialog = false)
        }

        view.findViewById<View>(R.id.btnFloatExe).setOnClickListener {
            launchWinlatorOrOpenExeDialog()
        }

        view.findViewById<View>(R.id.btnFloatCollapse).setOnClickListener {
            state.setCollapsed(true)
            refreshOverlayVisibilityAndContent()
        }

        view.findViewById<View>(R.id.btnFloatExpand).setOnClickListener {
            state.setCollapsed(false)
            refreshOverlayVisibilityAndContent()
        }

        runCatching {
            wm.addView(view, params)
            rootView = view
            layoutParams = params
        }
    }

    private fun detachOverlay() {
        val view = rootView ?: return
        runCatching { windowManager?.removeViewImmediate(view) }
        rootView = null
        layoutParams = null
    }

    private fun refreshOverlayVisibilityAndContent() {
        val view = rootView ?: return
        val lp = layoutParams ?: return
        val visible = state.shouldShowOverlay(prefs.floatingTaskbarEnabled)

        if (!visible) {
            detachOverlay()
            return
        }
        view.visibility = View.VISIBLE

        val expandedBar = view.findViewById<View>(R.id.floatingExpandedBar)
        val expandPill = view.findViewById<View>(R.id.btnFloatExpand)
        val density = resources.displayMetrics.density

        if (state.isCollapsed) {
            expandedBar.visibility = View.GONE
            expandPill.visibility = View.VISIBLE
            lp.width = WindowManager.LayoutParams.WRAP_CONTENT
            lp.height = (30 * density).toInt()
            lp.gravity = Gravity.BOTTOM or Gravity.END
        } else {
            expandedBar.visibility = View.VISIBLE
            expandPill.visibility = View.GONE
            lp.width = WindowManager.LayoutParams.MATCH_PARENT
            lp.height = (38 * density).toInt()
            lp.gravity = Gravity.BOTTOM or Gravity.START
            rebuildQuickAppsRow(view.findViewById(R.id.floatAppsContainer))
            updateClockAndBattery()
        }

        runCatching { windowManager?.updateViewLayout(view, lp) }
    }

    private fun rebuildQuickAppsRow(container: LinearLayout) {
        container.removeAllViews()
        val pm = packageManager
        val density = resources.displayMetrics.density
        val iconSizePx = (24 * density).toInt()
        val padPx = (5 * density).toInt()

        val candidates = LinkedHashSet<String>()
        candidates.addAll(state.getRecentPackages())
        candidates.addAll(shortcutStore.loadPinnedPackages().take(6))

        var added = 0
        for (pkg in candidates) {
            if (pkg == packageName || added >= 7) continue
            val appInfo = runCatching { pm.getApplicationInfo(pkg, 0) }.getOrNull() ?: continue
            val icon = runCatching { pm.getApplicationIcon(appInfo) }.getOrNull() ?: continue
            val label = runCatching { pm.getApplicationLabel(appInfo).toString() }.getOrDefault(pkg)

            val item = LinearLayout(container.context).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setBackgroundResource(R.drawable.bg_pill_neutral)
                setPadding(padPx, 0, padPx + 2, 0)
                layoutParams = LinearLayout.LayoutParams(
                    LinearLayout.LayoutParams.WRAP_CONTENT,
                    (28 * density).toInt()
                ).apply {
                    marginEnd = (4 * density).toInt()
                }
            }

            val iv = ImageView(container.context).apply {
                setImageDrawable(icon)
                layoutParams = LinearLayout.LayoutParams(iconSizePx, iconSizePx)
            }
            val tv = TextView(container.context).apply {
                text = label
                maxLines = 1
                maxWidth = (74 * density).toInt()
                ellipsize = android.text.TextUtils.TruncateAt.END
                textSize = 9.5f
                setTextColor(ContextCompat.getColor(this@FloatingTaskbarService, R.color.text_primary))
                setPadding((4 * density).toInt(), 0, 0, 0)
            }
            item.addView(iv)
            item.addView(tv)

            item.setOnClickListener {
                state.recordLaunchedPackage(pkg)
                val dm = resources.displayMetrics
                val info = InstalledAppInfo(pkg, "", label, false, icon)
                SentioFreeformLauncher.launchApp(this, info, dm.widthPixels, dm.heightPixels)
                refreshOverlayVisibilityAndContent()
            }
            container.addView(item)
            added++
        }
    }

    private fun updateClockAndBattery() {
        val view = rootView ?: return
        view.findViewById<TextView>(R.id.tvFloatClock)?.text = timeFormat.format(Date())
        val batteryIntent = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = batteryIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = batteryIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val pct = if (level >= 0 && scale > 0) (level * 100) / scale else -1
        view.findViewById<TextView>(R.id.tvFloatBattery)?.text = if (pct >= 0) "$pct%" else "--%"
    }

    private fun bringSimPcToFront(openExeDialog: Boolean) {
        val intent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
            if (openExeDialog) putExtra(MainActivity.EXTRA_OPEN_EXE_DIALOG, true)
        }
        startActivity(intent)
    }

    private fun launchWinlatorOrOpenExeDialog() {
        val runnerPkgs = listOf(
            "com.winlator",
            "com.winlator.cmod",
            "com.winlator.ludashi",
            "com.winlator.bionic"
        )
        for (pkg in runnerPkgs) {
            val launch = packageManager.getLaunchIntentForPackage(pkg)
            if (launch != null) {
                state.recordLaunchedPackage(pkg)
                launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                startActivity(launch)
                refreshOverlayVisibilityAndContent()
                return
            }
        }
        bringSimPcToFront(openExeDialog = true)
    }

    companion object {
        private const val CHANNEL_ID = "simpc_floating_taskbar"
        private const val NOTIFICATION_ID = 2501

        private const val ACTION_SYNC = "com.simpc.app.action.FLOAT_SYNC"
        private const val ACTION_STOP = "com.simpc.app.action.FLOAT_STOP"
        private const val ACTION_SIMPC_FOREGROUND = "com.simpc.app.action.FLOAT_FG"
        private const val ACTION_RECORD_APP = "com.simpc.app.action.FLOAT_RECORD"
        private const val EXTRA_IN_FOREGROUND = "in_foreground"
        private const val EXTRA_PACKAGE_NAME = "package_name"

        private val state = FloatingTaskbarState(maxRecent = 7)

        fun startOrSync(context: Context) {
            val prefs = DesktopPreferences(context.applicationContext)
            if (!prefs.floatingTaskbarEnabled || !Settings.canDrawOverlays(context)) {
                stop(context)
                return
            }
            sendAction(context, Intent(context, FloatingTaskbarService::class.java).setAction(ACTION_SYNC))
        }

        fun notifySimPcForeground(context: Context, inForeground: Boolean) {
            val prefs = DesktopPreferences(context.applicationContext)
            if (!prefs.floatingTaskbarEnabled || !Settings.canDrawOverlays(context)) return
            val i = Intent(context, FloatingTaskbarService::class.java)
                .setAction(ACTION_SIMPC_FOREGROUND)
                .putExtra(EXTRA_IN_FOREGROUND, inForeground)
            sendAction(context, i)
        }

        fun recordExternalAppLaunched(context: Context, packageName: String) {
            state.recordLaunchedPackage(packageName)
            val prefs = DesktopPreferences(context.applicationContext)
            if (!prefs.floatingTaskbarEnabled || !Settings.canDrawOverlays(context)) return
            val i = Intent(context, FloatingTaskbarService::class.java)
                .setAction(ACTION_RECORD_APP)
                .putExtra(EXTRA_PACKAGE_NAME, packageName)
            sendAction(context, i)
        }

        fun stop(context: Context) {
            runCatching {
                context.stopService(Intent(context, FloatingTaskbarService::class.java))
            }
        }

        private fun sendAction(context: Context, intent: Intent) {
            runCatching {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(intent)
                } else {
                    context.startService(intent)
                }
            }
        }
    }
}

