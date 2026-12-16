package com.simpc.app.ui

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Point
import android.hardware.display.DisplayManager
import android.util.AttributeSet
import android.view.InputDevice
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.Surface
import android.view.SurfaceHolder
import android.view.View
import android.widget.FrameLayout
import androidx.core.content.ContextCompat
import com.simpc.app.R
import com.simpc.app.databinding.ViewTileWindowBinding
import com.simpc.app.display.DisplayBackend
import com.simpc.app.display.TileSnapshot
import com.simpc.app.input.ControlMode
import com.simpc.app.input.DisplayCoordinateMapper
import com.simpc.app.input.DisplayPoint
import com.simpc.app.keymap.KeyButtonConfig
import com.simpc.app.keymap.KeymapProfile

/**
 * Desktop-style window container representing 1 of the 4 concurrent tiles.
 * Hosts:
 * - Window titlebar (focus badge, app title, display metadata, back/freeform/app-picker/close controls)
 * - Live SurfaceView rendering the tile's VirtualDisplay
 * - KeymapOverlayView for Mode 2 HUD & interactive drag-and-drop keymap editing
 * - Physical touchscreen passthrough (always active in BOTH Mode 1 and Mode 2!)
 * - Strict Mode 1 mouse guard (never forwards mouse clicks to games in Mode 1!)
 */
@SuppressLint("ClickableViewAccessibility")
class TileWindowView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : FrameLayout(context, attrs) {

    interface Listener {
        fun onTileSurfaceAvailable(tileIndex: Int, surface: Surface, width: Int, height: Int)
        fun onTileSurfaceDestroyed(tileIndex: Int)
        fun onTileFocused(tileIndex: Int)
        fun onPickAppRequested(tileIndex: Int)
        fun onCloseTileRequested(tileIndex: Int)
        fun onBackKeyRequested(tileIndex: Int)
        fun onFreeformFallbackRequested(tileIndex: Int)
        fun onOpenShizukuGuideRequested()
        fun onPhysicalTouch(tileIndex: Int, action: Int, pointerId: Int, displayX: Float, displayY: Float)
        fun onPhysicalTouchAllReleased(tileIndex: Int)
        fun onMode1MouseBlockedOnTile(tileIndex: Int)
        fun onEditorAddButtonRequested(tileIndex: Int)
        fun onEditorSettingsRequested(tileIndex: Int)
        fun onEditorDeleteButtonRequested(tileIndex: Int, buttonId: String)
        fun onEditorButtonRebindRequested(tileIndex: Int, button: KeyButtonConfig)
        fun onEditorProfileDraftChanged(tileIndex: Int, profile: KeymapProfile)
        fun onEditorSaveRequested(tileIndex: Int)
        fun onEditorCancelRequested(tileIndex: Int)
    }

    private val binding = ViewTileWindowBinding.inflate(LayoutInflater.from(context), this, true)

    var tileIndex: Int = 0
        set(value) {
            field = value
            binding.tvTileNumber.text = "#${value + 1}"
        }

    var listener: Listener? = null

    private var currentSnapshot: TileSnapshot = TileSnapshot(tileIndex = 0)
    private var currentControlMode: ControlMode = ControlMode.MODE_1_UI
    private var isEditingKeymap: Boolean = false
    private val displayManager: DisplayManager? =
        context.getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager

    // Cached live display geometry sampled at ACTION_DOWN for zero-lag consistent gesture mapping
    private var gestureDisplayWidth: Int = 1
    private var gestureDisplayHeight: Int = 1
    private var gestureDisplayRotation: Int = Surface.ROTATION_0

    init {
        setupSurfaceCallbacks()
        setupTitlebarClicks()
        setupOverlayCallbacks()
        setupSurfaceTouchPassthrough()
    }

    private fun setupSurfaceCallbacks() {
        binding.tileSurfaceView.holder.addCallback(object : SurfaceHolder.Callback {
            override fun surfaceCreated(holder: SurfaceHolder) {
                val w = binding.tileSurfaceView.width
                val h = binding.tileSurfaceView.height
                if (w > 0 && h > 0) {
                    listener?.onTileSurfaceAvailable(tileIndex, holder.surface, w, h)
                }
            }

            override fun surfaceChanged(holder: SurfaceHolder, format: Int, width: Int, height: Int) {
                if (width > 0 && height > 0) {
                    listener?.onTileSurfaceAvailable(tileIndex, holder.surface, width, height)
                }
            }

            override fun surfaceDestroyed(holder: SurfaceHolder) {
                listener?.onTileSurfaceDestroyed(tileIndex)
            }
        })
    }

