package com.simpc.app.input

import com.simpc.app.keymap.KeyButtonConfig
import com.simpc.app.keymap.KeymapProfile
import com.simpc.app.keymap.TriggerCodes
import kotlin.math.hypot
import kotlin.math.min

/**
 * Translates keyboard events, relative mouse deltas, mouse button clicks, and physical touchscreen
 * pointers into synchronized multi-touch streams via [VirtualTouchSynthesizer].
 */
class KeymapEngine(
    private val synthesizer: VirtualTouchSynthesizer,
    private val clock: MonotonicClock = MonotonicClock { System.nanoTime() / 1_000_000L }
) {
    private var profile: KeymapProfile? = null
    private var displayWidth: Int = 1280
    private var displayHeight: Int = 720

    // WASD joystick state
    private var upHeld = false
    private var downHeld = false
    private var leftHeld = false
    private var rightHeld = false
    private var sprintHeld = false
    private var joystickActive = false

    // Camera look state (infinite 360° with boundary wrap re-centering)
    private var cameraActive = false
    private var camX = 0f
    private var camY = 0f
    private var lastCameraMoveMs = 0L

    // Toggle buttons currently latched ON
    private val latchedToggleIds = HashSet<String>()

    @Synchronized
    fun configure(displayId: Int, width: Int, height: Int, profile: KeymapProfile?) {
        this.displayWidth = width.coerceAtLeast(1)
        this.displayHeight = height.coerceAtLeast(1)
        this.profile = profile
        synthesizer.configureTarget(displayId, this.displayWidth, this.displayHeight)
    }

    @Synchronized
    fun updateProfile(profile: KeymapProfile?) {
        releaseVirtualInputsOnly()
        this.profile = profile
    }

    @Synchronized
    fun onTriggerDown(triggerCode: Int): Boolean {
        val prof = profile ?: return false
        var handled = false

        // 1. Check WASD + Sprint Joystick
        val joy = prof.joystick
        if (joy != null && joy.enabled) {
            when (triggerCode) {
                joy.upKeyCode -> {
                    upHeld = true
                    updateJoystick()
                    handled = true
                }
                joy.downKeyCode -> {
                    downHeld = true
                    updateJoystick()
                    handled = true
                }
                joy.leftKeyCode -> {
                    leftHeld = true
                    updateJoystick()
                    handled = true
                }
                joy.rightKeyCode -> {
                    rightHeld = true
                    updateJoystick()
                    handled = true
                }
                joy.sprintKeyCode -> {
                    sprintHeld = true
                    if (joystickActive) updateJoystick()
                    handled = true
                }
            }
        }

        // 2. Check mapped button nodes (supports multiple nodes or both joystick+button if needed)
        val matchedButtons = prof.buttons.filter { it.triggerCode == triggerCode }
        for (btn in matchedButtons) {
            handleButtonDown(btn)
            handled = true
        }

        return handled
    }

    @Synchronized
    fun onTriggerUp(triggerCode: Int): Boolean {
        val prof = profile ?: return false
        var handled = false

        val joy = prof.joystick
        if (joy != null && joy.enabled) {
            when (triggerCode) {
                joy.upKeyCode -> {
                    upHeld = false
                    updateJoystick()
                    handled = true
                }
                joy.downKeyCode -> {
                    downHeld = false
                    updateJoystick()
                    handled = true
                }
                joy.leftKeyCode -> {
                    leftHeld = false
                    updateJoystick()
                    handled = true
                }
                joy.rightKeyCode -> {
                    rightHeld = false
                    updateJoystick()
                    handled = true
                }
                joy.sprintKeyCode -> {
                    sprintHeld = false
                    if (joystickActive) updateJoystick()
                    handled = true
                }
            }
        }

        val matchedButtons = prof.buttons.filter { it.triggerCode == triggerCode }
        for (btn in matchedButtons) {
            if (!btn.isToggle) {
                synthesizer.pointerUp(buttonSlot(btn.id))
            }
            handled = true
        }

        return handled
    }

    @Synchronized
    fun onMouseScroll(vScroll: Float): Boolean {
        val trigger = when {
            vScroll > 0.01f -> TriggerCodes.MOUSE_SCROLL_UP
            vScroll < -0.01f -> TriggerCodes.MOUSE_SCROLL_DOWN
            else -> return false
        }
        val downOk = onTriggerDown(trigger)
        if (downOk) {
            onTriggerUp(trigger)
        }
        return downOk
    }

    /**
     * Handles raw relative mouse deltas from View.OnCapturedPointerListener (Mode 2).
     * Automatically re-centers the virtual finger when reaching the safe drag box boundary
     * so the player can rotate 360° continuously in FPS / 3D games.
     */
    @Synchronized
    fun onMouseDelta(deltaX: Float, deltaY: Float): Boolean {
        val cam = profile?.camera ?: return false
        if (!cam.enabled) return false
        if (deltaX == 0f && deltaY == 0f) return false

        val now = clock.uptimeMillis()
        val centerPxX = (cam.centerX * displayWidth).coerceIn(16f, (displayWidth - 16).coerceAtLeast(16).toFloat())
        val centerPxY = (cam.centerY * displayHeight).coerceIn(16f, (displayHeight - 16).coerceAtLeast(16).toFloat())
        val maxRx = (cam.boxRadiusX * displayWidth).coerceAtLeast(32f)
        val maxRy = (cam.boxRadiusY * displayHeight).coerceAtLeast(32f)

        val minX = (centerPxX - maxRx).coerceAtLeast(4f)
        val maxX = (centerPxX + maxRx).coerceAtMost((displayWidth - 5).coerceAtLeast(4).toFloat())
        val minY = (centerPxY - maxRy).coerceAtLeast(4f)
        val maxY = (centerPxY + maxRy).coerceAtMost((displayHeight - 5).coerceAtLeast(4).toFloat())

        val scaledDx = deltaX * cam.sensitivityX
        val scaledDy = deltaY * cam.sensitivityY * (if (cam.invertY) -1f else 1f)

        // If camera finger was idle past threshold, reset cleanly to center first
        if (cameraActive && (now - lastCameraMoveMs) > cam.idleResetMs) {
            synthesizer.pointerUp(SLOT_CAMERA)
            cameraActive = false
        }

        if (!cameraActive) {
            camX = centerPxX
            camY = centerPxY
            synthesizer.pointerDown(SLOT_CAMERA, camX, camY)
            cameraActive = true

            camX = (camX + scaledDx).coerceIn(minX, maxX)
            camY = (camY + scaledDy).coerceIn(minY, maxY)
            synthesizer.pointerMove(SLOT_CAMERA, camX, camY)
            lastCameraMoveMs = now
            return true
        }

        val candidateX = camX + scaledDx
        val candidateY = camY + scaledDy

        // Boundary wrap-around: lift and re-anchor at center before continuing drag!
        if (candidateX <= minX || candidateX >= maxX || candidateY <= minY || candidateY >= maxY) {
            synthesizer.pointerUp(SLOT_CAMERA)
            camX = centerPxX
            camY = centerPxY
            synthesizer.pointerDown(SLOT_CAMERA, camX, camY)
            camX = (camX + scaledDx).coerceIn(minX, maxX)
            camY = (camY + scaledDy).coerceIn(minY, maxY)
            synthesizer.pointerMove(SLOT_CAMERA, camX, camY)
        } else {
            camX = candidateX
            camY = candidateY
            synthesizer.pointerMove(SLOT_CAMERA, camX, camY)
        }

        lastCameraMoveMs = now
        return true
    }

    /**
     * Releases the virtual camera finger if mouse has been stationary longer than idleResetMs.
     */
    @Synchronized
    fun tickCameraIdleReset() {
        val cam = profile?.camera ?: return
        if (!cameraActive) return
        val now = clock.uptimeMillis()
        if ((now - lastCameraMoveMs) >= cam.idleResetMs) {
            synthesizer.pointerUp(SLOT_CAMERA)
            cameraActive = false
        }
    }

    /**
     * Passes physical touchscreen events straight into the same multi-touch pool so touch
     * ALWAYS works normally even during Mode 2 keyboard + mouse gameplay!
     */
    @Synchronized
    fun onPhysicalTouchDown(physicalPointerId: Int, x: Float, y: Float): Boolean {
        return synthesizer.pointerDown(physicalSlot(physicalPointerId), x, y)
    }

    @Synchronized
    fun onPhysicalTouchMove(physicalPointerId: Int, x: Float, y: Float): Boolean {
        return synthesizer.pointerMove(physicalSlot(physicalPointerId), x, y)
    }

    @Synchronized
    fun onPhysicalTouchUp(physicalPointerId: Int): Boolean {
        return synthesizer.pointerUp(physicalSlot(physicalPointerId))
    }

    @Synchronized
    fun releasePhysicalTouches() {
        synthesizer.releaseSlotsByPrefix(PREFIX_PHYSICAL)
    }

    /**
     * Releases ONLY virtual keyboard/mouse fingers (called when switching Mode 2 -> Mode 1
     * or losing focus) without killing ongoing physical touches.
     */
    @Synchronized
    fun releaseVirtualInputsOnly() {
        upHeld = false
        downHeld = false
        leftHeld = false
        rightHeld = false
        sprintHeld = false
        if (joystickActive) {
            synthesizer.pointerUp(SLOT_JOYSTICK)
            joystickActive = false
        }
        if (cameraActive) {
            synthesizer.pointerUp(SLOT_CAMERA)
            cameraActive = false
        }
        latchedToggleIds.clear()
        synthesizer.releaseSlotsByPrefix(PREFIX_BUTTON)
    }

    @Synchronized
    fun releaseAll() {
        releaseVirtualInputsOnly()
        synthesizer.releaseAll()
    }

    private fun updateJoystick() {
        val joy = profile?.joystick ?: return
        val vx = (if (rightHeld) 1f else 0f) - (if (leftHeld) 1f else 0f)
        val vy = (if (downHeld) 1f else 0f) - (if (upHeld) 1f else 0f)

        if (vx == 0f && vy == 0f) {
            if (joystickActive) {
                synthesizer.pointerUp(SLOT_JOYSTICK)
                joystickActive = false
            }
            return
        }

        val norm = hypot(vx.toDouble(), vy.toDouble()).toFloat().coerceAtLeast(1f)
        val nx = vx / norm
        val ny = vy / norm

        val cx = joy.centerX * displayWidth
        val cy = joy.centerY * displayHeight
        val minDim = min(displayWidth, displayHeight).toFloat()
        val baseRadiusPx = joy.radius * minDim
        val radiusPx = if (sprintHeld) baseRadiusPx * joy.sprintRadiusMultiplier else baseRadiusPx

        val targetX = cx + nx * radiusPx
        val targetY = cy + ny * radiusPx

        if (!joystickActive) {
            // Anchor finger at joystick center first so floating-origin mobile joysticks register cleanly
            synthesizer.pointerDown(SLOT_JOYSTICK, cx, cy)
            joystickActive = true
        }
        synthesizer.pointerMove(SLOT_JOYSTICK, targetX, targetY)
    }

    private fun handleButtonDown(btn: KeyButtonConfig) {
        val slot = buttonSlot(btn.id)
        val px = btn.x * displayWidth
        val py = btn.y * displayHeight
        if (btn.isToggle) {
            if (latchedToggleIds.contains(btn.id)) {
                latchedToggleIds.remove(btn.id)
                synthesizer.pointerUp(slot)
            } else {
                latchedToggleIds.add(btn.id)
                synthesizer.pointerDown(slot, px, py)
            }
        } else {
            synthesizer.pointerDown(slot, px, py)
        }
    }

    companion object {
        const val SLOT_JOYSTICK = "virt_joystick"
        const val SLOT_CAMERA = "virt_camera"
        const val PREFIX_BUTTON = "virt_btn_"
        const val PREFIX_PHYSICAL = "phys_"

        fun buttonSlot(id: String): String = "$PREFIX_BUTTON$id"
        fun physicalSlot(pointerId: Int): String = "$PREFIX_PHYSICAL$pointerId"
    }
}

