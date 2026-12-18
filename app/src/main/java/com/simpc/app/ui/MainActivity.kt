package com.simpc.app.ui

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ActivityInfo
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.BatteryManager
import android.os.Bundle
import android.os.SystemClock
import android.provider.Settings
import android.text.Editable
import android.text.TextWatcher
import android.view.InputDevice
import android.view.KeyEvent
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.Surface
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.simpc.app.BuildConfig
import com.simpc.app.R
import com.simpc.app.apps.InstalledAppInfo
import com.simpc.app.apps.InstalledAppRepository
import com.simpc.app.databinding.ActivityMainBinding
import com.simpc.app.databinding.ItemAppGridBinding
import com.simpc.app.databinding.ItemDesktopShortcutBinding
import com.simpc.app.databinding.ItemTaskbarTabBinding
import com.simpc.app.cloud.ApiOutcome
import com.simpc.app.cloud.CloudSyncManager
import com.simpc.app.cloud.MasterSessionState
import com.simpc.app.cloud.MasterSessionStore
import com.simpc.app.cloud.SimPcCloudBridge
import com.simpc.app.cloud.SupabaseApiClient
import com.simpc.app.cloud.SupabaseConfig
import com.simpc.app.desktop.DesktopIconSize
import com.simpc.app.desktop.DesktopPreferences
import com.simpc.app.desktop.DesktopShortcutStore
import com.simpc.app.desktop.DesktopUiState
import com.simpc.app.desktop.DesktopWindowManager
import com.simpc.app.desktop.DexDpiScale
import com.simpc.app.desktop.SentioFreeformLauncher
import com.simpc.app.desktop.SentioLaunchOutcome
import com.simpc.app.desktop.WindowRect
import com.simpc.app.games.BuiltInGameInfo
import com.simpc.app.games.InternalDesktopState
import com.simpc.app.games.InternalWindowKind
import com.simpc.app.games.InternalWindowManager
import com.simpc.app.games.SimPcGameCatalog
import com.simpc.app.overlay.FloatingTaskbarService
import com.simpc.app.input.AndroidTouchDispatcher
import com.simpc.app.input.ControlMode
import com.simpc.app.input.ExternalPeripheralDetector
import com.simpc.app.input.InputModeRouter
import com.simpc.app.input.KeyRouteOutcome
import com.simpc.app.input.KeymapEngine
import com.simpc.app.input.MonotonicClock
import com.simpc.app.input.PeripheralStatus
import com.simpc.app.input.VirtualTouchSynthesizer
import com.simpc.app.keymap.KeyButtonConfig
import com.simpc.app.keymap.KeymapProfile
import com.simpc.app.keymap.KeymapRepository
import com.simpc.app.keymap.TriggerCodes
import com.simpc.app.shizuku.ShizukuBridge
import com.simpc.app.shizuku.ShizukuState
import com.simpc.app.update.AppUpdateManager
import com.simpc.app.update.SystemInstallResult
import com.simpc.app.update.UpdateCheckResult
import com.simpc.app.update.UpdateManifest
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * SimPC v2.1 — Samsung DeX-style PC Desktop + Dual-Path PC Gaming Control for Android 10–15+:
 * - Compact DeX Desktop icons & DeX in-app DPI scaling (configurable live)
 * - DeX bottom navigation (App Grid, Back, Show Desktop, Snap) + live open window tabs + Tray
 * - Freeform overlapping windows with 8-edge/corner free resizing & live ↔/↕/↘ mouse hover cursors
 * - Mode 1 (M1•DeX): Full Samsung DeX mouse click/drag/wheel/right-click Back & direct keyboard typing
 * - Mode 2 (M2•Game): Never drops on transient window focus flicker! Dual-path mouse capture
 *   (OS Pointer Capture + automatic hover/motion fallback for OriginOS 5 / Bluetooth mice) + WASD
 *   multi-touch + simultaneous physical touchscreen passthrough
 */
class MainActivity : AppCompatActivity(), FloatingWindowView.Listener, InternalWindowView.Listener {

    private lateinit var binding: ActivityMainBinding
    private lateinit var shizukuBridge: ShizukuBridge
    private lateinit var windowManager: DesktopWindowManager
    private lateinit var appRepository: InstalledAppRepository
    private lateinit var keymapRepository: KeymapRepository
    private lateinit var shortcutStore: DesktopShortcutStore
    private lateinit var desktopPrefs: DesktopPreferences
    private lateinit var peripheralDetector: ExternalPeripheralDetector
    private lateinit var updateManager: AppUpdateManager

    private var availableUpdate: UpdateManifest? = null
    private var pendingSystemInstallApk: File? = null

    private val inputRouter = InputModeRouter(initialMode = ControlMode.MODE_1_UI)
    private lateinit var touchDispatcher: AndroidTouchDispatcher
    private val uptimeClock = MonotonicClock { SystemClock.uptimeMillis() }

    private val windowViews = LinkedHashMap<Int, FloatingWindowView>()
    private val windowEngines = LinkedHashMap<Int, KeymapEngine>()
    private val loadedProfiles = HashMap<Int, KeymapProfile>()

    private val internalWindowManager = InternalWindowManager()
    private val internalWindowViews = LinkedHashMap<Int, InternalWindowView>()
    private var lastFocusedIsInternal: Boolean = false

    private lateinit var masterSessionStore: MasterSessionStore
    private lateinit var supabaseApiClient: SupabaseApiClient
    private lateinit var cloudSyncManager: CloudSyncManager

    private var editingWindowId: Int? = null
    private var draftEditingProfile: KeymapProfile? = null
    private var showHudInMode2: Boolean = true
    private var landscapeLocked: Boolean = true

    private var allInstalledApps: List<InstalledAppInfo> = emptyList()
    private var startMenuGamesOnly: Boolean = false
    private var startMenuQuery: String = ""

    private lateinit var desktopShortcutAdapter: DesktopShortcutAdapter
    private lateinit var startMenuAdapter: StartMenuAdapter

    private var previousMouseButtonState: Int = 0
    private var lastFallbackMouseX: Float = Float.NaN
    private var lastFallbackMouseY: Float = Float.NaN
    private var lastTaskbarTabsSignature: String = ""
    private var pendingAutoGameModeWindowId: Int? = null

    private var cameraIdleJob: Job? = null
    private var bannerHideJob: Job? = null
    private var trayClockJob: Job? = null

    private val timeFormat = SimpleDateFormat("HH:mm", Locale.getDefault())
    private val dateFormat = SimpleDateFormat("EEE, dd/MM", Locale("vi", "VN"))

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        enableImmersiveFullscreen()

        desktopPrefs = DesktopPreferences(applicationContext)
        landscapeLocked = desktopPrefs.laptopLandscapeDefault
        applyLandscapeOrientationState()
        val debugManifestUrl = if (BuildConfig.DEBUG) {
            intent?.getStringExtra("debug_update_manifest_url")?.takeIf { it.isNotBlank() }
        } else {
            null
        }
        updateManager = if (debugManifestUrl != null) {
            AppUpdateManager(applicationContext, listOf(debugManifestUrl))
        } else {
            AppUpdateManager(applicationContext)
        }
        shizukuBridge = ShizukuBridge(applicationContext)
        windowManager = DesktopWindowManager(applicationContext).apply {
            dpiScale = desktopPrefs.dpiScale
        }
        appRepository = InstalledAppRepository(applicationContext)
        keymapRepository = KeymapRepository(File(filesDir, "keymap_profiles"))
        shortcutStore = DesktopShortcutStore(applicationContext)
        touchDispatcher = AndroidTouchDispatcher { shizukuBridge.service }
        peripheralDetector = ExternalPeripheralDetector(applicationContext).apply {
            onPeripheralConnected = { status ->
                val label = when {
                    status.hasBoth -> "Chuột + Bàn phím rời"
                    status.hasExternalMouse -> "Chuột rời"
                    else -> "Bàn phím rời"
                }
                showTransientBanner("Đã kết nối $label — Dùng tự do ở M1•DeX hoặc bấm M2•Game (F1) để chơi game PC!")
            }
        }

        setupDesktopShortcuts()
        setupStartMenu()
        setupTaskbarControls()
        setupDualPathMode2Capture()
        observeStateFlows()
        startSystemTrayClock()

        shizukuBridge.register()
        peripheralDetector.register()
        loadInstalledApps()

        masterSessionStore = MasterSessionStore(applicationContext)
        supabaseApiClient = SupabaseApiClient(masterSessionStore)
        cloudSyncManager = CloudSyncManager(
            apiClient = supabaseApiClient,
            deviceId = SupabaseConfig.getOrCreateDeviceId(applicationContext)
        ).apply {
            onWindowSyncEvent = { windowId, eventType, payload ->
                runOnUiThread {
                    internalWindowViews[windowId]?.dispatchCloudEvent(eventType, payload.toString())
                }
            }
            startLoops()
        }
        syncMasterAccountButtonUi()

        // Silently check for newer SimPC releases & refresh cloud session on startup
        lifecycleScope.launch {
            delay(600L)
            if (masterSessionStore.load()?.isLoggedIn == true) {
                if (supabaseApiClient.refreshIfNeeded() is ApiOutcome.Ok) {
                    supabaseApiClient.refreshMasterProfile()
                }
                syncMasterAccountButtonUi()
            }
            delay(800L)
            checkForAppUpdates(manualTrigger = false)
            delay(1000L)
            maybePromptFloatingTaskbarPermissionOnce()
        }
        handleIncomingIntentExtras(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIncomingIntentExtras(intent)
    }