    private fun setupTitlebarClicks() {
        binding.tileTitlebar.setOnClickListener {
            listener?.onTileFocused(tileIndex)
        }
        binding.btnTilePickApp.setOnClickListener {
            listener?.onTileFocused(tileIndex)
            listener?.onPickAppRequested(tileIndex)
        }
        binding.btnEmptyPickApp.setOnClickListener {
            listener?.onTileFocused(tileIndex)
            listener?.onPickAppRequested(tileIndex)
        }
        binding.btnTileClose.setOnClickListener {
            listener?.onCloseTileRequested(tileIndex)
        }
        binding.btnTileBack.setOnClickListener {
            listener?.onBackKeyRequested(tileIndex)
        }
        binding.btnTileFreeform.setOnClickListener {
            listener?.onFreeformFallbackRequested(tileIndex)
        }
        binding.btnErrorFreeform.setOnClickListener {
            listener?.onFreeformFallbackRequested(tileIndex)
        }
        binding.btnErrorRetry.setOnClickListener {
            listener?.onOpenShizukuGuideRequested()
        }
    }

    private fun setupOverlayCallbacks() {
        binding.tileKeymapOverlay.onProfileChanged = { updated ->
            listener?.onEditorProfileDraftChanged(tileIndex, updated)
        }
        binding.tileKeymapOverlay.onButtonSelected = { btn ->
            binding.btnEditorDeleteNode.visibility = if (btn != null && isEditingKeymap) View.VISIBLE else View.GONE
        }
        binding.tileKeymapOverlay.onButtonDoubleTapped = { btn ->
            listener?.onEditorButtonRebindRequested(tileIndex, btn)
        }

        binding.btnEditorAddNode.setOnClickListener {
            listener?.onEditorAddButtonRequested(tileIndex)
        }
        binding.btnEditorSettings.setOnClickListener {
            listener?.onEditorSettingsRequested(tileIndex)
        }
        binding.btnEditorDeleteNode.setOnClickListener {
            val id = binding.tileKeymapOverlay.selectedButtonId ?: return@setOnClickListener
            listener?.onEditorDeleteButtonRequested(tileIndex, id)
        }
        binding.btnEditorSave.setOnClickListener {
            listener?.onEditorSaveRequested(tileIndex)
        }
        binding.btnEditorCancel.setOnClickListener {
            listener?.onEditorCancelRequested(tileIndex)
        }
    }

