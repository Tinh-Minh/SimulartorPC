package com.simpc.app.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.util.AttributeSet
import android.view.MotionEvent
import android.view.View
import com.simpc.app.keymap.KeyButtonConfig
import com.simpc.app.keymap.KeymapProfile
import com.simpc.app.keymap.TriggerCodes
import kotlin.math.hypot
import kotlin.math.min

/**
 * Renders the game's keymap nodes directly over the tile's SurfaceView.
 * Supports three modes:
 * - HIDDEN: invisible (unobstructed view)
 * - HUD_HINT: subtle translucent keycap hints during Mode 2 gameplay (non-interactive, passes touches through)
 * - EDITOR: interactive drag-and-drop positioning for WASD joystick, Camera zone, and mapped buttons
 */
class KeymapOverlayView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : View(context, attrs) {

    enum class DisplayMode {
        HIDDEN,
        HUD_HINT,
        EDITOR
    }

    private enum class DragTarget {
        NONE,
        JOYSTICK_CENTER,
        JOYSTICK_RADIUS,
        CAMERA_CENTER,
        BUTTON
    }

    var displayMode: DisplayMode = DisplayMode.HIDDEN
        set(value) {
            field = value
            visibility = if (value == DisplayMode.HIDDEN) GONE else VISIBLE
            if (value != DisplayMode.EDITOR) {
                selectedButtonId = null
            }
            invalidate()
        }

    var profile: KeymapProfile? = null
        set(value) {
            field = value
            invalidate()
        }

    var selectedButtonId: String? = null
        private set

    var onProfileChanged: ((KeymapProfile) -> Unit)? = null
    var onButtonSelected: ((KeyButtonConfig?) -> Unit)? = null
    var onButtonDoubleTapped: ((KeyButtonConfig) -> Unit)? = null

    private var dragTarget = DragTarget.NONE
    private var draggingButtonId: String? = null
    private var lastTapButtonId: String? = null
    private var lastTapTimeMs: Long = 0L

