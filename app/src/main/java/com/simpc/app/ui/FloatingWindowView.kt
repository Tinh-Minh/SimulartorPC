package com.simpc.app.ui

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Point
import android.graphics.SurfaceTexture
import android.hardware.display.DisplayManager
import android.util.AttributeSet
import android.view.InputDevice
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.PointerIcon
import android.view.Surface
import android.view.TextureView
import android.view.View
import android.widget.FrameLayout
import androidx.core.content.ContextCompat
import com.simpc.app.R
import com.simpc.app.databinding.ViewFloatingWindowBinding
import com.simpc.app.desktop.DesktopWindowState
import com.simpc.app.desktop.ResizeHandle
import com.simpc.app.desktop.WindowBoundsEngine
import com.simpc.app.desktop.WindowRect
import com.simpc.app.desktop.WindowScaleMode
import com.simpc.app.display.DisplayBackend
import com.simpc.app.input.ControlMode
import com.simpc.app.input.DisplayCoordinateMapper
import com.simpc.app.input.DisplayPoint
import com.simpc.app.keymap.KeyButtonConfig
import com.simpc.app.keymap.KeymapProfile

/**
 * True PC-style freeform floating window powered by [TextureView] so multiple windows can
 * overlap cleanly in Z-order, be dragged by their titlebar, and be freely resized from ANY
 * of the 8 edges and corners (with live Windows-style hover cursor icons ↔ / ↕ / ↖↘ / ↗↙!).
 */
@SuppressLint("ClickableViewAccessibility")
class FloatingWindowView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : FrameLayout(context, attrs) {

    interface Listener {
        fun getDesktopSize(): Pair<Int, Int>
        fun onWindowFocused(windowId: Int)
        fun onWindowBoundsDragging(windowId: Int, newBounds: WindowRect)
        fun onWindowSurfaceCommitted(windowId: Int, surface: Surface, contentWidth: Int, contentHeight: Int)
        fun onWindowSurfaceDestroyed(windowId: Int)
        fun onWindowMinimizeRequested(windowId: Int)
        fun onWindowMaximizeToggleRequested(windowId: Int)
        fun onWindowCloseRequested(windowId: Int)
        fun onWindowBackRequested(windowId: Int)
        fun onWindowFreeformRequested(windowId: Int)
        fun onWindowScaleModeCycleRequested(windowId: Int)
        fun onOpenShizukuGuideRequested()
        fun onPhysicalTouch(windowId: Int, action: Int, pointerId: Int, displayX: Float, displayY: Float)
        fun onPhysicalTouchAllReleased(windowId: Int)
        fun onDeXMouseScroll(windowId: Int, displayX: Float, displayY: Float, vScroll: Float)
        fun onEditorAddButtonRequested(windowId: Int)
        fun onEditorSettingsRequested(windowId: Int)
        fun onEditorDeleteButtonRequested(windowId: Int, buttonId: String)
        fun onEditorButtonRebindRequested(windowId: Int, button: KeyButtonConfig)
        fun onEditorProfileDraftChanged(windowId: Int, profile: KeymapProfile)
        fun onEditorSaveRequested(windowId: Int)
        fun onEditorCancelRequested(windowId: Int)
    }

    private val binding = ViewFloatingWindowBinding.inflate(LayoutInflater.from(context), this, true)
    private val displayManager = context.getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager

    private val density = resources.displayMetrics.density
    private val edgeHitPx = 11f * density
    private val cornerHitPx = 22f * density
    private val minWindowWidthPx = (240f * density).toInt()
    private val minWindowHeightPx = (170f * density).toInt()

    var windowId: Int = -1
    var listener: Listener? = null

    private var currentState: DesktopWindowState? = null
    private var currentControlMode: ControlMode = ControlMode.MODE_1_UI
    private var isEditingKeymap: Boolean = false

    private var activeSurfaceTexture: SurfaceTexture? = null
    private var activeSurface: Surface? = null