    override fun onResume() {
        super.onResume()
        enableImmersiveFullscreen()
        applyLandscapeOrientationState()
        shizukuBridge.refreshStatus()
        updateSystemTray()
        syncFloatingTaskbarToggleUi()
        FloatingTaskbarService.startOrSync(this)
        FloatingTaskbarService.notifySimPcForeground(this, inForeground = true)
        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            requestGamePointerCapture()
        }
        // If user just returned after granting "Install unknown apps", immediately continue installing!
        val pendingApk = pendingSystemInstallApk
        if (pendingApk != null && pendingApk.exists() && packageManager.canRequestPackageInstalls()) {
            pendingSystemInstallApk = null
            val res = updateManager.launchSystemInstaller(pendingApk)
            if (res is SystemInstallResult.Error) {
                showTransientBanner(res.message)
            }
        }
        // Refresh installed apps quietly so newly installed Winlator / games appear immediately
        loadInstalledApps()
    }

    override fun onPause() {
        super.onPause()
        FloatingTaskbarService.notifySimPcForeground(this, inForeground = false)
        if (::cloudSyncManager.isInitialized) {
            lifecycleScope.launch { cloudSyncManager.flushDirtySnapshots() }
        }
    }

    override fun onStop() {
        super.onStop()
        FloatingTaskbarService.notifySimPcForeground(this, inForeground = false)
        // Only drop Mode 2 when SimPC genuinely leaves the screen (NEVER on transient focus flicker!)
        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            enableImmersiveFullscreen()
            if (inputRouter.mode == ControlMode.MODE_2_GAME) {
                requestGamePointerCapture()
            }
        }
        // IMPORTANT: Do NOT drop MODE_2_GAME when hasFocus == false!
        // On Android 14/15 + OriginOS 5, requesting Pointer Capture or showing system toasts
        // briefly emits onWindowFocusChanged(false) — exiting Mode 2 here caused the bounce-back bug.
    }

    override fun onDestroy() {
        cameraIdleJob?.cancel()
        trayClockJob?.cancel()
        peripheralDetector.unregister()
        if (::cloudSyncManager.isInitialized) {
            cloudSyncManager.closeAllOnStopAsync()
        }
        internalWindowViews.values.forEach { it.destroyWebView() }
        internalWindowViews.clear()
        windowEngines.values.forEach { it.releaseAll() }
        windowManager.releaseAll(shizukuBridge.service)
        shizukuBridge.unregister()
        super.onDestroy()
    }

    private fun enableImmersiveFullscreen() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, binding.root)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    private fun loadInstalledApps() {
        lifecycleScope.launch {
            allInstalledApps = appRepository.loadLaunchableApps()
            if (!shortcutStore.hasInitialized() && allInstalledApps.isNotEmpty()) {
                val defaults = allInstalledApps.take(10).map { it.packageName }
                shortcutStore.savePinnedPackages(defaults)
            }
            refreshDesktopShortcuts()
            applyStartMenuFilter()
        }
    }

    private fun setupDesktopShortcuts() {
        desktopShortcutAdapter = DesktopShortcutAdapter(
            iconSizeProvider = { desktopPrefs.iconSize },
            onClick = { app ->
                hideStartMenu()
                openAppInFloatingWindow(app)
            },
            onLongClick = { app ->
                shortcutStore.togglePin(app.packageName)
                refreshDesktopShortcuts()
                showTransientBanner("Đã gỡ '${app.label}' khỏi màn hình Desktop")
            }
        )
        applyDesktopGridLayout()
        binding.rvDesktopShortcuts.adapter = desktopShortcutAdapter

        binding.desktopWallpaperLayer.setOnClickListener {
            hideStartMenu()
        }
    }

    private fun applyDesktopGridLayout() {
        // Authentic Windows / Laptop Desktop: vertical columns starting from top-left!
        val screenHeightDp = resources.configuration.screenHeightDp.coerceAtLeast(320)
        val rowHeightDp = desktopPrefs.iconSize.cellWidthDp + 16
        val rowsPerColumn = ((screenHeightDp - 78) / rowHeightDp).coerceIn(3, 6)
        binding.rvDesktopShortcuts.layoutManager =
            GridLayoutManager(this, rowsPerColumn, RecyclerView.HORIZONTAL, false)
        desktopShortcutAdapter.notifyDataSetChanged()
    }

    private fun refreshDesktopShortcuts() {
        val pinned = shortcutStore.loadPinnedPackages().toSet()
        val items = allInstalledApps.filter { it.packageName in pinned }
        desktopShortcutAdapter.submit(items)
    }

    private fun setupStartMenu() {
        startMenuAdapter = StartMenuAdapter(
            onClick = { app ->
                hideStartMenu()
                openAppInFloatingWindow(app)
            },
            onLongClick = { app ->
                val pinned = shortcutStore.togglePin(app.packageName)
                refreshDesktopShortcuts()
                showTransientBanner(
                    if (pinned) "Đã ghim '${app.label}' ra màn hình Desktop"
                    else "Đã gỡ '${app.label}' khỏi Desktop"
                )
            }
        )
        binding.rvStartApps.layoutManager = GridLayoutManager(this, 5)
        binding.rvStartApps.adapter = startMenuAdapter

        binding.tabStartAll.setOnClickListener {
            startMenuGamesOnly = false
            updateStartMenuTabs()
            applyStartMenuFilter()
        }
        binding.tabStartGames.setOnClickListener {
            startMenuGamesOnly = true
            updateStartMenuTabs()
            applyStartMenuFilter()
        }

        syncDexPrefsButtons()
        updateCheckButtonVisual()

        binding.btnCheckUpdate.setOnClickListener {
            hideStartMenu()
            val cached = availableUpdate
            if (cached != null) {
                showUpdateDialog(cached)
            } else {
                showTransientBanner("Đang kiểm tra phiên bản mới...")
                lifecycleScope.launch { checkForAppUpdates(manualTrigger = true) }
            }
        }

        binding.btnCycleIconSize.setOnClickListener {
            val all = DesktopIconSize.entries
            val next = all[(all.indexOf(desktopPrefs.iconSize) + 1) % all.size]
            desktopPrefs.iconSize = next
            syncDexPrefsButtons()
            applyDesktopGridLayout()
            showTransientBanner("Cỡ icon Desktop: ${next.label}")
        }

        binding.btnCycleDpiScale.setOnClickListener {
            val all = DexDpiScale.entries
            val next = all[(all.indexOf(desktopPrefs.dpiScale) + 1) % all.size]
            desktopPrefs.dpiScale = next
            windowManager.dpiScale = next
            syncDexPrefsButtons()
            // Re-commit open VirtualDisplays so apps immediately scale to new DeX DPI!
            windowViews.values.forEach { it.commitCurrentTextureToVirtualDisplay() }
            showTransientBanner("Tỉ lệ hiển thị trong app (DPI): ${next.label}")
        }

        binding.cbAutoGameMode.isChecked = desktopPrefs.autoGameModeOnPeripheral
        binding.cbAutoGameMode.setOnCheckedChangeListener { _, isChecked ->
            desktopPrefs.autoGameModeOnPeripheral = isChecked
        }

        syncFloatingTaskbarToggleUi()
        binding.btnToggleFloatingTaskbar.setOnClickListener {
            if (!desktopPrefs.floatingTaskbarEnabled) {
                desktopPrefs.floatingTaskbarEnabled = true
                if (!Settings.canDrawOverlays(this)) {
                    openOverlayPermissionSettings()
                } else {
                    FloatingTaskbarService.startOrSync(this)
                    FloatingTaskbarService.notifySimPcForeground(this, inForeground = true)
                    showTransientBanner("Đã bật Thanh Taskbar PC nổi (tự hiện khi mở app bên ngoài)")
                }
            } else if (!Settings.canDrawOverlays(this)) {
                openOverlayPermissionSettings()
            } else {
                desktopPrefs.floatingTaskbarEnabled = false
                FloatingTaskbarService.stop(this)
                showTransientBanner("Đã tắt Thanh Taskbar nổi bên ngoài")
            }
            syncFloatingTaskbarToggleUi()
        }

        binding.btnOpenAndroidSettings.setOnClickListener {
            hideStartMenu()
            runCatching { startActivity(Intent(Settings.ACTION_SETTINGS)) }
        }

        binding.etStartSearch.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) = Unit
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {
                startMenuQuery = s?.toString().orEmpty()
                applyStartMenuFilter()
            }
            override fun afterTextChanged(s: Editable?) = Unit
        })
        updateStartMenuTabs()
    }

    private fun syncDexPrefsButtons() {
        binding.btnCycleIconSize.text = "Icon: ${desktopPrefs.iconSize.label}"
        binding.btnCycleDpiScale.text = "DPI: ${desktopPrefs.dpiScale.label}"
    }

    private fun updateCheckButtonVisual() {
        val update = availableUpdate
        if (update != null) {
            binding.btnCheckUpdate.text = "Cập nhật v${update.versionName}"
            binding.btnCheckUpdate.setBackgroundResource(R.drawable.bg_pill_game)
            binding.btnCheckUpdate.setTextColor(ContextCompat.getColor(this, R.color.accent_game))
        } else {
            binding.btnCheckUpdate.text = "v${BuildConfig.VERSION_NAME} • Cập nhật"
            binding.btnCheckUpdate.setBackgroundResource(R.drawable.bg_pill_neutral)
            binding.btnCheckUpdate.setTextColor(ContextCompat.getColor(this, R.color.accent_ui))
        }
    }

    private suspend fun checkForAppUpdates(manualTrigger: Boolean) {
        when (val result = updateManager.checkForUpdate(BuildConfig.VERSION_CODE)) {
            is UpdateCheckResult.Available -> {
                availableUpdate = result.manifest
                updateCheckButtonVisual()
                showUpdateDialog(result.manifest)
            }
            is UpdateCheckResult.UpToDate -> {
                availableUpdate = null
                updateCheckButtonVisual()
                if (manualTrigger) {
                    showTransientBanner("Bạn đang dùng bản mới nhất (SimPC v${BuildConfig.VERSION_NAME})")
                }
            }
            is UpdateCheckResult.Error -> {
                if (manualTrigger) {
                    showTransientBanner("Không kiểm tra được cập nhật: ${result.message}")
                }
            }
        }
    }

    private fun showUpdateDialog(manifest: UpdateManifest) {
        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
        }
        AppUpdateDialog.show(
            activity = this,
            manifest = manifest,
            updateManager = updateManager,
            shellServiceProvider = { shizukuBridge.service },
            onPendingSystemInstall = { apkFile -> pendingSystemInstallApk = apkFile }
        )
    }

    private fun updateStartMenuTabs() {
        binding.tabStartAll.setBackgroundResource(
            if (!startMenuGamesOnly) R.drawable.bg_pill_ui else R.drawable.bg_pill_neutral
        )
        binding.tabStartGames.setBackgroundResource(
            if (startMenuGamesOnly) R.drawable.bg_pill_game else R.drawable.bg_pill_neutral
        )
    }

    private fun applyStartMenuFilter() {
        val q = startMenuQuery.trim().lowercase()
        val filtered = allInstalledApps.filter { app ->
            (!startMenuGamesOnly || app.isGame) &&
                (q.isEmpty() || app.label.lowercase().contains(q) || app.packageName.lowercase().contains(q))
        }
        startMenuAdapter.submit(filtered)
    }

    private fun toggleStartMenu() {
        if (binding.startMenuPanel.visibility == View.VISIBLE) {
            hideStartMenu()
        } else {
            if (inputRouter.mode == ControlMode.MODE_2_GAME) {
                switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
            }
            binding.startMenuPanel.visibility = View.VISIBLE
            binding.startMenuPanel.bringToFront()
        }
    }

    private fun hideStartMenu() {
        binding.startMenuPanel.visibility = View.GONE
    }

    private fun openAppInFloatingWindow(app: InstalledAppInfo) {
        val (deskW, deskH) = getDesktopSize()

        // Hybrid Mode:
        // - Shizuku connected -> Pro Mode (embedded overlapping VirtualDisplay + 8-edge resize + M2 Game)
        // - Shizuku offline (e.g., 4G after reboot) -> Sentio Desktop Mode (ZERO Shizuku required!)
        if (!shizukuBridge.state.value.isReady) {
            shizukuBridge.refreshStatus()
            val outcome = SentioFreeformLauncher.launchApp(this, app, deskW, deskH)
            if (outcome != SentioLaunchOutcome.FAILED) {
                FloatingTaskbarService.recordExternalAppLaunched(this, app.packageName)
                FloatingTaskbarService.startOrSync(this)
                FloatingTaskbarService.notifySimPcForeground(this, inForeground = false)
            } else {
                showTransientBanner("Không thể mở ${app.label}")
            }
            return
        }

        val density = resources.displayMetrics.density
        val minW = (240f * density).toInt()
        val minH = (170f * density).toInt()
        val step = (26f * density).toInt()

        val id = windowManager.openOrFocusApp(
            app = app,
            desktopWidth = deskW,
            desktopHeight = deskH,
            minWidth = minW,
            minHeight = minH,
            cascadeStepPx = step,
            initialScaleMode = desktopPrefs.getScaleModeForPackage(app.packageName),
            chromeWidthPx = (8f * density).toInt(),
            chromeHeightPx = (40f * density).toInt()
        )
        if (id == null) {
            showTransientBanner("Đã đạt tối đa ${DesktopWindowManager.MAX_WINDOWS} cửa sổ mở cùng lúc. Hãy đóng bớt 1 tab.")
            return
        }

        // If external keyboard/mouse is connected & user opened a game, auto-enter M2•Game once display is live
        if (app.isGame && desktopPrefs.autoGameModeOnPeripheral && peripheralDetector.status.value.hasAnyExternal) {
            pendingAutoGameModeWindowId = id
        }
    }

    private fun setupTaskbarControls() {
        binding.btnStartMenu.setOnClickListener { toggleStartMenu() }

        // Samsung DeX Back button -> Back in active focused window (or closes Start Menu)
        binding.btnDexBack.setOnClickListener {
            if (binding.startMenuPanel.visibility == View.VISIBLE) {
                hideStartMenu()
                return@setOnClickListener
            }
            val focusedId = windowManager.uiState.value.focusedWindow?.windowId
            if (focusedId != null) {
                windowManager.sendBackToWindow(focusedId, shizukuBridge.service)
            }
        }

        // Samsung DeX Home button -> minimizes all windows cleanly to show Desktop
        binding.btnDexHome.setOnClickListener {
            hideStartMenu()
            if (inputRouter.mode == ControlMode.MODE_2_GAME) {
                switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
            }
            windowManager.minimizeAllWindows()
            internalWindowManager.minimizeAll()
        }

        binding.btnSnapArrange.setOnClickListener {
            hideStartMenu()
            val (deskW, deskH) = getDesktopSize()
            val gap = (6 * resources.displayMetrics.density).toInt()
            val hasInternalVisible = internalWindowManager.state.value.windows.any { !it.isMinimized }
            if (hasInternalVisible) {
                internalWindowManager.snapVisibleWindows(deskW, deskH, gapPx = gap)
            }
            if (windowManager.uiState.value.windows.any { !it.isMinimized }) {
                windowManager.snapVisibleWindows(deskW, deskH, gapPx = gap)
                binding.floatingWindowsLayer.post {
                    windowViews.values.forEach { it.commitCurrentTextureToVirtualDisplay() }
                }
            }
            showTransientBanner("Đã xếp gọn các cửa sổ (vẫn kéo 8 mép thu phóng tự do được)")
        }

        binding.btnMasterAccount.setOnClickListener {
            openMasterAuthFlow()
        }

        binding.btnGameHub.setOnClickListener {
            openGameHubDialog()
        }

        binding.btnWebBrowser.setOnClickListener {
            openInternalBrowserWindow(InternalWindowManager.DEFAULT_BROWSER_URL, "YouTube")
        }

        binding.btnPcExeLauncher.setOnClickListener {
            openPcExeDialog()
        }

        binding.btnMode1Ui.setOnClickListener {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = true)
        }
        binding.btnMode2Game.setOnClickListener {
            hideStartMenu()
            switchControlMode(ControlMode.MODE_2_GAME, showBanner = true)
        }

        binding.btnEditKeymap.setOnClickListener {
            hideStartMenu()
            toggleKeymapEditorOnFocusedWindow()
        }

        binding.btnToggleHud.setOnClickListener {
            showHudInMode2 = !showHudInMode2
            binding.btnToggleHud.setColorFilter(
                ContextCompat.getColor(this, if (showHudInMode2) R.color.accent_ui else R.color.text_secondary)
            )
            renderDesktop(windowManager.uiState.value)
            showTransientBanner(if (showHudInMode2) "Đã hiện lớp HUD gợi ý phím" else "Đã ẩn HUD gợi ý phím")
        }

        binding.btnRotateLock.setOnClickListener {
            landscapeLocked = !landscapeLocked
            desktopPrefs.laptopLandscapeDefault = landscapeLocked
            applyLandscapeOrientationState()
            showTransientBanner(if (landscapeLocked) "Đã khóa màn hình ngang kiểu Laptop" else "Đã bật tự động xoay")
        }

        binding.btnShizukuStatus.setOnClickListener {
            hideStartMenu()
            ShizukuGuideDialog.show(this, shizukuBridge)
        }
    }

    /**
     * Dual-path Mode 2 Mouse Capture:
     * - Path A: Native Android View.OnCapturedPointerListener (hides cursor, infinite raw deltas).
     * - Path B: Automatic fallback via OnGenericMotionListener + OnTouchListener (SOURCE_MOUSE only!)
     *   if OEM ROM (e.g. OriginOS 5) or a Bluetooth mouse driver fails to grant OS Pointer Capture!
     * - Physical touchscreen fingers ALWAYS return false so they pass straight through to all windows!
     */
    @SuppressLint("ClickableViewAccessibility")
    private fun setupDualPathMode2Capture() {
        // Path A: Native OS Pointer Capture
        binding.pointerCaptureHost.setOnCapturedPointerListener { _, event ->
            if (inputRouter.mode != ControlMode.MODE_2_GAME) {
                return@setOnCapturedPointerListener false
            }
            val engine = activeFocusedEngine() ?: return@setOnCapturedPointerListener false

            syncMouseButtonBitmask(event.buttonState, engine)

            when (event.actionMasked) {
                MotionEvent.ACTION_MOVE, MotionEvent.ACTION_HOVER_MOVE -> {
                    val dx = event.x
                    val dy = event.y
                    if (dx != 0f || dy != 0f) {
                        inputRouter.onCapturedMouseDelta(dx, dy, engine)
                    }
                }

                MotionEvent.ACTION_SCROLL -> {
                    inputRouter.onMouseScroll(event.getAxisValue(MotionEvent.AXIS_VSCROLL), engine)
                }

                MotionEvent.ACTION_BUTTON_PRESS -> {
                    mapAndroidMouseButton(event.actionButton)?.let { trigger ->
                        inputRouter.onMouseButton(trigger, isDown = true, activeEngine = engine)
                    }
                }

                MotionEvent.ACTION_BUTTON_RELEASE -> {
                    mapAndroidMouseButton(event.actionButton)?.let { trigger ->
                        inputRouter.onMouseButton(trigger, isDown = false, activeEngine = engine)
                    }
                }
            }
            true
        }

        // Path B1: Fallback for hover movement, mouse buttons & scroll when Pointer Capture isn't active
        binding.pointerCaptureHost.setOnGenericMotionListener { _, event ->
            if (inputRouter.mode != ControlMode.MODE_2_GAME) return@setOnGenericMotionListener false
            if (binding.pointerCaptureHost.hasPointerCapture()) return@setOnGenericMotionListener false
            val engine = activeFocusedEngine() ?: return@setOnGenericMotionListener false

            syncMouseButtonBitmask(event.buttonState, engine)

            when (event.actionMasked) {
                MotionEvent.ACTION_HOVER_MOVE, MotionEvent.ACTION_MOVE -> {
                    feedFallbackMouseDelta(event.x, event.y, engine)
                    return@setOnGenericMotionListener true
                }

                MotionEvent.ACTION_HOVER_EXIT -> {
                    lastFallbackMouseX = Float.NaN
                    lastFallbackMouseY = Float.NaN
                }

                MotionEvent.ACTION_SCROLL -> {
                    inputRouter.onMouseScroll(event.getAxisValue(MotionEvent.AXIS_VSCROLL), engine)
                    return@setOnGenericMotionListener true
                }

                MotionEvent.ACTION_BUTTON_PRESS -> {
                    mapAndroidMouseButton(event.actionButton)?.let { trigger ->
                        inputRouter.onMouseButton(trigger, isDown = true, activeEngine = engine)
                    }
                    return@setOnGenericMotionListener true
                }

                MotionEvent.ACTION_BUTTON_RELEASE -> {
                    mapAndroidMouseButton(event.actionButton)?.let { trigger ->
                        inputRouter.onMouseButton(trigger, isDown = false, activeEngine = engine)
                    }
                    return@setOnGenericMotionListener true
                }
            }
            false
        }

        // Path B2: Fallback for mouse left-click / drag when Pointer Capture isn't active;
        // CRITICAL: returns FALSE for physical touchscreen fingers so touch ALWAYS reaches underlying windows!
        binding.pointerCaptureHost.setOnTouchListener { _, event ->
            if (inputRouter.mode != ControlMode.MODE_2_GAME) return@setOnTouchListener false

            val isMouseEvent = event.isFromSource(InputDevice.SOURCE_MOUSE) ||
                event.isFromSource(InputDevice.SOURCE_MOUSE_RELATIVE) ||
                (event.pointerCount > 0 && event.getToolType(0) == MotionEvent.TOOL_TYPE_MOUSE)

            if (!isMouseEvent) {
                // Physical touchscreen finger -> pass straight through to underlying windows!
                return@setOnTouchListener false
            }

            val engine = activeFocusedEngine() ?: return@setOnTouchListener true
            // Try locking OS Pointer Capture again when user clicks inside Mode 2
            if (!binding.pointerCaptureHost.hasPointerCapture() && event.actionMasked == MotionEvent.ACTION_DOWN) {
                binding.pointerCaptureHost.requestPointerCapture()
            }

            syncMouseButtonBitmask(event.buttonState, engine)

            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    lastFallbackMouseX = event.x
                    lastFallbackMouseY = event.y
                    if (event.buttonState == 0) {
                        inputRouter.onMouseButton(TriggerCodes.MOUSE_LEFT, isDown = true, activeEngine = engine)
                    }
                }
                MotionEvent.ACTION_MOVE -> {
                    feedFallbackMouseDelta(event.x, event.y, engine)
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    if (previousMouseButtonState == 0) {
                        inputRouter.onMouseButton(TriggerCodes.MOUSE_LEFT, isDown = false, activeEngine = engine)
                    }
                    lastFallbackMouseX = Float.NaN
                    lastFallbackMouseY = Float.NaN
                }
            }
            true
        }
    }

    private fun feedFallbackMouseDelta(x: Float, y: Float, engine: KeymapEngine) {
        if (!lastFallbackMouseX.isNaN() && !lastFallbackMouseY.isNaN()) {
            val dx = x - lastFallbackMouseX
            val dy = y - lastFallbackMouseY
            if (dx != 0f || dy != 0f) {
                inputRouter.onCapturedMouseDelta(dx, dy, engine)
            }
        }
        lastFallbackMouseX = x
        lastFallbackMouseY = y
    }

    private fun syncMouseButtonBitmask(newState: Int, engine: KeymapEngine) {
        val changed = newState xor previousMouseButtonState
        if (changed == 0) return

        val pairs = listOf(
            MotionEvent.BUTTON_PRIMARY to TriggerCodes.MOUSE_LEFT,
            MotionEvent.BUTTON_SECONDARY to TriggerCodes.MOUSE_RIGHT,
            MotionEvent.BUTTON_TERTIARY to TriggerCodes.MOUSE_MIDDLE,
            MotionEvent.BUTTON_BACK to TriggerCodes.MOUSE_BACK,
            MotionEvent.BUTTON_FORWARD to TriggerCodes.MOUSE_FORWARD
        )
        for ((mask, trigger) in pairs) {
            if ((changed and mask) != 0) {
                val isDown = (newState and mask) != 0
                inputRouter.onMouseButton(trigger, isDown = isDown, activeEngine = engine)
            }
        }
        previousMouseButtonState = newState
    }

    private fun mapAndroidMouseButton(actionButton: Int): Int? = when (actionButton) {
        MotionEvent.BUTTON_PRIMARY -> TriggerCodes.MOUSE_LEFT
        MotionEvent.BUTTON_SECONDARY -> TriggerCodes.MOUSE_RIGHT
        MotionEvent.BUTTON_TERTIARY -> TriggerCodes.MOUSE_MIDDLE
        MotionEvent.BUTTON_BACK -> TriggerCodes.MOUSE_BACK
        MotionEvent.BUTTON_FORWARD -> TriggerCodes.MOUSE_FORWARD
        else -> null
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (editingWindowId != null || binding.startMenuPanel.visibility == View.VISIBLE) {
            if (event.action == KeyEvent.ACTION_DOWN && event.keyCode == KeyEvent.KEYCODE_ESCAPE) {
                hideStartMenu()
            }
            return super.dispatchKeyEvent(event)
        }

        if (event.keyCode == KeyEvent.KEYCODE_VOLUME_UP ||
            event.keyCode == KeyEvent.KEYCODE_VOLUME_DOWN ||
            event.keyCode == KeyEvent.KEYCODE_POWER
        ) {
            return super.dispatchKeyEvent(event)
        }

        // If a native zero-Shizuku Game or Web Browser window is focused, deliver 100% of keyboard
        // events directly to it (WASD, Z/X/C/V, 1-5, Space, typing) with 0ms latency!
        val focusedInternal = internalWindowManager.state.value.focusedWindow
        if (lastFocusedIsInternal && focusedInternal != null && inputRouter.mode == ControlMode.MODE_1_UI) {
            return super.dispatchKeyEvent(event)
        }

        val focusedWin = windowManager.uiState.value.focusedWindow
        val engine = activeFocusedEngine()
        // In Samsung DeX Mode 1, physical keyboard types directly into the focused app window!
        val forwardInDeXMode = focusedWin != null && focusedWin.tileSnapshot.hasDisplay

        val outcome = when (event.action) {
            KeyEvent.ACTION_DOWN -> inputRouter.onKeyDown(
                keyCode = event.keyCode,
                repeatCount = event.repeatCount,
                isCtrlPressed = event.isCtrlPressed || event.isAltPressed,
                activeEngine = engine,
                allowMode1RawKeyboard = forwardInDeXMode
            )
            KeyEvent.ACTION_UP -> inputRouter.onKeyUp(
                keyCode = event.keyCode,
                isCtrlPressed = event.isCtrlPressed || event.isAltPressed,
                activeEngine = engine,
                allowMode1RawKeyboard = forwardInDeXMode
            )
            else -> KeyRouteOutcome.PASS_TO_UI
        }

        return when (outcome) {
            KeyRouteOutcome.TOGGLED_MODE -> {
                if (event.action == KeyEvent.ACTION_DOWN) {
                    applyPointerCaptureAndUiForCurrentMode(showBanner = true)
                }
                true
            }

            KeyRouteOutcome.CYCLED_TILE -> {
                if (event.action == KeyEvent.ACTION_DOWN) {
                    windowManager.cycleFocusWindow()?.let { nextId ->
                        val title = windowManager.uiState.value.windows
                            .firstOrNull { it.windowId == nextId }?.app?.label ?: "#$nextId"
                        showTransientBanner("Đang chọn cửa sổ: $title")
                    }
                }
                true
            }

            KeyRouteOutcome.CONSUMED_BY_GAME_KEYMAP -> true

            KeyRouteOutcome.FORWARD_RAW_KEY_TO_TILE -> {
                val displayId = focusedWin?.tileSnapshot?.displayId ?: -1
                if (displayId > 0) {
                    runCatching { shizukuBridge.service?.injectKeyEvent(event, displayId) }
                }
                true
            }

            KeyRouteOutcome.PASS_TO_UI -> super.dispatchKeyEvent(event)
        }
    }

    private fun switchControlMode(targetMode: ControlMode, showBanner: Boolean) {
        if (targetMode == ControlMode.MODE_2_GAME) {
            if (editingWindowId != null) {
                editingWindowId = null
                draftEditingProfile = null
            }
            val focused = windowManager.uiState.value.focusedWindow
            if (focused == null || !focused.tileSnapshot.hasDisplay) {
                showTransientBanner("Hãy mở ít nhất 1 game trước khi bật Chế độ Game (M2)!")
                inputRouter.setMode(ControlMode.MODE_1_UI, activeFocusedEngine())
                applyPointerCaptureAndUiForCurrentMode(showBanner = false)
                return
            }
        }
        inputRouter.setMode(targetMode, activeFocusedEngine())
        applyPointerCaptureAndUiForCurrentMode(showBanner = showBanner)
    }

    private fun requestGamePointerCapture() {
        binding.pointerCaptureHost.visibility = View.VISIBLE
        binding.pointerCaptureHost.bringToFront()
        binding.pointerCaptureHost.post {
            if (inputRouter.mode == ControlMode.MODE_2_GAME) {
                binding.pointerCaptureHost.requestFocus()
                binding.pointerCaptureHost.requestPointerCapture()
            }
        }
    }

    private fun applyPointerCaptureAndUiForCurrentMode(showBanner: Boolean) {
        previousMouseButtonState = 0
        lastFallbackMouseX = Float.NaN
        lastFallbackMouseY = Float.NaN

        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            requestGamePointerCapture()
            startCameraIdleTicker()
            if (showBanner) {
                val name = windowManager.uiState.value.focusedWindow?.app?.label ?: "Game"
                showTransientBanner("Chế độ 2 (Game PC) đang bật cho $name — WASD + Chuột xoay 360° • Nhấn F1 hoặc ESC để về M1•DeX")
            }
        } else {
            cameraIdleJob?.cancel()
            cameraIdleJob = null
            if (binding.pointerCaptureHost.hasPointerCapture()) {
                binding.pointerCaptureHost.releasePointerCapture()
            }
            binding.pointerCaptureHost.visibility = View.GONE
            if (showBanner) {
                showTransientBanner("Đã chuyển về Chế độ 1 (Samsung DeX) — Chuột click/cuộn và gõ phím trực tiếp như PC")
            }
        }
        updateModeToggleVisuals()
        renderDesktop(windowManager.uiState.value)
        renderTaskbarTabs(windowManager.uiState.value)
    }

    private fun startCameraIdleTicker() {
        cameraIdleJob?.cancel()
        cameraIdleJob = lifecycleScope.launch {
            while (isActive && inputRouter.mode == ControlMode.MODE_2_GAME) {
                delay(60L)
                activeFocusedEngine()?.tickCameraIdleReset()
            }
        }
    }

    private fun startSystemTrayClock() {
        trayClockJob?.cancel()
        trayClockJob = lifecycleScope.launch {
            while (isActive) {
                updateSystemTray()
                delay(20_000L)
            }
        }
    }

    private fun updateSystemTray() {
        val now = Date()
        val timeText = timeFormat.format(now)
        val dateText = dateFormat.format(now)
        binding.tvTrayClock.text = timeText
        binding.tvDesktopBigClock.text = timeText
        binding.tvDesktopBigDate.text = dateText

        val batteryIntent = registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED))
        val level = batteryIntent?.getIntExtra(BatteryManager.EXTRA_LEVEL, -1) ?: -1
        val scale = batteryIntent?.getIntExtra(BatteryManager.EXTRA_SCALE, 100) ?: 100
        val pct = if (level >= 0 && scale > 0) (level * 100) / scale else -1
        binding.tvTrayBattery.text = if (pct >= 0) "$pct%" else "--%"

        binding.tvTrayNetwork.text = resolveNetworkBadge()
    }

    private fun resolveNetworkBadge(): String {
        val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return "--"
        val caps = cm.getNetworkCapabilities(cm.activeNetwork) ?: return "Off"
        return when {
            caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "Wi-Fi"
            caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> "4G/5G"
            caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) -> "LAN"
            else -> "Net"
        }
    }

    private fun applyLandscapeOrientationState() {
        requestedOrientation = if (landscapeLocked) {
            ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        } else {
            ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }
        binding.btnRotateLock.setColorFilter(
            ContextCompat.getColor(this, if (landscapeLocked) R.color.accent_game else R.color.text_secondary)
        )
    }

    private fun openPcExeDialog() {
        hideStartMenu()
        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
        }
        PcExeDialog.show(
            activity = this,
            installedAppsProvider = { allInstalledApps },
            updateManager = updateManager,
            shellServiceProvider = { shizukuBridge.service },
            onLaunchInSimPcWindow = { app -> openAppInFloatingWindow(app) },
            onAppsReloadRequested = { loadInstalledApps() },
            onPendingSystemInstall = { apkFile -> pendingSystemInstallApk = apkFile }
        )
    }

    private fun openMasterAuthFlow() {
        hideStartMenu()
        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
        }
        MasterAuthDialog.show(
            activity = this,
            sessionStore = masterSessionStore,
            apiClient = supabaseApiClient,
            onSessionChanged = { session ->
                syncMasterAccountButtonUi(session)
                val evType = if (session?.isLoggedIn == true) "MASTER_SIGNED_IN" else "MASTER_SIGNED_OUT"
                val payload = org.json.JSONObject()
                    .put("loggedIn", session?.isLoggedIn == true)
                    .put("displayName", session?.displayName ?: "Khách (Offline)")
                    .put("role", session?.role ?: "PLAYER")
                    .toString()
                internalWindowViews.values.forEach { it.dispatchCloudEvent(evType, payload) }
            }
        )
    }

    private fun syncMasterAccountButtonUi(session: MasterSessionState? = masterSessionStore.load()) {
        if (!::binding.isInitialized) return
        if (session?.isLoggedIn == true) {
            val badge = when (session.role) {
                "SUPER_ADMIN", "ADMIN" -> "⚙ ${session.displayName}"
                "GM" -> "🛡 ${session.displayName}"
                else -> "👤 ${session.displayName}"
            }
            binding.btnMasterAccount.text = badge
            binding.btnMasterAccount.setBackgroundResource(R.drawable.bg_pill_game)
            binding.btnMasterAccount.setTextColor(ContextCompat.getColor(this, R.color.accent_game))
        } else {
            binding.btnMasterAccount.text = "👤 Đăng nhập"
            binding.btnMasterAccount.setBackgroundResource(R.drawable.bg_pill_neutral)
            binding.btnMasterAccount.setTextColor(ContextCompat.getColor(this, R.color.text_primary))
        }
    }

    private fun handleIncomingIntentExtras(intent: Intent?) {
        if (intent?.getBooleanExtra(EXTRA_OPEN_EXE_DIALOG, false) == true) {
            intent.removeExtra(EXTRA_OPEN_EXE_DIALOG)
            binding.root.post { openPcExeDialog() }
        }
        val data = intent?.data
        if (data != null && data.scheme == "com.simpc.app" && data.host == "auth-callback") {
            val fragment = data.fragment.orEmpty()
            val queryParams = parseKeyValuePairs(fragment.ifBlank { data.query.orEmpty() })
            val accessToken = queryParams["access_token"].orEmpty()
            val refreshToken = queryParams["refresh_token"].orEmpty()
            val expiresIn = queryParams["expires_in"]?.toLongOrNull() ?: 3600L
            if (accessToken.isNotBlank() && refreshToken.isNotBlank()) {
                intent.data = null
                lifecycleScope.launch {
                    val res = supabaseApiClient.exchangeRecoveryOrMagicLinkTokens(
                        accessToken = accessToken,
                        refreshToken = refreshToken,
                        expiresInSec = expiresIn
                    )
                    syncMasterAccountButtonUi()
                    if (res is ApiOutcome.Ok) {
                        showTransientBanner("Đã xác thực liên kết SimPC Account thành công!")
                    }
                }
            }
        }
    }

    private fun parseKeyValuePairs(raw: String): Map<String, String> {
        if (raw.isBlank()) return emptyMap()
        return raw.split("&").mapNotNull { pair ->
            val idx = pair.indexOf('=')
            if (idx <= 0) null else {
                val k = Uri.decode(pair.substring(0, idx))
                val v = Uri.decode(pair.substring(idx + 1))
                k to v
            }
        }.toMap()
    }

    private fun syncFloatingTaskbarToggleUi() {
        val active = desktopPrefs.floatingTaskbarEnabled && Settings.canDrawOverlays(this)
        val pendingPerm = desktopPrefs.floatingTaskbarEnabled && !Settings.canDrawOverlays(this)
        when {
            active -> {
                binding.btnToggleFloatingTaskbar.text = "Taskbar nổi: Bật"
                binding.btnToggleFloatingTaskbar.setBackgroundResource(R.drawable.bg_pill_game)
                binding.btnToggleFloatingTaskbar.setTextColor(ContextCompat.getColor(this, R.color.accent_game))
            }
            pendingPerm -> {
                binding.btnToggleFloatingTaskbar.text = "Taskbar nổi: Cấp quyền"
                binding.btnToggleFloatingTaskbar.setBackgroundResource(R.drawable.bg_pill_warn)
                binding.btnToggleFloatingTaskbar.setTextColor(ContextCompat.getColor(this, R.color.status_warn))
            }
            else -> {
                binding.btnToggleFloatingTaskbar.text = "Taskbar nổi: Tắt"
                binding.btnToggleFloatingTaskbar.setBackgroundResource(R.drawable.bg_pill_neutral)
                binding.btnToggleFloatingTaskbar.setTextColor(ContextCompat.getColor(this, R.color.text_secondary))
            }
        }
    }

    private fun openOverlayPermissionSettings() {
        Toast.makeText(
            this,
            "Hãy bật 'Hiển thị trên ứng dụng khác' cho SimPC để Thanh Taskbar PC luôn hiện như Laptop!",
            Toast.LENGTH_LONG
        ).show()
        val intent = Intent(
            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
            Uri.parse("package:$packageName")
        )
        runCatching { startActivity(intent) }
    }

    private fun maybePromptFloatingTaskbarPermissionOnce() {
        if (isFinishing || isDestroyed) return
        if (!desktopPrefs.floatingTaskbarEnabled || Settings.canDrawOverlays(this)) return
        if (desktopPrefs.hasPromptedOverlayPermission || availableUpdate != null) return

        desktopPrefs.hasPromptedOverlayPermission = true
        AlertDialog.Builder(this)
            .setTitle("Bật Thanh Taskbar PC mặc định")
            .setMessage(
                "Cấp quyền 'Hiển thị trên ứng dụng khác' (chỉ 1 lần) để Thanh Taskbar PC tự động hiện ở đáy màn hình khi bạn mở ứng dụng khác trên 4G (không cần Shizuku, giống Sentio Desktop / Laptop)."
            )
            .setPositiveButton("Bật ngay") { _, _ -> openOverlayPermissionSettings() }
            .setNegativeButton("Để sau", null)
            .show()
    }

    private fun observeStateFlows() {
        lifecycleScope.launch {
            shizukuBridge.state.collect { updateShizukuPill(it) }
        }
        lifecycleScope.launch {
            peripheralDetector.status.collect { updatePeripheralBadge(it) }
        }
        lifecycleScope.launch {
            internalWindowManager.state.collect { internalState ->
                syncAndRenderInternalWindows(internalState)
                renderTaskbarTabs(windowManager.uiState.value)
                updateDesktopEmptyVisibility()
            }
        }
        lifecycleScope.launch {
            windowManager.uiState.collect { uiState ->
                syncWindowViewsAndEngines(uiState)
                renderDesktop(uiState)
                renderTaskbarTabs(uiState)
                updateModeToggleVisuals()

                // Auto-enter Mode 2 once newly opened game's VirtualDisplay is ready
                val pendingId = pendingAutoGameModeWindowId
                if (pendingId != null) {
                    val win = uiState.windows.firstOrNull { it.windowId == pendingId }
                    if (win != null && win.tileSnapshot.hasDisplay) {
                        pendingAutoGameModeWindowId = null
                        if (inputRouter.mode != ControlMode.MODE_2_GAME) {
                            switchControlMode(ControlMode.MODE_2_GAME, showBanner = true)
                        }
                    }
                }
            }
        }
    }

    private fun updatePeripheralBadge(status: PeripheralStatus) {
        if (!status.hasAnyExternal) {
            binding.tvPeripheralBadge.visibility = View.GONE
            return
        }
        binding.tvPeripheralBadge.visibility = View.VISIBLE
        binding.tvPeripheralBadge.text = when {
            status.hasBoth -> "KB+M"
            status.hasExternalMouse -> "Chuột"
            else -> "Phím"
        }
    }

    private fun syncWindowViewsAndEngines(uiState: DesktopUiState) {
        val activeIds = uiState.windows.mapTo(HashSet()) { it.windowId }

        val staleIds = windowViews.keys.filterNot { it in activeIds }
        for (id in staleIds) {
            windowViews.remove(id)?.let { binding.floatingWindowsLayer.removeView(it) }
            windowEngines.remove(id)?.releaseAll()
            loadedProfiles.remove(id)
            if (editingWindowId == id) {
                editingWindowId = null
                draftEditingProfile = null
            }
        }

        for (win in uiState.windows) {
            if (!windowViews.containsKey(win.windowId)) {
                val view = FloatingWindowView(this).apply {
                    windowId = win.windowId
                    listener = this@MainActivity
                }
                windowViews[win.windowId] = view
                binding.floatingWindowsLayer.addView(view)
            }
            val engine = windowEngines.getOrPut(win.windowId) {
                KeymapEngine(VirtualTouchSynthesizer(touchDispatcher, uptimeClock), uptimeClock)
            }
            val profile = loadedProfiles.getOrPut(win.windowId) {
                keymapRepository.loadOrCreateDefault(win.app.packageName, win.app.label)
            }
            engine.configure(
                displayId = win.tileSnapshot.displayId,
                width = win.tileSnapshot.width.coerceAtLeast(1),
                height = win.tileSnapshot.height.coerceAtLeast(1),
                profile = profile
            )
        }
    }

    private fun renderDesktop(uiState: DesktopUiState) {
        val focusedId = uiState.focusedWindow?.windowId
        val sortedByZ = uiState.windows.sortedBy { it.zIndex }

        for (win in sortedByZ) {
            val view = windowViews[win.windowId] ?: continue
            val editingThis = editingWindowId == win.windowId
            val prof = if (editingThis) draftEditingProfile else loadedProfiles[win.windowId]
            view.render(
                state = win,
                isFocused = win.windowId == focusedId,
                controlMode = inputRouter.mode,
                profile = prof,
                showHudInMode2 = showHudInMode2,
                editingThisWindow = editingThis
            )
            view.bringToFront()
        }

        // Keep Mode 2 capture overlay cleanly above floating windows when Mode 2 is active
        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            binding.pointerCaptureHost.bringToFront()
        }
        if (binding.startMenuPanel.visibility == View.VISIBLE) {
            binding.startMenuPanel.bringToFront()
        }
        if (binding.tvModeBanner.visibility == View.VISIBLE) {
            binding.tvModeBanner.bringToFront()
        }

        updateDesktopEmptyVisibility()
    }

    private fun updateDesktopEmptyVisibility() {
        val hasVisibleShizuku = windowManager.uiState.value.windows.any { !it.isMinimized }
        val hasVisibleInternal = internalWindowManager.state.value.windows.any { !it.isMinimized }
        val hasAnyVisible = hasVisibleShizuku || hasVisibleInternal
        binding.tvDesktopHint.visibility = View.GONE
        binding.desktopClockWidget.visibility = if (hasAnyVisible) View.GONE else View.VISIBLE
    }

    private fun syncAndRenderInternalWindows(internalState: InternalDesktopState) {
        val activeIds = internalState.windows.mapTo(HashSet()) { it.windowId }
        val staleIds = internalWindowViews.keys.filterNot { it in activeIds }
        for (id in staleIds) {
            internalWindowViews.remove(id)?.let { view ->
                view.destroyWebView()
                binding.floatingWindowsLayer.removeView(view)
            }
        }

        val focusedId = internalState.focusedWindow?.windowId
        val sorted = internalState.windows.sortedBy { it.zIndex }
        for (win in sorted) {
            val view = internalWindowViews.getOrPut(win.windowId) {
                InternalWindowView(this).apply {
                    windowId = win.windowId
                    listener = this@MainActivity
                }.also { createdView ->
                    binding.floatingWindowsLayer.addView(createdView)
                    if (win.kind == InternalWindowKind.GAME) {
                        val bridge = SimPcCloudBridge(
                            context = applicationContext,
                            windowId = win.windowId,
                            gameId = win.appKey,
                            sessionStore = masterSessionStore,
                            apiClient = supabaseApiClient,
                            syncManager = cloudSyncManager,
                            onRequestMasterLogin = { runOnUiThread { openMasterAuthFlow() } },
                            onWindowAccountBound = { wId, _, username ->
                                runOnUiThread {
                                    val baseTitle = win.title.substringBefore(" [")
                                    internalWindowManager.updateTitle(wId, "$baseTitle [$username]")
                                }
                            }
                        )
                        createdView.attachCloudBridge(bridge, win.kind)
                    }
                }
            }
            view.render(win, isFocused = win.windowId == focusedId)
        }
        val focusedView = focusedId?.let { internalWindowViews[it] }
        if (focusedView != null) {
            val topInternalIdx = internalWindowViews.values.maxOfOrNull {
                binding.floatingWindowsLayer.indexOfChild(it)
            } ?: -1
            if (binding.floatingWindowsLayer.indexOfChild(focusedView) < topInternalIdx) {
                binding.floatingWindowsLayer.post {
                    focusedView.bringToFront()
                    if (binding.startMenuPanel.visibility == View.VISIBLE) {
                        binding.startMenuPanel.bringToFront()
                    }
                    if (binding.tvModeBanner.visibility == View.VISIBLE) {
                        binding.tvModeBanner.bringToFront()
                    }
                }
            }
        }
    }

    private fun openGameHubDialog() {
        hideStartMenu()
        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
        }
        GameHubDialog.show(
            activity = this,
            onPlayGame = { game, forceNewSlot -> openBuiltInGameWindow(game, forceNewSlot) },
            onOpenBrowser = { url, title -> openInternalBrowserWindow(url, title) }
        )
    }

    private fun openBuiltInGameWindow(game: BuiltInGameInfo, forceNewSlot: Boolean) {
        val (deskW, deskH) = getDesktopSize()
        val d = resources.displayMetrics.density
        val opened = internalWindowManager.openGameWindow(
            game = game,
            desktopWidth = deskW,
            desktopHeight = deskH,
            minWidth = (240f * d).toInt(),
            minHeight = (170f * d).toInt(),
            cascadeStepPx = (26f * d).toInt(),
            forceNewSlot = forceNewSlot
        )
        if (opened == null) {
            showTransientBanner("Đã đạt tối đa ${InternalWindowManager.MAX_INTERNAL_WINDOWS} cửa sổ Game/Web mở cùng lúc.")
        } else {
            lastFocusedIsInternal = true
            binding.floatingWindowsLayer.post {
                internalWindowViews[opened.windowId]?.requestWebFocus()
            }
        }
    }

    private fun openInternalBrowserWindow(url: String, title: String) {
        hideStartMenu()
        val (deskW, deskH) = getDesktopSize()
        val d = resources.displayMetrics.density
        val opened = internalWindowManager.openBrowserWindow(
            initialUrl = url,
            title = title,
            desktopWidth = deskW,
            desktopHeight = deskH,
            minWidth = (240f * d).toInt(),
            minHeight = (170f * d).toInt(),
            cascadeStepPx = (26f * d).toInt()
        )
        if (opened == null) {
            showTransientBanner("Đã đạt tối đa ${InternalWindowManager.MAX_INTERNAL_WINDOWS} cửa sổ Game/Web mở cùng lúc.")
        } else {
            lastFocusedIsInternal = true
        }
    }

    private fun renderTaskbarTabs(uiState: DesktopUiState) {
        val focusedId = uiState.focusedWindow?.windowId
        val internalState = internalWindowManager.state.value
        val focusedInternalId = internalState.focusedWindow?.windowId

        val signature = buildString {
            append(inputRouter.mode.name).append('|').append(focusedId).append('|').append(focusedInternalId).append('|')
            for (win in uiState.windows) {
                append('S').append(win.windowId).append(':').append(win.isMinimized).append(',')
            }
            for (win in internalState.windows) {
                append('I').append(win.windowId).append(':').append(win.isMinimized).append(':').append(win.title).append(',')
            }
        }
        if (signature == lastTaskbarTabsSignature) return
        lastTaskbarTabsSignature = signature

        binding.taskbarTabsContainer.removeAllViews()
        val inflater = LayoutInflater.from(this)

        // 1. Native Zero-Shizuku Game & Browser Windows
        for (win in internalState.windows) {
            val tabBinding = ItemTaskbarTabBinding.inflate(inflater, binding.taskbarTabsContainer, false)
            tabBinding.ivTabIcon.setImageResource(
                if (win.kind == InternalWindowKind.GAME) R.drawable.ic_dex_grid else R.drawable.ic_snap
            )
            tabBinding.ivTabIcon.setColorFilter(
                runCatching { android.graphics.Color.parseColor(win.accentHex) }
                    .getOrDefault(ContextCompat.getColor(this, R.color.accent_game))
            )
            tabBinding.tvTabTitle.text = win.title

            val isFocused = win.windowId == focusedInternalId && !win.isMinimized
            val indicatorColor = when {
                win.isMinimized -> R.color.border_subtle
                isFocused -> R.color.accent_game
                else -> R.color.text_secondary
            }
            tabBinding.tabActiveIndicator.setBackgroundColor(ContextCompat.getColor(this, indicatorColor))
            tabBinding.taskbarTabRoot.alpha = if (win.isMinimized) 0.65f else 1.0f
            tabBinding.taskbarTabRoot.setBackgroundResource(
                if (isFocused) R.drawable.bg_pill_game else R.drawable.bg_pill_neutral
            )
            tabBinding.root.setOnClickListener {
                hideStartMenu()
                internalWindowManager.onTaskbarTabClicked(win.windowId)
            }
            binding.taskbarTabsContainer.addView(tabBinding.root)
        }

        // 2. Shizuku Pro VirtualDisplay Windows
        for (win in uiState.windows) {
            val tabBinding = ItemTaskbarTabBinding.inflate(inflater, binding.taskbarTabsContainer, false)
            tabBinding.ivTabIcon.setImageDrawable(win.app.icon)
            tabBinding.tvTabTitle.text = win.app.label

            val isFocused = win.windowId == focusedId && !win.isMinimized
            val indicatorColor = when {
                win.isMinimized -> R.color.border_subtle
                isFocused && inputRouter.mode == ControlMode.MODE_2_GAME -> R.color.accent_game
                isFocused -> R.color.accent_ui
                else -> R.color.text_secondary
            }
            tabBinding.tabActiveIndicator.setBackgroundColor(ContextCompat.getColor(this, indicatorColor))
            tabBinding.taskbarTabRoot.alpha = if (win.isMinimized) 0.65f else 1.0f
            tabBinding.taskbarTabRoot.setBackgroundResource(
                if (isFocused) R.drawable.bg_pill_ui else R.drawable.bg_pill_neutral
            )
            tabBinding.root.setOnClickListener {
                hideStartMenu()
                windowManager.onTaskbarTabClicked(win.windowId)
            }
            binding.taskbarTabsContainer.addView(tabBinding.root)
        }
        binding.taskbarTabsContainer.requestLayout()
    }

    private fun updateModeToggleVisuals() {
        val isMode2 = inputRouter.mode == ControlMode.MODE_2_GAME
        binding.btnMode1Ui.setBackgroundResource(if (!isMode2) R.drawable.bg_pill_ui else 0)
        binding.btnMode1Ui.setTextColor(
            ContextCompat.getColor(this, if (!isMode2) R.color.text_primary else R.color.text_secondary)
        )
        binding.btnMode2Game.setBackgroundResource(if (isMode2) R.drawable.bg_pill_game else 0)
        binding.btnMode2Game.setTextColor(
            ContextCompat.getColor(this, if (isMode2) R.color.text_primary else R.color.text_secondary)
        )
    }

    private fun updateShizukuPill(state: ShizukuState) {
        when (state) {
            is ShizukuState.Connected -> {
                binding.btnShizukuStatus.setBackgroundResource(R.drawable.bg_pill_game)
                binding.ivShizukuIcon.setColorFilter(ContextCompat.getColor(this, R.color.accent_game))
                binding.tvShizukuStatus.text = "Pro"
                binding.tvDesktopModeSubtitle.text = "SimPC Laptop • Chế độ Pro (Đa cửa sổ + Game PC)"
                binding.tvDesktopModeSubtitle.setTextColor(ContextCompat.getColor(this, R.color.accent_game))
            }
            ShizukuState.Connecting -> {
                binding.btnShizukuStatus.setBackgroundResource(R.drawable.bg_pill_ui)
                binding.ivShizukuIcon.setColorFilter(ContextCompat.getColor(this, R.color.accent_ui))
                binding.tvShizukuStatus.text = "..."
            }
            ShizukuState.PermissionRequired -> {
                binding.btnShizukuStatus.setBackgroundResource(R.drawable.bg_pill_warn)
                binding.ivShizukuIcon.setColorFilter(ContextCompat.getColor(this, R.color.status_warn))
                binding.tvShizukuStatus.text = "Cấp quyền"
                binding.tvDesktopModeSubtitle.text = "SimPC Laptop • Chế độ 4G/Sentio (Chạm nút vàng bật Pro)"
                binding.tvDesktopModeSubtitle.setTextColor(ContextCompat.getColor(this, R.color.accent_ui))
            }
            ShizukuState.NotRunning, ShizukuState.NotInstalled, is ShizukuState.Error -> {
                binding.btnShizukuStatus.setBackgroundResource(R.drawable.bg_pill_ui)
                binding.ivShizukuIcon.setColorFilter(ContextCompat.getColor(this, R.color.accent_ui))
                binding.tvShizukuStatus.text = "4G•PC"
                binding.tvDesktopModeSubtitle.text = "SimPC Laptop • Chế độ 4G/Sentio (Không cần Shizuku)"
                binding.tvDesktopModeSubtitle.setTextColor(ContextCompat.getColor(this, R.color.accent_ui))
            }
        }
    }

    private fun toggleKeymapEditorOnFocusedWindow() {
        val focused = windowManager.uiState.value.focusedWindow
        if (editingWindowId != null) {
            editingWindowId = null
            draftEditingProfile = null
            renderDesktop(windowManager.uiState.value)
            return
        }
        if (focused == null) {
            Toast.makeText(this, "Hãy mở ít nhất 1 game trước khi chỉnh phím.", Toast.LENGTH_SHORT).show()
            return
        }
        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
        }
        editingWindowId = focused.windowId
        draftEditingProfile = loadedProfiles[focused.windowId]
            ?: keymapRepository.loadOrCreateDefault(focused.app.packageName, focused.app.label)
        renderDesktop(windowManager.uiState.value)
        showTransientBanner("Đang chỉnh phím cho ${focused.app.label} — Kéo nút khớp HUD game, chạm đúp nút để đổi phím")
    }

    private fun activeFocusedEngine(): KeymapEngine? {
        val id = windowManager.uiState.value.focusedWindow?.windowId ?: return null
        return windowEngines[id]
    }

    private fun showTransientBanner(message: String) {
        bannerHideJob?.cancel()
        binding.tvModeBanner.text = message
        binding.tvModeBanner.visibility = View.VISIBLE
        binding.tvModeBanner.bringToFront()
        bannerHideJob = lifecycleScope.launch {
            delay(3200L)
            binding.tvModeBanner.visibility = View.GONE
        }
    }

    // --- FloatingWindowView.Listener ---

    override fun getDesktopSize(): Pair<Int, Int> {
        val w = binding.floatingWindowsLayer.width.takeIf { it > 0 } ?: resources.displayMetrics.widthPixels
        val h = binding.floatingWindowsLayer.height.takeIf { it > 0 }
            ?: (resources.displayMetrics.heightPixels - (46 * resources.displayMetrics.density).toInt())
        return w to h
    }

    override fun onWindowFocused(windowId: Int) {
        hideStartMenu()
        lastFocusedIsInternal = false
        val prevId = windowManager.uiState.value.focusedWindow?.windowId
        if (prevId != windowId) {
            if (prevId != null) {
                windowEngines[prevId]?.releaseVirtualInputsOnly()
            }
            windowManager.bringToFront(windowId)
        }
    }

    override fun onWindowBoundsDragging(windowId: Int, newBounds: WindowRect) {
        windowManager.updateBoundsLive(windowId, newBounds, exitMaximized = true)
    }

    override fun onWindowSurfaceCommitted(windowId: Int, surface: Surface, contentWidth: Int, contentHeight: Int) {
        windowManager.commitWindowSurface(windowId, surface, contentWidth, contentHeight, shizukuBridge.service)
    }

    override fun onWindowSurfaceDestroyed(windowId: Int) {
        windowEngines[windowId]?.releaseAll()
        windowManager.onWindowSurfaceDestroyed(windowId, shizukuBridge.service)
    }

    override fun onWindowMinimizeRequested(windowId: Int) {
        if (inputRouter.mode == ControlMode.MODE_2_GAME &&
            windowManager.uiState.value.focusedWindow?.windowId == windowId
        ) {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
        }
        windowEngines[windowId]?.releaseVirtualInputsOnly()
        windowManager.minimizeWindow(windowId)
    }

    override fun onWindowMaximizeToggleRequested(windowId: Int) {
        val (deskW, deskH) = getDesktopSize()
        windowManager.toggleMaximize(windowId, deskW, deskH)
        binding.floatingWindowsLayer.post {
            windowViews[windowId]?.commitCurrentTextureToVirtualDisplay()
        }
    }

    override fun onWindowCloseRequested(windowId: Int) {
        if (inputRouter.mode == ControlMode.MODE_2_GAME &&
            windowManager.uiState.value.focusedWindow?.windowId == windowId
        ) {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
        }
        windowEngines[windowId]?.releaseAll()
        windowManager.closeWindow(windowId, shizukuBridge.service)
    }

    override fun onWindowBackRequested(windowId: Int) {
        windowManager.sendBackToWindow(windowId, shizukuBridge.service)
    }

    override fun onWindowFreeformRequested(windowId: Int) {
        windowManager.launchWindowFreeform(windowId, shizukuBridge.service)
    }

    override fun onWindowScaleModeCycleRequested(windowId: Int) {
        val changed = windowManager.cycleWindowScaleMode(windowId) ?: return
        val (pkg, nextMode) = changed
        desktopPrefs.setScaleModeForPackage(pkg, nextMode)
        renderDesktop(windowManager.uiState.value)
        showTransientBanner("Khung hình cửa sổ: ${nextMode.description}")
        binding.floatingWindowsLayer.post {
            windowViews[windowId]?.commitCurrentTextureToVirtualDisplay()
        }
    }

    override fun onOpenShizukuGuideRequested() {
        ShizukuGuideDialog.show(this, shizukuBridge)
    }

    override fun onPhysicalTouch(windowId: Int, action: Int, pointerId: Int, displayX: Float, displayY: Float) {
        val engine = windowEngines[windowId] ?: return
        when (action) {
            MotionEvent.ACTION_DOWN -> engine.onPhysicalTouchDown(pointerId, displayX, displayY)
            MotionEvent.ACTION_MOVE -> engine.onPhysicalTouchMove(pointerId, displayX, displayY)
            MotionEvent.ACTION_UP -> engine.onPhysicalTouchUp(pointerId)
        }
    }

    override fun onPhysicalTouchAllReleased(windowId: Int) {
        windowEngines[windowId]?.releasePhysicalTouches()
    }

    override fun onDeXMouseScroll(windowId: Int, displayX: Float, displayY: Float, vScroll: Float) {
        val engine = windowEngines[windowId] ?: return
        // Translate PC mouse wheel scroll into a quick smooth touch swipe inside the app window
        lifecycleScope.launch {
            val deltaY = (vScroll * 110f).coerceIn(-220f, 220f)
            val scrollPid = 99
            engine.onPhysicalTouchDown(scrollPid, displayX, displayY)
            delay(12L)
            engine.onPhysicalTouchMove(scrollPid, displayX, displayY + deltaY * 0.5f)
            delay(12L)
            engine.onPhysicalTouchMove(scrollPid, displayX, displayY + deltaY)
            delay(12L)
            engine.onPhysicalTouchUp(scrollPid)
        }
    }

    override fun onEditorAddButtonRequested(windowId: Int) {
        val draft = draftEditingProfile ?: return
        KeymapProfileDialog.showBindKeyDialog(this, existingButton = null) { newButton ->
            draftEditingProfile = draft.copy(buttons = draft.buttons + newButton)
            renderDesktop(windowManager.uiState.value)
        }
    }

    override fun onEditorSettingsRequested(windowId: Int) {
        val draft = draftEditingProfile ?: return
        KeymapProfileDialog.showSettings(this, draft, keymapRepository) { updated ->
            draftEditingProfile = updated
            renderDesktop(windowManager.uiState.value)
        }
    }

    override fun onEditorDeleteButtonRequested(windowId: Int, buttonId: String) {
        val draft = draftEditingProfile ?: return
        draftEditingProfile = draft.copy(buttons = draft.buttons.filterNot { it.id == buttonId })
        renderDesktop(windowManager.uiState.value)
    }

    override fun onEditorButtonRebindRequested(windowId: Int, button: KeyButtonConfig) {
        val draft = draftEditingProfile ?: return
        KeymapProfileDialog.showBindKeyDialog(this, existingButton = button) { updatedBtn ->
            draftEditingProfile = draft.copy(
                buttons = draft.buttons.map { if (it.id == updatedBtn.id) updatedBtn else it }
            )
            renderDesktop(windowManager.uiState.value)
        }
    }

    override fun onEditorProfileDraftChanged(windowId: Int, profile: KeymapProfile) {
        draftEditingProfile = profile
    }

    override fun onEditorSaveRequested(windowId: Int) {
        val draft = draftEditingProfile ?: return
        val saved = keymapRepository.saveProfile(draft)
        loadedProfiles[windowId] = draft
        windowEngines[windowId]?.updateProfile(draft)
        editingWindowId = null
        draftEditingProfile = null
        renderDesktop(windowManager.uiState.value)
        showTransientBanner(if (saved) "Đã lưu hồ sơ phím JSON cho ${draft.displayName}" else "Lưu hồ sơ phím thất bại")
    }

    override fun onEditorCancelRequested(windowId: Int) {
        editingWindowId = null
        draftEditingProfile = null
        renderDesktop(windowManager.uiState.value)
    }

    // --- InternalWindowView.Listener (Zero-Shizuku Native Games & PC Web Browser) ---

    override fun onInternalWindowFocused(windowId: Int) {
        hideStartMenu()
        lastFocusedIsInternal = true
        if (internalWindowManager.state.value.focusedWindow?.windowId != windowId) {
            internalWindowManager.bringToFront(windowId)
        }
    }

    override fun onInternalWindowBoundsChanged(windowId: Int, newBounds: WindowRect) {
        internalWindowManager.updateBoundsLive(windowId, newBounds)
    }

    override fun onInternalWindowMinimize(windowId: Int) {
        internalWindowManager.minimizeWindow(windowId)
    }

    override fun onInternalWindowMaximizeToggle(windowId: Int) {
        val (deskW, deskH) = getDesktopSize()
        internalWindowManager.toggleMaximize(windowId, deskW, deskH)
    }

    override fun onInternalWindowClose(windowId: Int) {
        if (::cloudSyncManager.isInitialized) {
            cloudSyncManager.flushAndCloseWindowAsync(windowId)
        }
        internalWindowManager.closeWindow(windowId)
    }

    override fun onInternalWindowCloneSlot(windowId: Int, gameId: String) {
        val game = SimPcGameCatalog.findById(gameId) ?: return
        openBuiltInGameWindow(game, forceNewSlot = true)
    }

    override fun onInternalWindowTitleChanged(windowId: Int, title: String) {
        internalWindowManager.updateTitle(windowId, title)
    }

    // --- Adapters ---

    private class DesktopShortcutAdapter(
        private val iconSizeProvider: () -> DesktopIconSize,
        private val onClick: (InstalledAppInfo) -> Unit,
        private val onLongClick: (InstalledAppInfo) -> Unit
    ) : RecyclerView.Adapter<DesktopShortcutAdapter.VH>() {
        private var items: List<InstalledAppInfo> = emptyList()
        fun submit(newItems: List<InstalledAppInfo>) {
            items = newItems
            notifyDataSetChanged()
        }
        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
            val b = ItemDesktopShortcutBinding.inflate(LayoutInflater.from(parent.context), parent, false)
            return VH(b)
        }
        override fun onBindViewHolder(holder: VH, position: Int) {
            val item = items[position]
            val pref = iconSizeProvider()
            val d = holder.binding.root.resources.displayMetrics.density
            val iconPx = (pref.iconDp * d).toInt()
            val cellPx = (pref.cellWidthDp * d).toInt()

            holder.binding.shortcutCellRoot.layoutParams = holder.binding.shortcutCellRoot.layoutParams.apply {
                width = cellPx
            }
            holder.binding.ivShortcutIcon.layoutParams = holder.binding.ivShortcutIcon.layoutParams.apply {
                width = iconPx
                height = iconPx
            }
            holder.binding.ivShortcutIcon.setImageDrawable(item.icon)
            holder.binding.tvShortcutLabel.text = item.label
            holder.binding.root.setOnClickListener { onClick(item) }
            holder.binding.root.setOnLongClickListener { onLongClick(item); true }
        }
        override fun getItemCount(): Int = items.size
        class VH(val binding: ItemDesktopShortcutBinding) : RecyclerView.ViewHolder(binding.root)
    }

    private class StartMenuAdapter(
        private val onClick: (InstalledAppInfo) -> Unit,
        private val onLongClick: (InstalledAppInfo) -> Unit
    ) : RecyclerView.Adapter<StartMenuAdapter.VH>() {
        private var items: List<InstalledAppInfo> = emptyList()
        fun submit(newItems: List<InstalledAppInfo>) {
            items = newItems
            notifyDataSetChanged()
        }
        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
            val b = ItemAppGridBinding.inflate(LayoutInflater.from(parent.context), parent, false)
            return VH(b)
        }
        override fun onBindViewHolder(holder: VH, position: Int) {
            val item = items[position]
            holder.binding.ivAppIcon.setImageDrawable(item.icon)
            holder.binding.tvAppLabel.text = item.label
            holder.binding.tvGameTag.visibility = if (item.isGame) View.VISIBLE else View.GONE
            holder.binding.root.setOnClickListener { onClick(item) }
            holder.binding.root.setOnLongClickListener { onLongClick(item); true }
        }
        override fun getItemCount(): Int = items.size
        class VH(val binding: ItemAppGridBinding) : RecyclerView.ViewHolder(binding.root)
    }

    companion object {
        const val EXTRA_OPEN_EXE_DIALOG = "simpc_open_exe_dialog"
    }
}
