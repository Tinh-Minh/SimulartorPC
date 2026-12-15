package com.simpc.app.ui

import android.content.pm.ActivityInfo
import android.os.Bundle
import android.os.SystemClock
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.Surface
import android.view.View
import android.view.ViewGroup
import android.widget.LinearLayout
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import com.simpc.app.R
import com.simpc.app.apps.InstalledAppInfo
import com.simpc.app.apps.InstalledAppRepository
import com.simpc.app.databinding.ActivityMainBinding
import com.simpc.app.display.TileLayoutMode
import com.simpc.app.display.WorkspaceManager
import com.simpc.app.display.WorkspaceUiState
import com.simpc.app.input.AndroidTouchDispatcher
import com.simpc.app.input.ControlMode
import com.simpc.app.input.InputModeRouter
import com.simpc.app.input.KeyRouteOutcome
import com.simpc.app.input.KeymapEngine
import com.simpc.app.input.MonotonicClock
import com.simpc.app.input.VirtualTouchSynthesizer
import com.simpc.app.keymap.KeyButtonConfig
import com.simpc.app.keymap.KeymapProfile
import com.simpc.app.keymap.KeymapRepository
import com.simpc.app.keymap.TriggerCodes
import com.simpc.app.shizuku.ShizukuBridge
import com.simpc.app.shizuku.ShizukuState
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.File

/**
 * SimPC Desktop Host Activity:
 * - Hosts 1 to 4 live concurrent app/game tiles powered by VirtualDisplay + Shizuku
 * - Implements the strict 2-mode control model:
 *     Mode 1 (UI): Mouse & keyboard control SimPC UI only; games do NOT receive mouse/keyboard
 *     Mode 2 (Game): Pointer Capture mouse look + WASD/keymaps for focused tile + physical touch always active
 * - Provides visual drag-and-drop Keymap Editor saving per-game JSON profiles
 */
class MainActivity : AppCompatActivity(), TileWindowView.Listener {

    private lateinit var binding: ActivityMainBinding
    private lateinit var shizukuBridge: ShizukuBridge
    private lateinit var workspaceManager: WorkspaceManager
    private lateinit var appRepository: InstalledAppRepository
    private lateinit var keymapRepository: KeymapRepository

    private val inputRouter = InputModeRouter(initialMode = ControlMode.MODE_1_UI)
    private lateinit var touchDispatcher: AndroidTouchDispatcher
    private lateinit var tileEngines: List<KeymapEngine>
    private lateinit var tileViews: List<TileWindowView>

    private val loadedProfiles = arrayOfNulls<KeymapProfile>(WorkspaceUiState.MAX_TILES)
    private var editingTileIndex: Int? = null
    private var draftEditingProfile: KeymapProfile? = null
    private var showHudInMode2: Boolean = true
    private var landscapeLocked: Boolean = false

    private var cachedInstalledApps: List<InstalledAppInfo> = emptyList()
    private var previousMouseButtonState: Int = 0
    private var cameraIdleJob: Job? = null
    private var bannerHideJob: Job? = null
    private var currentRenderedLayout: TileLayoutMode? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        enableImmersiveFullscreen()

        shizukuBridge = ShizukuBridge(applicationContext)
        workspaceManager = WorkspaceManager(applicationContext)
        appRepository = InstalledAppRepository(applicationContext)
        keymapRepository = KeymapRepository(File(filesDir, "keymap_profiles"))

        touchDispatcher = AndroidTouchDispatcher { shizukuBridge.service }
        val uptimeClock = MonotonicClock { SystemClock.uptimeMillis() }
        tileEngines = List(WorkspaceUiState.MAX_TILES) {
            KeymapEngine(
                synthesizer = VirtualTouchSynthesizer(touchDispatcher, uptimeClock),
                clock = uptimeClock
            )
        }
        tileViews = List(WorkspaceUiState.MAX_TILES) { index ->
            TileWindowView(this).apply {
                tileIndex = index
                listener = this@MainActivity
            }
        }

        setupTaskbarControls()
        setupPointerCaptureHost()
        observeStateFlows()