    // Resize drag tracking (all 8 edges & corners)
    private var activeResizeHandle: ResizeHandle = ResizeHandle.NONE
    private var resizeStartRawX = 0f
    private var resizeStartRawY = 0f
    private var resizeStartRect = WindowRect(0, 0, 0, 0)

    // Titlebar move tracking + double-click maximize
    private var isMovingTitlebar = false
    private var moveStartRawX = 0f
    private var moveStartRawY = 0f
    private var moveStartRect = WindowRect(0, 0, 0, 0)
    private var lastTitlebarTapMs = 0L

    // Live gesture display geometry (sampled at ACTION_DOWN)
    private var gestureDisplayWidth = 1
    private var gestureDisplayHeight = 1
    private var gestureDisplayRotation = Surface.ROTATION_0

    init {
        setupTextureSurface()
        setupTitlebarInteractions()
        setupOverlayCallbacks()
        setupContentTouchPassthrough()
    }

    /**
     * Changes the physical mouse cursor icon dynamically to ↔, ↕, ↖↘, ↗↙ whenever the user
     * hovers near any of the 8 window edges or corners — just like Windows / Sentio Desktop!
     */
    override fun onResolvePointerIcon(event: MotionEvent, pointerIndex: Int): PointerIcon? {
        val state = currentState
        if (state != null && !state.isMaximized && currentControlMode == ControlMode.MODE_1_UI) {
            val handle = if (activeResizeHandle != ResizeHandle.NONE) {
                activeResizeHandle
            } else {
                WindowBoundsEngine.hitTestHandle(
                    localX = event.getX(pointerIndex),
                    localY = event.getY(pointerIndex),
                    width = width.toFloat(),
                    height = height.toFloat(),
                    edgePx = edgeHitPx,
                    cornerPx = cornerHitPx
                )
            }
            val iconType = when (handle) {
                ResizeHandle.LEFT, ResizeHandle.RIGHT -> PointerIcon.TYPE_HORIZONTAL_DOUBLE_ARROW
                ResizeHandle.TOP, ResizeHandle.BOTTOM -> PointerIcon.TYPE_VERTICAL_DOUBLE_ARROW
                ResizeHandle.TOP_LEFT, ResizeHandle.BOTTOM_RIGHT -> PointerIcon.TYPE_TOP_LEFT_DIAGONAL_DOUBLE_ARROW
                ResizeHandle.TOP_RIGHT, ResizeHandle.BOTTOM_LEFT -> PointerIcon.TYPE_TOP_RIGHT_DIAGONAL_DOUBLE_ARROW
                ResizeHandle.NONE -> null
            }
            if (iconType != null) {
                return PointerIcon.getSystemIcon(context, iconType)
            }
        }
        return super.onResolvePointerIcon(event, pointerIndex)
    }