    private val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
    private val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 3f
    }
    private val dashPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeWidth = 2.5f
        pathEffect = DashPathEffect(floatArrayOf(12f, 8f), 0f)
    }
    private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#E6EDF3")
        textAlign = Paint.Align.CENTER
        typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
    }
    private val subTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor("#CBD5E1")
        textAlign = Paint.Align.CENTER
    }

    fun selectButton(buttonId: String?) {
        selectedButtonId = buttonId
        val btn = profile?.buttons?.firstOrNull { it.id == buttonId }
        onButtonSelected?.invoke(btn)
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val prof = profile ?: return
        if (displayMode == DisplayMode.HIDDEN || width <= 0 || height <= 0) return

        val isEditor = displayMode == DisplayMode.EDITOR
        val alphaScale = if (isEditor) 1.0f else 0.38f

        if (isEditor) {
            // Subtle dim scrim so editor controls stand out cleanly over live game
            canvas.drawColor(Color.argb(72, 13, 17, 23))
        }

        // 1. Draw Camera Look Zone
        prof.camera?.takeIf { it.enabled }?.let { cam ->
            val cx = cam.centerX * width
            val cy = cam.centerY * height
            val rx = cam.boxRadiusX * width
            val ry = cam.boxRadiusY * height
            val rect = RectF(
                (cx - rx).coerceAtLeast(6f),
                (cy - ry).coerceAtLeast(6f),
                (cx + rx).coerceAtMost(width - 6f),
                (cy + ry).coerceAtMost(height - 6f)
            )

            fillPaint.color = Color.argb((38 * alphaScale).toInt(), 56, 189, 248)
            canvas.drawRoundRect(rect, 14f, 14f, fillPaint)

            dashPaint.color = Color.argb((210 * alphaScale).toInt(), 56, 189, 248)
            canvas.drawRoundRect(rect, 14f, 14f, dashPaint)

            // Center crosshair
            strokePaint.color = Color.argb((230 * alphaScale).toInt(), 56, 189, 248)
            strokePaint.strokeWidth = 2.5f
            canvas.drawLine(cx - 14f, cy, cx + 14f, cy, strokePaint)
            canvas.drawLine(cx, cy - 14f, cx, cy + 14f, strokePaint)

            textPaint.textSize = 24f
            textPaint.alpha = (235 * alphaScale).toInt()
            canvas.drawText("CAMERA 360°", cx, cy - 22f, textPaint)
            if (isEditor) {
                subTextPaint.textSize = 19f
                subTextPaint.alpha = 210
                canvas.drawText("Kéo để đặt vùng xoay chuột", cx, cy + 36f, subTextPaint)
            }
        }

        // 2. Draw WASD Joystick Ring
        prof.joystick?.takeIf { it.enabled }?.let { joy ->
            val cx = joy.centerX * width
            val cy = joy.centerY * height
            val r = (joy.radius * min(width, height)).coerceAtLeast(36f)

            fillPaint.color = Color.argb((46 * alphaScale).toInt(), 16, 185, 129)
            canvas.drawCircle(cx, cy, r, fillPaint)

            strokePaint.color = Color.argb((230 * alphaScale).toInt(), 16, 185, 129)
            strokePaint.strokeWidth = 3f
            canvas.drawCircle(cx, cy, r, strokePaint)

            // Inner hub
            fillPaint.color = Color.argb((120 * alphaScale).toInt(), 16, 185, 129)
            canvas.drawCircle(cx, cy, r * 0.22f, fillPaint)

            // W A S D cardinal labels
            textPaint.textSize = (r * 0.26f).coerceIn(18f, 30f)
            textPaint.alpha = (240 * alphaScale).toInt()
            canvas.drawText(TriggerCodes.displayName(joy.upKeyCode), cx, cy - r * 0.56f, textPaint)
            canvas.drawText(TriggerCodes.displayName(joy.downKeyCode), cx, cy + r * 0.74f, textPaint)
            canvas.drawText(TriggerCodes.displayName(joy.leftKeyCode), cx - r * 0.64f, cy + 8f, textPaint)
            canvas.drawText(TriggerCodes.displayName(joy.rightKeyCode), cx + r * 0.64f, cy + 8f, textPaint)

            if (isEditor) {
                // Resize handle on right edge of joystick ring
                fillPaint.color = Color.parseColor("#38BDF8")
                canvas.drawCircle(cx + r, cy, 12f, fillPaint)
            }
        }

        // 3. Draw Button Nodes
        val minDim = min(width, height).toFloat()
        for (btn in prof.buttons) {
            val bx = btn.x * width
            val by = btn.y * height
            val br = (btn.radius * minDim).coerceIn(22f, 52f)
            val isSelected = isEditor && btn.id == selectedButtonId

            fillPaint.color = when {
                isSelected -> Color.argb(215, 56, 189, 248)
                TriggerCodes.isMouseTrigger(btn.triggerCode) -> Color.argb((165 * alphaScale).toInt(), 16, 185, 129)
                else -> Color.argb((175 * alphaScale).toInt(), 33, 38, 45)
            }
            canvas.drawCircle(bx, by, br, fillPaint)

            strokePaint.color = when {
                isSelected -> Color.WHITE
                TriggerCodes.isMouseTrigger(btn.triggerCode) -> Color.argb((240 * alphaScale).toInt(), 16, 185, 129)
                else -> Color.argb((220 * alphaScale).toInt(), 230, 237, 243)
            }
            strokePaint.strokeWidth = if (isSelected) 4f else 2.5f
            canvas.drawCircle(bx, by, br, strokePaint)

            val keyLabel = TriggerCodes.displayName(btn.triggerCode)
            textPaint.textSize = (br * 0.54f).coerceIn(16f, 26f)
            textPaint.alpha = (250 * alphaScale).toInt()
            canvas.drawText(keyLabel, bx, by + textPaint.textSize * 0.35f, textPaint)

            if (isEditor && btn.label.isNotBlank()) {
                subTextPaint.textSize = 18f
                subTextPaint.alpha = 230
                canvas.drawText(btn.label, bx, by + br + 20f, subTextPaint)
            }
        }
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        // In HUD_HINT mode, NEVER consume touches — let physical touch pass straight to SurfaceView!
        if (displayMode != DisplayMode.EDITOR) return false
        val prof = profile ?: return false
        if (width <= 0 || height <= 0) return false

        val x = event.x
        val y = event.y
        val minDim = min(width, height).toFloat()

        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                // 1. Hit-test button nodes first (topmost visual layer)
                val hitBtn = prof.buttons.lastOrNull { btn ->
                    val bx = btn.x * width
                    val by = btn.y * height
                    val br = (btn.radius * minDim).coerceIn(26f, 56f)
                    hypot((x - bx).toDouble(), (y - by).toDouble()) <= br + 12f
                }
                if (hitBtn != null) {
                    val now = System.currentTimeMillis()
                    if (lastTapButtonId == hitBtn.id && (now - lastTapTimeMs) < 350L) {
                        onButtonDoubleTapped?.invoke(hitBtn)
                    }
                    lastTapButtonId = hitBtn.id
                    lastTapTimeMs = now

                    dragTarget = DragTarget.BUTTON
                    draggingButtonId = hitBtn.id
                    selectButton(hitBtn.id)
                    return true
                }

                // 2. Hit-test joystick resize handle & body
                prof.joystick?.takeIf { it.enabled }?.let { joy ->
                    val cx = joy.centerX * width
                    val cy = joy.centerY * height
                    val r = (joy.radius * minDim).coerceAtLeast(36f)
                    if (hypot((x - (cx + r)).toDouble(), (y - cy).toDouble()) <= 26f) {
                        dragTarget = DragTarget.JOYSTICK_RADIUS
                        selectButton(null)
                        return true
                    }
                    if (hypot((x - cx).toDouble(), (y - cy).toDouble()) <= r) {
                        dragTarget = DragTarget.JOYSTICK_CENTER
                        selectButton(null)
                        return true
                    }
                }

                // 3. Hit-test camera center
                prof.camera?.takeIf { it.enabled }?.let { cam ->
                    val cx = cam.centerX * width
                    val cy = cam.centerY * height
                    val rx = cam.boxRadiusX * width
                    val ry = cam.boxRadiusY * height
                    if (x in (cx - rx)..(cx + rx) && y in (cy - ry)..(cy + ry)) {
                        dragTarget = DragTarget.CAMERA_CENTER
                        selectButton(null)
                        return true
                    }
                }

                dragTarget = DragTarget.NONE
                selectButton(null)
                return true
            }

            MotionEvent.ACTION_MOVE -> {
                val nx = (x / width).coerceIn(0.03f, 0.97f)
                val ny = (y / height).coerceIn(0.03f, 0.97f)
                when (dragTarget) {
                    DragTarget.BUTTON -> {
                        val id = draggingButtonId ?: return true
                        val updated = prof.copy(
                            buttons = prof.buttons.map { b ->
                                if (b.id == id) b.copy(x = nx, y = ny) else b
                            }
                        )
                        profile = updated
                        onProfileChanged?.invoke(updated)
                    }

                    DragTarget.JOYSTICK_CENTER -> {
                        val joy = prof.joystick ?: return true
                        val updated = prof.copy(joystick = joy.copy(centerX = nx, centerY = ny))
                        profile = updated
                        onProfileChanged?.invoke(updated)
                    }

                    DragTarget.JOYSTICK_RADIUS -> {
                        val joy = prof.joystick ?: return true
                        val cx = joy.centerX * width
                        val cy = joy.centerY * height
                        val dist = hypot((x - cx).toDouble(), (y - cy).toDouble()).toFloat()
                        val newRadius = (dist / minDim).coerceIn(0.05f, 0.25f)
                        val updated = prof.copy(joystick = joy.copy(radius = newRadius))
                        profile = updated
                        onProfileChanged?.invoke(updated)
                    }

                    DragTarget.CAMERA_CENTER -> {
                        val cam = prof.camera ?: return true
                        val updated = prof.copy(camera = cam.copy(centerX = nx, centerY = ny))
                        profile = updated
                        onProfileChanged?.invoke(updated)
                    }

                    DragTarget.NONE -> Unit
                }
                return true
            }

            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                dragTarget = DragTarget.NONE
                draggingButtonId = null
                return true
            }
        }
        return true
    }
}