    private fun setupSurfaceTouchPassthrough() {
        binding.tileSurfaceView.setOnTouchListener { view, event ->
            if (isEditingKeymap) return@setOnTouchListener false

            // Distinguish physical touchscreen fingers vs physical mouse clicks!
            val isMouseEvent = event.isFromSource(InputDevice.SOURCE_MOUSE) ||
                event.isFromSource(InputDevice.SOURCE_MOUSE_RELATIVE) ||
                (event.pointerCount > 0 && event.getToolType(0) == MotionEvent.TOOL_TYPE_MOUSE)

            if (isMouseEvent) {
                if (event.actionMasked == MotionEvent.ACTION_DOWN) {
                    listener?.onTileFocused(tileIndex)
                    if (currentControlMode == ControlMode.MODE_1_UI && currentSnapshot.hasApp) {
                        // STRICT Mode 1 contract: DO NOT send mouse events into the game!
                        listener?.onMode1MouseBlockedOnTile(tileIndex)
                    }
                }
                return@setOnTouchListener true
            }

            // Physical touchscreen input: ALWAYS works normally in BOTH Mode 1 and Mode 2!
            if (event.actionMasked == MotionEvent.ACTION_DOWN) {
                listener?.onTileFocused(tileIndex)
                refreshGestureDisplayGeometry()
            }

            if (!currentSnapshot.hasDisplay) return@setOnTouchListener true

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
                    listener?.onPhysicalTouch(tileIndex, MotionEvent.ACTION_DOWN, pid, pt.x, pt.y)
                }

                MotionEvent.ACTION_MOVE -> {
                    for (i in 0 until event.pointerCount) {
                        val pid = event.getPointerId(i)
                        val pt = mapPoint(i)
                        listener?.onPhysicalTouch(tileIndex, MotionEvent.ACTION_MOVE, pid, pt.x, pt.y)
                    }
                }

                MotionEvent.ACTION_POINTER_UP -> {
                    val idx = event.actionIndex
                    val pid = event.getPointerId(idx)
                    val pt = mapPoint(idx)
                    listener?.onPhysicalTouch(tileIndex, MotionEvent.ACTION_MOVE, pid, pt.x, pt.y)
                    listener?.onPhysicalTouch(tileIndex, MotionEvent.ACTION_UP, pid, pt.x, pt.y)
                }

                MotionEvent.ACTION_UP -> {
                    val idx = event.actionIndex
                    val pid = event.getPointerId(idx)
                    val pt = mapPoint(idx)
                    listener?.onPhysicalTouch(tileIndex, MotionEvent.ACTION_MOVE, pid, pt.x, pt.y)
                    listener?.onPhysicalTouchAllReleased(tileIndex)
                }

                MotionEvent.ACTION_CANCEL -> {
                    listener?.onPhysicalTouchAllReleased(tileIndex)
                }
            }
            true
        }
    }

    @Suppress("DEPRECATION")
    private fun refreshGestureDisplayGeometry() {
        val displayId = currentSnapshot.displayId
        val fallbackW = currentSnapshot.width.coerceAtLeast(1)
        val fallbackH = currentSnapshot.height.coerceAtLeast(1)
        val liveDisplay = if (displayId > 0) displayManager?.getDisplay(displayId) else null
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
        snapshot: TileSnapshot,
        isFocused: Boolean,
        controlMode: ControlMode,
        profile: KeymapProfile?,
        showHudInMode2: Boolean,
        editingThisTile: Boolean
    ) {
        currentSnapshot = snapshot
        currentControlMode = controlMode
        isEditingKeymap = editingThisTile

        // Frame border reflects focus and Mode 1 (sky blue) vs Mode 2 (emerald)
        val frameBg = when {
            isFocused && controlMode == ControlMode.MODE_2_GAME -> R.drawable.bg_tile_frame_focused_game
            isFocused -> R.drawable.bg_tile_frame_focused_ui
            else -> R.drawable.bg_tile_frame_default
        }
        binding.tileRootFrame.setBackgroundResource(frameBg)

        binding.tvTileNumber.setTextColor(
            ContextCompat.getColor(
                context,
                when {
                    isFocused && controlMode == ControlMode.MODE_2_GAME -> R.color.accent_game
                    isFocused -> R.color.accent_ui
                    else -> R.color.text_secondary
                }
            )
        )

        binding.tvTileTitle.text = snapshot.appLabel ?: context.getString(R.string.tile_empty_title)
        binding.tvTileMeta.text = when {
            snapshot.backend == DisplayBackend.FREEFORM_FALLBACK -> "FREEFORM"
            snapshot.hasDisplay -> {
                val tag = if (snapshot.backend == DisplayBackend.SHELL_VIRTUAL_DISPLAY) "S" else "A"
                "D#${snapshot.displayId}($tag) ${snapshot.width}×${snapshot.height}"
            }
            else -> ""
        }

        val hasApp = snapshot.hasApp
        binding.btnTileBack.visibility = if (hasApp && snapshot.hasDisplay) View.VISIBLE else View.GONE
        binding.btnTileFreeform.visibility = if (hasApp) View.VISIBLE else View.GONE
        binding.btnTileClose.visibility = if (hasApp) View.VISIBLE else View.GONE

        // Empty vs Error vs Live Surface visibility
        val hasError = !snapshot.errorMessage.isNullOrBlank()
        binding.emptyStateOverlay.visibility = if (!hasApp && !hasError) View.VISIBLE else View.GONE
        binding.errorStateOverlay.visibility = if (hasError) View.VISIBLE else View.GONE
        if (hasError) {
            binding.tvErrorMessage.text = snapshot.errorMessage
        }

        // Keymap Overlay visibility
        binding.tileKeymapOverlay.profile = profile
        binding.tileKeymapOverlay.displayMode = when {
            editingThisTile -> KeymapOverlayView.DisplayMode.EDITOR
            isFocused && controlMode == ControlMode.MODE_2_GAME && showHudInMode2 && hasApp ->
                KeymapOverlayView.DisplayMode.HUD_HINT
            else -> KeymapOverlayView.DisplayMode.HIDDEN
        }
        binding.editorToolbar.visibility = if (editingThisTile) View.VISIBLE else View.GONE
        if (!editingThisTile) {
            binding.btnEditorDeleteNode.visibility = View.GONE
        }
    }
}