    /**
     * Intercepts edge/corner drags (both mouse and finger) BEFORE child TextureView receives them,
     * so putting the pointer on ANY edge or corner smoothly resizes the window freely!
     */
    override fun onInterceptTouchEvent(ev: MotionEvent): Boolean {
        val state = currentState ?: return super.onInterceptTouchEvent(ev)
        if (ev.actionMasked == MotionEvent.ACTION_DOWN) {
            listener?.onWindowFocused(windowId)

            if (!state.isMaximized && !isEditingKeymap) {
                val handle = WindowBoundsEngine.hitTestHandle(
                    localX = ev.x,
                    localY = ev.y,
                    width = width.toFloat(),
                    height = height.toFloat(),
                    edgePx = edgeHitPx,
                    cornerPx = cornerHitPx
                )
                if (handle != ResizeHandle.NONE) {
                    activeResizeHandle = handle
                    resizeStartRawX = ev.rawX
                    resizeStartRawY = ev.rawY
                    resizeStartRect = state.bounds
                    binding.tvResizeBadge.visibility = View.VISIBLE
                    binding.tvResizeBadge.text = "${state.bounds.width}×${state.bounds.height}"
                    return true
                }
            }
        }
        return super.onInterceptTouchEvent(ev)
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        if (activeResizeHandle == ResizeHandle.NONE) {
            return super.onTouchEvent(event)
        }
        val (desktopW, desktopH) = listener?.getDesktopSize() ?: return true

        when (event.actionMasked) {
            MotionEvent.ACTION_MOVE -> {
                val dx = (event.rawX - resizeStartRawX).toInt()
                val dy = (event.rawY - resizeStartRawY).toInt()
                val next = WindowBoundsEngine.applyResize(
                    start = resizeStartRect,
                    handle = activeResizeHandle,
                    dx = dx,
                    dy = dy,
                    minWidth = minWindowWidthPx,
                    minHeight = minWindowHeightPx,
                    desktopWidth = desktopW,
                    desktopHeight = desktopH
                )
                binding.tvResizeBadge.text = "${next.width}×${next.height}"
                listener?.onWindowBoundsDragging(windowId, next)
            }

            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                activeResizeHandle = ResizeHandle.NONE
                binding.tvResizeBadge.visibility = View.GONE
                // Wait one layout pass so TextureView finishes resizing, then commit crisp 1:1 VirtualDisplay!
                binding.windowTextureView.post {
                    commitCurrentTextureToVirtualDisplay()
                }
            }
        }
        return true
    }

    private fun resolveTargetBufferSize(contentWidth: Int, contentHeight: Int): Pair<Int, Int> {
        val mode = currentState?.scaleMode ?: WindowScaleMode.FIT_16_9
        return mode.resolveDisplaySize(contentWidth, contentHeight)
    }

    private fun setupTextureSurface() {
        binding.windowTextureView.surfaceTextureListener = object : TextureView.SurfaceTextureListener {
            override fun onSurfaceTextureAvailable(surfaceTexture: SurfaceTexture, width: Int, height: Int) {
                activeSurfaceTexture = surfaceTexture
                val (bufW, bufH) = resolveTargetBufferSize(width, height)
                surfaceTexture.setDefaultBufferSize(bufW, bufH)
                activeSurface?.release()
                val surface = Surface(surfaceTexture)
                activeSurface = surface
                listener?.onWindowSurfaceCommitted(windowId, surface, width, height)
            }

            override fun onSurfaceTextureSizeChanged(surfaceTexture: SurfaceTexture, width: Int, height: Int) {
                activeSurfaceTexture = surfaceTexture
                val mode = currentState?.scaleMode ?: WindowScaleMode.FIT_16_9
                val (bufW, bufH) = mode.resolveDisplaySize(width, height)
                // Always keep BufferQueue locked to the full VirtualDisplay resolution (e.g. 1536x864)
                // so hardware GPU scaling renders the ENTIRE game cleanly at every shrunk window size!
                surfaceTexture.setDefaultBufferSize(bufW, bufH)
                // In fixed-aspect modes (16:9 / 20:9 / 9:16), VirtualDisplay resolution does NOT change
                // when resizing the window -> zero display teardown, zero game reload!
                // In REFLOW mode, commit immediately for non-drag resizes (Maximize, Restore, Snap Grid).
                if (!mode.isFixedViewport && activeResizeHandle == ResizeHandle.NONE) {
                    commitCurrentTextureToVirtualDisplay()
                }
            }

            override fun onSurfaceTextureDestroyed(surfaceTexture: SurfaceTexture): Boolean {
                listener?.onWindowSurfaceDestroyed(windowId)
                activeSurface?.release()
                activeSurface = null
                activeSurfaceTexture = null
                return true
            }

            override fun onSurfaceTextureUpdated(surfaceTexture: SurfaceTexture) = Unit
        }
    }

    fun commitCurrentTextureToVirtualDisplay() {
        val st = activeSurfaceTexture ?: return
        val mode = currentState?.scaleMode ?: WindowScaleMode.FIT_16_9
        val contentW = if (mode.isFixedViewport) {
            binding.windowTextureView.width.coerceAtLeast(64)
        } else {
            binding.windowContentHost.width.takeIf { it >= 64 } ?: binding.windowTextureView.width
        }
        val contentH = if (mode.isFixedViewport) {
            binding.windowTextureView.height.coerceAtLeast(64)
        } else {
            binding.windowContentHost.height.takeIf { it >= 64 } ?: binding.windowTextureView.height
        }
        if (contentW < 64 || contentH < 64) return

        val (bufW, bufH) = mode.resolveDisplaySize(contentW, contentH)
        st.setDefaultBufferSize(bufW, bufH)
        val surface = activeSurface?.takeIf { it.isValid } ?: Surface(st).also { activeSurface = it }
        listener?.onWindowSurfaceCommitted(windowId, surface, contentW, contentH)
    }

    private fun setupTitlebarInteractions() {
        binding.btnWinScaleMode.setOnClickListener { listener?.onWindowScaleModeCycleRequested(windowId) }
        binding.btnWinBack.setOnClickListener { listener?.onWindowBackRequested(windowId) }
        binding.btnWinFreeform.setOnClickListener { listener?.onWindowFreeformRequested(windowId) }
        binding.btnWinMinimize.setOnClickListener { listener?.onWindowMinimizeRequested(windowId) }
        binding.btnWinMaximize.setOnClickListener { listener?.onWindowMaximizeToggleRequested(windowId) }
        binding.btnWinClose.setOnClickListener { listener?.onWindowCloseRequested(windowId) }
        binding.btnErrorFreeform.setOnClickListener { listener?.onWindowFreeformRequested(windowId) }
        binding.btnErrorShizuku.setOnClickListener { listener?.onOpenShizukuGuideRequested() }

        // Drag titlebar to move freely; double-click/tap titlebar to Maximize/Restore
        binding.windowTitlebar.setOnTouchListener { _, event ->
            val state = currentState ?: return@setOnTouchListener false
            val (desktopW, desktopH) = listener?.getDesktopSize() ?: return@setOnTouchListener false

            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN -> {
                    listener?.onWindowFocused(windowId)
                    val now = System.currentTimeMillis()
                    if (now - lastTitlebarTapMs < 320L) {
                        lastTitlebarTapMs = 0L
                        isMovingTitlebar = false
                        listener?.onWindowMaximizeToggleRequested(windowId)
                        return@setOnTouchListener true
                    }
                    lastTitlebarTapMs = now
                    isMovingTitlebar = true
                    moveStartRawX = event.rawX
                    moveStartRawY = event.rawY
                    moveStartRect = if (state.isMaximized) {
                        // Un-maximize smoothly centered around drag start
                        val r = state.restoreBounds
                        val cx = (event.rawX - r.width / 2f).toInt().coerceIn(0, (desktopW - r.width).coerceAtLeast(0))
                        r.copy(x = cx, y = 0)
                    } else {
                        state.bounds
                    }
                    true
                }

                MotionEvent.ACTION_MOVE -> {
                    if (!isMovingTitlebar) return@setOnTouchListener false
                    val dx = (event.rawX - moveStartRawX).toInt()
                    val dy = (event.rawY - moveStartRawY).toInt()
                    if (kotlin.math.abs(dx) > 4 || kotlin.math.abs(dy) > 4) {
                        val moved = WindowBoundsEngine.applyMove(
                            start = moveStartRect,
                            dx = dx,
                            dy = dy,
                            desktopWidth = desktopW,
                            desktopHeight = desktopH
                        )
                        listener?.onWindowBoundsDragging(windowId, moved)
                    }
                    true
                }

                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    val wasMax = currentState?.isMaximized == true
                    isMovingTitlebar = false
                    if (wasMax) {
                        binding.windowTextureView.post { commitCurrentTextureToVirtualDisplay() }
                    }
                    true
                }

                else -> false
            }
        }
    }

    private fun setupOverlayCallbacks() {
        binding.windowKeymapOverlay.onProfileChanged = { updated ->
            listener?.onEditorProfileDraftChanged(windowId, updated)
        }
        binding.windowKeymapOverlay.onButtonSelected = { btn ->
            binding.btnEditorDeleteNode.visibility = if (btn != null && isEditingKeymap) View.VISIBLE else View.GONE
        }
        binding.windowKeymapOverlay.onButtonDoubleTapped = { btn ->
            listener?.onEditorButtonRebindRequested(windowId, btn)
        }
        binding.btnEditorAddNode.setOnClickListener { listener?.onEditorAddButtonRequested(windowId) }
        binding.btnEditorSettings.setOnClickListener { listener?.onEditorSettingsRequested(windowId) }
        binding.btnEditorDeleteNode.setOnClickListener {
            val id = binding.windowKeymapOverlay.selectedButtonId ?: return@setOnClickListener
            listener?.onEditorDeleteButtonRequested(windowId, id)
        }
        binding.btnEditorSave.setOnClickListener { listener?.onEditorSaveRequested(windowId) }
        binding.btnEditorCancel.setOnClickListener { listener?.onEditorCancelRequested(windowId) }
    }

    private fun setupContentTouchPassthrough() {
        // Mouse wheel scrolling inside any app window in Mode 1 (Samsung DeX smooth wheel scroll!)
        binding.windowTextureView.setOnGenericMotionListener { view, event ->
            if (isEditingKeymap) return@setOnGenericMotionListener false
            if (currentControlMode != ControlMode.MODE_1_UI) return@setOnGenericMotionListener false

            val snapshot = currentState?.tileSnapshot ?: return@setOnGenericMotionListener false
            if (!snapshot.hasDisplay) return@setOnGenericMotionListener false

            if (event.actionMasked == MotionEvent.ACTION_SCROLL) {
                refreshGestureDisplayGeometry()
                val pt = DisplayCoordinateMapper.mapViewToDisplay(
                    viewX = event.x,
                    viewY = event.y,
                    viewWidth = view.width.coerceAtLeast(1).toFloat(),
                    viewHeight = view.height.coerceAtLeast(1).toFloat(),
                    displayWidth = gestureDisplayWidth,
                    displayHeight = gestureDisplayHeight,
                    displayRotation = gestureDisplayRotation
                )
                val vScroll = event.getAxisValue(MotionEvent.AXIS_VSCROLL)
                if (vScroll != 0f) {
                    listener?.onDeXMouseScroll(windowId, pt.x, pt.y, vScroll)
                    return@setOnGenericMotionListener true
                }
            }
            false
        }

        binding.windowTextureView.setOnTouchListener { view, event ->
            if (isEditingKeymap) return@setOnTouchListener false

            val isMouseEvent = event.isFromSource(InputDevice.SOURCE_MOUSE) ||
                event.isFromSource(InputDevice.SOURCE_MOUSE_RELATIVE) ||
                (event.pointerCount > 0 && event.getToolType(0) == MotionEvent.TOOL_TYPE_MOUSE)

            // Samsung DeX Mode 1: Right-click inside an app acts as Back!
            if (isMouseEvent && currentControlMode == ControlMode.MODE_1_UI &&
                event.actionMasked == MotionEvent.ACTION_DOWN &&
                (event.buttonState and MotionEvent.BUTTON_SECONDARY) != 0
            ) {
                listener?.onWindowFocused(windowId)
                listener?.onWindowBackRequested(windowId)
                return@setOnTouchListener true
            }

            // In Mode 2, mouse clicks are handled by the full-screen Game Pointer Capture overlay,
            // while physical touchscreen fingers ALWAYS pass straight through!
            if (isMouseEvent && currentControlMode == ControlMode.MODE_2_GAME) {
                return@setOnTouchListener false
            }

            // Both physical touchscreen fingers (Mode 1 & Mode 2) AND DeX mouse left-click/drag (Mode 1)
            // map 1:1 to exact VirtualDisplay coordinates!
            if (event.actionMasked == MotionEvent.ACTION_DOWN) {
                listener?.onWindowFocused(windowId)
                refreshGestureDisplayGeometry()
            }

            val snapshot = currentState?.tileSnapshot ?: return@setOnTouchListener true
            if (!snapshot.hasDisplay) return@setOnTouchListener true

            val vw = view.width.coerceAtLeast(1).toFloat()
            val vh = view.height.coerceAtLeast(1).toFloat()

            fun mapPoint(pointerIndex: Int): DisplayPoint {
                return DisplayCoordinateMapper.mapViewToDisplay(
                    viewX = event.getX(pointerIndex),
                    viewY = event.getY(pointerIndex),
                    viewWidth = vw,
                    viewHeight = vh,
                    displayWidth = gestureDisplayWidth,
                    displayHeight = gestureDisplayHeight,
                    displayRotation = gestureDisplayRotation
                )
            }

            when (event.actionMasked) {
                MotionEvent.ACTION_DOWN, MotionEvent.ACTION_POINTER_DOWN -> {
                    val idx = event.actionIndex
                    val pid = event.getPointerId(idx)
                    val pt = mapPoint(idx)
                    listener?.onPhysicalTouch(windowId, MotionEvent.ACTION_DOWN, pid, pt.x, pt.y)
                }

                MotionEvent.ACTION_MOVE -> {
                    for (i in 0 until event.pointerCount) {
                        val pid = event.getPointerId(i)
                        val pt = mapPoint(i)
                        listener?.onPhysicalTouch(windowId, MotionEvent.ACTION_MOVE, pid, pt.x, pt.y)
                    }
                }

                MotionEvent.ACTION_POINTER_UP -> {
                    val idx = event.actionIndex
                    val pid = event.getPointerId(idx)
                    val pt = mapPoint(idx)
                    listener?.onPhysicalTouch(windowId, MotionEvent.ACTION_MOVE, pid, pt.x, pt.y)
                    listener?.onPhysicalTouch(windowId, MotionEvent.ACTION_UP, pid, pt.x, pt.y)
                }

                MotionEvent.ACTION_UP -> {
                    val idx = event.actionIndex
                    val pid = event.getPointerId(idx)
                    val pt = mapPoint(idx)
                    listener?.onPhysicalTouch(windowId, MotionEvent.ACTION_MOVE, pid, pt.x, pt.y)
                    listener?.onPhysicalTouchAllReleased(windowId)
                }

                MotionEvent.ACTION_CANCEL -> {
                    listener?.onPhysicalTouchAllReleased(windowId)
                }
            }
            true
        }
    }

    @Suppress("DEPRECATION")
    private fun refreshGestureDisplayGeometry() {
        val snap = currentState?.tileSnapshot ?: return
        val fallbackW = snap.width.coerceAtLeast(1)
        val fallbackH = snap.height.coerceAtLeast(1)
        val liveDisplay = if (snap.displayId > 0) displayManager?.getDisplay(snap.displayId) else null
        if (liveDisplay != null) {
            val pt = Point()
            runCatching { liveDisplay.getRealSize(pt) }
            gestureDisplayWidth = if (pt.x > 0) pt.x else fallbackW
            gestureDisplayHeight = if (pt.y > 0) pt.y else fallbackH
            gestureDisplayRotation = liveDisplay.rotation
        } else {
            gestureDisplayWidth = fallbackW
            gestureDisplayHeight = fallbackH
            gestureDisplayRotation = Surface.ROTATION_0
        }
    }

    fun render(
        state: DesktopWindowState,
        isFocused: Boolean,
        controlMode: ControlMode,
        profile: KeymapProfile?,
        showHudInMode2: Boolean,
        editingThisWindow: Boolean
    ) {
        currentState = state
        currentControlMode = controlMode
        isEditingKeymap = editingThisWindow

        // Keep TextureView surface alive when minimized by using INVISIBLE + off-touchable!
        visibility = if (state.isMinimized) View.INVISIBLE else View.VISIBLE
        isEnabled = !state.isMinimized

        // Apply exact position & size on the desktop canvas
        val lp = (layoutParams as? FrameLayout.LayoutParams)
            ?: FrameLayout.LayoutParams(state.bounds.width, state.bounds.height)
        if (lp.width != state.bounds.width || lp.height != state.bounds.height ||
            lp.leftMargin != state.bounds.x || lp.topMargin != state.bounds.y
        ) {
            lp.width = state.bounds.width
            lp.height = state.bounds.height
            lp.leftMargin = state.bounds.x
            lp.topMargin = state.bounds.y
            layoutParams = lp
        }

        // Frame border & elevation (topmost window pops forward crisply)
        elevation = if (isFocused) 14f * density else 4f * density
        val frameBg = when {
            isFocused && controlMode == ControlMode.MODE_2_GAME -> R.drawable.bg_tile_frame_focused_game
            isFocused -> R.drawable.bg_tile_frame_focused_ui
            else -> R.drawable.bg_tile_frame_default
        }
        binding.floatingWindowRoot.setBackgroundResource(frameBg)
        val pad = if (state.isMaximized) 0 else (4 * density).toInt()
        binding.floatingWindowRoot.setPadding(pad, pad, pad, pad)

        binding.ivWindowIcon.setImageDrawable(state.app.icon)
        binding.tvWindowTitle.text = state.app.label
        binding.btnWinMaximize.setImageResource(
            if (state.isMaximized) R.drawable.ic_restore else R.drawable.ic_maximize
        )
        binding.ivResizeGrip.visibility = if (state.isMaximized) View.GONE else View.VISIBLE

        // Apply exact intact-aspect viewport ratio (0f = DeX Reflow)
        binding.windowViewportFrame.aspectRatio = state.scaleMode.aspectRatio
        binding.btnWinScaleMode.text = state.scaleMode.shortLabel
        binding.btnWinScaleMode.setBackgroundResource(
            if (state.scaleMode.isFixedViewport) R.drawable.bg_pill_ui else R.drawable.bg_pill_neutral
        )
        binding.btnWinScaleMode.setTextColor(
            ContextCompat.getColor(
                context,
                if (state.scaleMode.isFixedViewport) R.color.text_primary else R.color.text_secondary
            )
        )

        val snap = state.tileSnapshot
        binding.tvWindowMeta.visibility = if (state.bounds.width >= (350 * density)) View.VISIBLE else View.GONE
        binding.tvWindowMeta.text = when {
            snap.backend == DisplayBackend.FREEFORM_FALLBACK -> "FREEFORM"
            snap.hasDisplay -> "D#${snap.displayId} ${state.bounds.width}×${state.bounds.height}"
            else -> "${state.bounds.width}×${state.bounds.height}"
        }

        val hasError = !snap.errorMessage.isNullOrBlank()
        binding.errorStateOverlay.visibility = if (hasError) View.VISIBLE else View.GONE
        if (hasError) {
            binding.tvErrorMessage.text = snap.errorMessage
        }

        binding.windowKeymapOverlay.profile = profile
        binding.windowKeymapOverlay.displayMode = when {
            editingThisWindow -> KeymapOverlayView.DisplayMode.EDITOR
            isFocused && controlMode == ControlMode.MODE_2_GAME && showHudInMode2 ->
                KeymapOverlayView.DisplayMode.HUD_HINT
            else -> KeymapOverlayView.DisplayMode.HIDDEN
        }
        binding.editorToolbar.visibility = if (editingThisWindow) View.VISIBLE else View.GONE
        if (!editingThisWindow) {
            binding.btnEditorDeleteNode.visibility = View.GONE
        }
    }
}