        shizukuBridge.register()
        preloadInstalledApps()
    }

    override fun onResume() {
        super.onResume()
        enableImmersiveFullscreen()
        shizukuBridge.refreshStatus()
    }

    override fun onPause() {
        super.onPause()
        // Always release pointer capture & virtual fingers when backgrounding so no keys stick
        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            enableImmersiveFullscreen()
        } else if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
        }
    }

    override fun onDestroy() {
        cameraIdleJob?.cancel()
        tileEngines.forEach { it.releaseAll() }
        workspaceManager.releaseAll(shizukuBridge.service)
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

    private fun preloadInstalledApps() {
        lifecycleScope.launch {
            cachedInstalledApps = appRepository.loadLaunchableApps()
        }
    }

    private fun setupTaskbarControls() {
        binding.btnApps.setOnClickListener {
            openAppPickerForTile(workspaceManager.uiState.value.focusedTileIndex)
        }

        binding.btnLayout1.setOnClickListener { workspaceManager.setLayoutMode(TileLayoutMode.SINGLE) }
        binding.btnLayout2H.setOnClickListener { workspaceManager.setLayoutMode(TileLayoutMode.SPLIT_HORIZONTAL) }
        binding.btnLayout2V.setOnClickListener { workspaceManager.setLayoutMode(TileLayoutMode.SPLIT_VERTICAL) }
        binding.btnLayout12.setOnClickListener { workspaceManager.setLayoutMode(TileLayoutMode.ONE_PLUS_TWO) }
        binding.btnLayout2x2.setOnClickListener { workspaceManager.setLayoutMode(TileLayoutMode.GRID_2X2) }

        binding.btnMode1Ui.setOnClickListener {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = true)
        }
        binding.btnMode2Game.setOnClickListener {
            switchControlMode(ControlMode.MODE_2_GAME, showBanner = true)
        }

        binding.btnEditKeymap.setOnClickListener {
            toggleKeymapEditorOnFocusedTile()
        }

        binding.btnToggleHud.setOnClickListener {
            showHudInMode2 = !showHudInMode2
            renderAllTiles(workspaceManager.uiState.value)
            showTransientBanner(if (showHudInMode2) "Đã hiện lớp gợi ý phím HUD trong Chế độ 2" else "Đã ẩn HUD gợi ý phím")
        }

        binding.btnRotateLock.setOnClickListener {
            landscapeLocked = !landscapeLocked
            requestedOrientation = if (landscapeLocked) {
                ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            } else {
                ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
            }
            binding.btnRotateLock.text = if (landscapeLocked) "Khóa ngang" else "Tự xoay"
        }

        binding.btnShizukuStatus.setOnClickListener {
            ShizukuGuideDialog.show(this, shizukuBridge)
        }
    }

    /**
     * Configures View.OnCapturedPointerListener for true PC-style relative mouse rotation
     * and full mouse button / wheel forwarding in Mode 2.
     */
    private fun setupPointerCaptureHost() {
        binding.pointerCaptureHost.setOnCapturedPointerListener { _, event ->
            if (inputRouter.mode != ControlMode.MODE_2_GAME) {
                return@setOnCapturedPointerListener false
            }
            val engine = activeFocusedEngine() ?: return@setOnCapturedPointerListener false

            // 1. Diff mouse button bitmask (catches BOTH USB and Bluetooth mice reliably!)
            syncMouseButtonBitmask(event.buttonState, engine)

            when (event.actionMasked) {
                MotionEvent.ACTION_MOVE, MotionEvent.ACTION_HOVER_MOVE -> {
                    // During Pointer Capture, event.x / event.y are raw relative deltas!
                    val dx = event.x
                    val dy = event.y
                    if (dx != 0f || dy != 0f) {
                        inputRouter.onCapturedMouseDelta(dx, dy, engine)
                    }
                }

                MotionEvent.ACTION_SCROLL -> {
                    val vScroll = event.getAxisValue(MotionEvent.AXIS_VSCROLL)
                    inputRouter.onMouseScroll(vScroll, engine)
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
        // Let AlertDialogs or keymap editor handle keys normally when active
        if (editingTileIndex != null) {
            return super.dispatchKeyEvent(event)
        }

        // Only intercept physical hardware keyboards (leave virtual system volume/power alone!)
        if (event.keyCode == KeyEvent.KEYCODE_VOLUME_UP ||
            event.keyCode == KeyEvent.KEYCODE_VOLUME_DOWN ||
            event.keyCode == KeyEvent.KEYCODE_POWER
        ) {
            return super.dispatchKeyEvent(event)
        }

        val focusedTile = workspaceManager.uiState.value.focusedTile
        val engine = activeFocusedEngine()

        val outcome = when (event.action) {
            KeyEvent.ACTION_DOWN -> inputRouter.onKeyDown(
                keyCode = event.keyCode,
                repeatCount = event.repeatCount,
                isCtrlPressed = event.isCtrlPressed,
                activeEngine = engine,
                allowMode1RawKeyboard = focusedTile.allowMode1Keyboard
            )
            KeyEvent.ACTION_UP -> inputRouter.onKeyUp(
                keyCode = event.keyCode,
                isCtrlPressed = event.isCtrlPressed,
                activeEngine = engine,
                allowMode1RawKeyboard = focusedTile.allowMode1Keyboard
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
                    val nextIdx = workspaceManager.cycleFocusTile()
                    showTransientBanner("Đang chọn Ô #${nextIdx + 1}")
                }
                true
            }

            KeyRouteOutcome.CONSUMED_BY_GAME_KEYMAP -> true

            KeyRouteOutcome.FORWARD_RAW_KEY_TO_TILE -> {
                val displayId = focusedTile.displayId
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
            // Exit keymap editor first if open
            if (editingTileIndex != null) {
                editingTileIndex = null
                draftEditingProfile = null
            }
            val focused = workspaceManager.uiState.value.focusedTile
            if (!focused.hasDisplay) {
                showTransientBanner("Hãy mở 1 game vào Ô #${focused.tileIndex + 1} trước khi bật Chế độ 2!")
                inputRouter.setMode(ControlMode.MODE_1_UI, activeFocusedEngine())
                applyPointerCaptureAndUiForCurrentMode(showBanner = false)
                return
            }
        }

        inputRouter.setMode(targetMode, activeFocusedEngine())
        applyPointerCaptureAndUiForCurrentMode(showBanner = showBanner)
    }

    private fun applyPointerCaptureAndUiForCurrentMode(showBanner: Boolean) {
        previousMouseButtonState = 0
        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            binding.pointerCaptureHost.requestFocus()
            binding.pointerCaptureHost.requestPointerCapture()
            startCameraIdleTicker()
            if (showBanner) {
                val idx = workspaceManager.uiState.value.focusedTileIndex + 1
                showTransientBanner(getString(R.string.mode2_entered_hint, idx))
            }
        } else {
            cameraIdleJob?.cancel()
            cameraIdleJob = null
            if (binding.pointerCaptureHost.hasPointerCapture()) {
                binding.pointerCaptureHost.releasePointerCapture()
            }
            if (showBanner) {
                showTransientBanner(getString(R.string.mode1_entered_hint))
            }
        }
        updateModeToggleVisuals()
        renderAllTiles(workspaceManager.uiState.value)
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

    private fun observeStateFlows() {
        lifecycleScope.launch {
            shizukuBridge.state.collect { state ->
                updateShizukuPill(state)
            }
        }

        lifecycleScope.launch {
            workspaceManager.uiState.collect { uiState ->
                rebuildTileGridIfNeeded(uiState.layoutMode)
                syncEnginesWithWorkspace(uiState)
                updateLayoutButtons(uiState.layoutMode)
                updateModeToggleVisuals()
                renderAllTiles(uiState)
            }
        }
    }

    private fun syncEnginesWithWorkspace(uiState: WorkspaceUiState) {
        uiState.tiles.forEachIndexed { idx, tile ->
            val pkg = tile.packageName
            if (pkg != null) {
                if (loadedProfiles[idx]?.packageName != pkg) {
                    loadedProfiles[idx] = keymapRepository.loadOrCreateDefault(pkg, tile.appLabel ?: pkg)
                }
            } else {
                loadedProfiles[idx] = null
            }
            tileEngines[idx].configure(
                displayId = tile.displayId,
                width = tile.width.coerceAtLeast(1),
                height = tile.height.coerceAtLeast(1),
                profile = loadedProfiles[idx]
            )
        }
    }

    /**
     * Arranges 1 to 4 persistent [TileWindowView]s in desktop grid formations without destroying
     * hidden tiles' VirtualDisplays when toggling between 1-tile and 2x2 views.
     */
    private fun rebuildTileGridIfNeeded(mode: TileLayoutMode) {
        if (currentRenderedLayout == mode) return
        currentRenderedLayout = mode

        // Detach tile views cleanly from old parents
        tileViews.forEach { tv ->
            (tv.parent as? ViewGroup)?.removeView(tv)
        }
        binding.tileGridHost.removeAllViews()

        val gap = (4 * resources.displayMetrics.density).toInt()

        fun weightedParams(w: Int, h: Int, weight: Float, marginEnd: Int = 0, marginBottom: Int = 0) =
            LinearLayout.LayoutParams(w, h, weight).apply {
                this.marginEnd = marginEnd
                this.bottomMargin = marginBottom
            }

        val rootContainer: View = when (mode) {
            TileLayoutMode.SINGLE -> {
                tileViews[0].layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                tileViews[0]
            }

            TileLayoutMode.SPLIT_HORIZONTAL -> LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                addView(tileViews[0], weightedParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f, marginEnd = gap))
                addView(tileViews[1], weightedParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f))
            }

            TileLayoutMode.SPLIT_VERTICAL -> LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                addView(tileViews[0], weightedParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f, marginBottom = gap))
                addView(tileViews[1], weightedParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
            }

            TileLayoutMode.ONE_PLUS_TWO -> LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                addView(tileViews[0], weightedParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1.35f, marginEnd = gap))
                val rightCol = LinearLayout(this@MainActivity).apply {
                    orientation = LinearLayout.VERTICAL
                    addView(tileViews[1], weightedParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f, marginBottom = gap))
                    addView(tileViews[2], weightedParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
                }
                addView(rightCol, weightedParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f))
            }

            TileLayoutMode.GRID_2X2 -> LinearLayout(this).apply {
                orientation = LinearLayout.VERTICAL
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                val topRow = LinearLayout(this@MainActivity).apply {
                    orientation = LinearLayout.HORIZONTAL
                    addView(tileViews[0], weightedParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f, marginEnd = gap))
                    addView(tileViews[1], weightedParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f))
                }
                val bottomRow = LinearLayout(this@MainActivity).apply {
                    orientation = LinearLayout.HORIZONTAL
                    addView(tileViews[2], weightedParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f, marginEnd = gap))
                    addView(tileViews[3], weightedParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f))
                }
                addView(topRow, weightedParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f, marginBottom = gap))
                addView(bottomRow, weightedParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
            }
        }

        binding.tileGridHost.addView(rootContainer)
    }

    private fun renderAllTiles(uiState: WorkspaceUiState) {
        uiState.tiles.forEachIndexed { idx, tile ->
            val editingThis = editingTileIndex == idx
            val prof = if (editingThis) draftEditingProfile else loadedProfiles[idx]
            tileViews[idx].render(
                snapshot = tile,
                isFocused = uiState.focusedTileIndex == idx,
                controlMode = inputRouter.mode,
                profile = prof,
                showHudInMode2 = showHudInMode2,
                editingThisTile = editingThis
            )
        }
    }

    private fun updateLayoutButtons(active: TileLayoutMode) {
        val map = listOf(
            binding.btnLayout1 to TileLayoutMode.SINGLE,
            binding.btnLayout2H to TileLayoutMode.SPLIT_HORIZONTAL,
            binding.btnLayout2V to TileLayoutMode.SPLIT_VERTICAL,
            binding.btnLayout12 to TileLayoutMode.ONE_PLUS_TWO,
            binding.btnLayout2x2 to TileLayoutMode.GRID_2X2
        )
        for ((view, mode) in map) {
            val selected = mode == active
            view.setBackgroundResource(if (selected) R.drawable.bg_pill_ui else R.drawable.bg_pill_neutral)
            view.setTextColor(
                ContextCompat.getColor(
                    this,
                    if (selected) R.color.text_primary else R.color.text_secondary
                )
            )
        }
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
                binding.tvShizukuStatus.text = getString(R.string.shizuku_connected)
            }
            ShizukuState.Connecting -> {
                binding.btnShizukuStatus.setBackgroundResource(R.drawable.bg_pill_ui)
                binding.ivShizukuIcon.setColorFilter(ContextCompat.getColor(this, R.color.accent_ui))
                binding.tvShizukuStatus.text = getString(R.string.shizuku_connecting)
            }
            ShizukuState.PermissionRequired -> {
                binding.btnShizukuStatus.setBackgroundResource(R.drawable.bg_pill_warn)
                binding.ivShizukuIcon.setColorFilter(ContextCompat.getColor(this, R.color.status_warn))
                binding.tvShizukuStatus.text = getString(R.string.shizuku_need_perm)
            }
            ShizukuState.NotRunning -> {
                binding.btnShizukuStatus.setBackgroundResource(R.drawable.bg_pill_warn)
                binding.ivShizukuIcon.setColorFilter(ContextCompat.getColor(this, R.color.status_warn))
                binding.tvShizukuStatus.text = getString(R.string.shizuku_not_running)
            }
            ShizukuState.NotInstalled, is ShizukuState.Error -> {
                binding.btnShizukuStatus.setBackgroundResource(R.drawable.bg_pill_danger)
                binding.ivShizukuIcon.setColorFilter(ContextCompat.getColor(this, R.color.status_danger))
                binding.tvShizukuStatus.text = if (state is ShizukuState.NotInstalled) {
                    getString(R.string.shizuku_not_installed)
                } else {
                    "Shizuku lỗi"
                }
            }
        }
    }

    private fun toggleKeymapEditorOnFocusedTile() {
        val focused = workspaceManager.uiState.value.focusedTile
        if (editingTileIndex != null) {
            editingTileIndex = null
            draftEditingProfile = null
            renderAllTiles(workspaceManager.uiState.value)
            return
        }
        val pkg = focused.packageName
        if (pkg == null) {
            Toast.makeText(this, "Hãy mở 1 game vào Ô #${focused.tileIndex + 1} trước khi chỉnh phím.", Toast.LENGTH_SHORT).show()
            return
        }
        // Editing always runs in Mode 1 so mouse cursor can drag buttons cleanly
        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
        }
        editingTileIndex = focused.tileIndex
        draftEditingProfile = loadedProfiles[focused.tileIndex]
            ?: keymapRepository.loadOrCreateDefault(pkg, focused.appLabel ?: pkg)
        renderAllTiles(workspaceManager.uiState.value)
        showTransientBanner("Đang chỉnh phím cho ${focused.appLabel} — Kéo nút khớp HUD game, chạm đúp nút để đổi phím")
    }

    private fun openAppPickerForTile(tileIndex: Int) {
        if (inputRouter.mode == ControlMode.MODE_2_GAME) {
            switchControlMode(ControlMode.MODE_1_UI, showBanner = false)
        }
        lifecycleScope.launch {
            if (cachedInstalledApps.isEmpty()) {
                cachedInstalledApps = appRepository.loadLaunchableApps()
            }
            AppPickerDialog.show(this@MainActivity, tileIndex, cachedInstalledApps) { selectedApp ->
                workspaceManager.launchAppInTile(tileIndex, selectedApp, shizukuBridge.service)
            }
        }
    }

    private fun activeFocusedEngine(): KeymapEngine? {
        val idx = workspaceManager.uiState.value.focusedTileIndex
        return tileEngines.getOrNull(idx)
    }

    private fun showTransientBanner(message: String) {
        bannerHideJob?.cancel()
        binding.tvModeBanner.text = message
        binding.tvModeBanner.visibility = View.VISIBLE
        bannerHideJob = lifecycleScope.launch {
            delay(3200L)
            binding.tvModeBanner.visibility = View.GONE
        }
    }

    // --- TileWindowView.Listener implementation ---

    override fun onTileSurfaceAvailable(tileIndex: Int, surface: Surface, width: Int, height: Int) {
        workspaceManager.onTileSurfaceReady(tileIndex, surface, width, height, shizukuBridge.service)
    }

    override fun onTileSurfaceDestroyed(tileIndex: Int) {
        tileEngines[tileIndex].releaseAll()
        workspaceManager.onTileSurfaceDestroyed(tileIndex, shizukuBridge.service)
    }

    override fun onTileFocused(tileIndex: Int) {
        val prevIdx = workspaceManager.uiState.value.focusedTileIndex
        if (prevIdx != tileIndex) {
            tileEngines[prevIdx].releaseVirtualInputsOnly()
            workspaceManager.focusTile(tileIndex)
        }
    }

    override fun onPickAppRequested(tileIndex: Int) {
        openAppPickerForTile(tileIndex)
    }

    override fun onCloseTileRequested(tileIndex: Int) {
        if (editingTileIndex == tileIndex) {
            editingTileIndex = null
            draftEditingProfile = null
        }
        tileEngines[tileIndex].releaseAll()
        workspaceManager.closeTile(tileIndex, shizukuBridge.service)
    }

    override fun onBackKeyRequested(tileIndex: Int) {
        workspaceManager.sendBackToTile(tileIndex, shizukuBridge.service)
    }

    override fun onFreeformFallbackRequested(tileIndex: Int) {
        workspaceManager.launchTileInFreeform(tileIndex, shizukuBridge.service)
    }

    override fun onOpenShizukuGuideRequested() {
        ShizukuGuideDialog.show(this, shizukuBridge)
    }

    override fun onPhysicalTouch(tileIndex: Int, action: Int, pointerId: Int, displayX: Float, displayY: Float) {
        val engine = tileEngines[tileIndex]
        when (action) {
            MotionEvent.ACTION_DOWN -> engine.onPhysicalTouchDown(pointerId, displayX, displayY)
            MotionEvent.ACTION_MOVE -> engine.onPhysicalTouchMove(pointerId, displayX, displayY)
            MotionEvent.ACTION_UP -> engine.onPhysicalTouchUp(pointerId)
        }
    }

    override fun onPhysicalTouchAllReleased(tileIndex: Int) {
        tileEngines[tileIndex].releasePhysicalTouches()
    }

    override fun onMode1MouseBlockedOnTile(tileIndex: Int) {
        showTransientBanner(getString(R.string.mode1_mouse_blocked_hint))
    }

    override fun onEditorAddButtonRequested(tileIndex: Int) {
        val draft = draftEditingProfile ?: return
        KeymapProfileDialog.showBindKeyDialog(this, existingButton = null) { newButton ->
            draftEditingProfile = draft.copy(buttons = draft.buttons + newButton)
            renderAllTiles(workspaceManager.uiState.value)
        }
    }

    override fun onEditorSettingsRequested(tileIndex: Int) {
        val draft = draftEditingProfile ?: return
        KeymapProfileDialog.showSettings(this, draft, keymapRepository) { updated ->
            draftEditingProfile = updated
            renderAllTiles(workspaceManager.uiState.value)
        }
    }

    override fun onEditorDeleteButtonRequested(tileIndex: Int, buttonId: String) {
        val draft = draftEditingProfile ?: return
        draftEditingProfile = draft.copy(buttons = draft.buttons.filterNot { it.id == buttonId })
        renderAllTiles(workspaceManager.uiState.value)
    }

    override fun onEditorButtonRebindRequested(tileIndex: Int, button: KeyButtonConfig) {
        val draft = draftEditingProfile ?: return
        KeymapProfileDialog.showBindKeyDialog(this, existingButton = button) { updatedBtn ->
            draftEditingProfile = draft.copy(
                buttons = draft.buttons.map { if (it.id == updatedBtn.id) updatedBtn else it }
            )
            renderAllTiles(workspaceManager.uiState.value)
        }
    }

    override fun onEditorProfileDraftChanged(tileIndex: Int, profile: KeymapProfile) {
        draftEditingProfile = profile
    }

    override fun onEditorSaveRequested(tileIndex: Int) {
        val draft = draftEditingProfile ?: return
        val saved = keymapRepository.saveProfile(draft)
        loadedProfiles[tileIndex] = draft
        tileEngines[tileIndex].updateProfile(draft)
        editingTileIndex = null
        draftEditingProfile = null
        renderAllTiles(workspaceManager.uiState.value)
        showTransientBanner(if (saved) "Đã lưu hồ sơ phím JSON cho ${draft.displayName}" else "Lưu hồ sơ phím thất bại")
    }

    override fun onEditorCancelRequested(tileIndex: Int) {
        editingTileIndex = null
        draftEditingProfile = null
        renderAllTiles(workspaceManager.uiState.value)
    }
}

