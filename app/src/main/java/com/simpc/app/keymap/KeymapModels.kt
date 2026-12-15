package com.simpc.app.keymap

import android.view.KeyEvent
import kotlinx.serialization.Serializable

/**
 * Unified trigger codes for both physical keyboard keys (positive Android KeyEvent.KEYCODE_*)
 * and mouse buttons / wheel (negative sentinel codes so there is zero collision).
 */
object TriggerCodes {
    const val MOUSE_LEFT = -1
    const val MOUSE_RIGHT = -2
    const val MOUSE_MIDDLE = -3
    const val MOUSE_BACK = -4
    const val MOUSE_FORWARD = -5
    const val MOUSE_SCROLL_UP = -10
    const val MOUSE_SCROLL_DOWN = -11

    fun isMouseTrigger(code: Int): Boolean = code < 0

    fun displayName(code: Int): String = when (code) {
        MOUSE_LEFT -> "LMB"
        MOUSE_RIGHT -> "RMB"
        MOUSE_MIDDLE -> "MMB"
        MOUSE_BACK -> "MB4"
        MOUSE_FORWARD -> "MB5"
        MOUSE_SCROLL_UP -> "SCR↑"
        MOUSE_SCROLL_DOWN -> "SCR↓"
        KeyEvent.KEYCODE_SPACE -> "SPACE"
        KeyEvent.KEYCODE_SHIFT_LEFT, KeyEvent.KEYCODE_SHIFT_RIGHT -> "SHIFT"
        KeyEvent.KEYCODE_CTRL_LEFT, KeyEvent.KEYCODE_CTRL_RIGHT -> "CTRL"
        KeyEvent.KEYCODE_ALT_LEFT -> "L-ALT"
        KeyEvent.KEYCODE_ALT_RIGHT -> "R-ALT"
        KeyEvent.KEYCODE_TAB -> "TAB"
        KeyEvent.KEYCODE_ENTER -> "ENTER"
        KeyEvent.KEYCODE_ESCAPE -> "ESC"
        KeyEvent.KEYCODE_GRAVE -> "~"
        KeyEvent.KEYCODE_CAPS_LOCK -> "CAPS"
        KeyEvent.KEYCODE_DEL -> "BKSP"
        in KeyEvent.KEYCODE_0..KeyEvent.KEYCODE_9 -> ('0' + (code - KeyEvent.KEYCODE_0)).toString()
        in KeyEvent.KEYCODE_A..KeyEvent.KEYCODE_Z -> ('A' + (code - KeyEvent.KEYCODE_A)).toString()
        in KeyEvent.KEYCODE_F1..KeyEvent.KEYCODE_F12 -> "F${code - KeyEvent.KEYCODE_F1 + 1}"
        else -> "K$code"
    }
}

@Serializable
data class JoystickConfig(
    val enabled: Boolean = true,
    val centerX: Float = 0.16f,
    val centerY: Float = 0.72f,
    val radius: Float = 0.11f,
    val sprintRadiusMultiplier: Float = 1.35f,
    val upKeyCode: Int = KeyEvent.KEYCODE_W,
    val downKeyCode: Int = KeyEvent.KEYCODE_S,
    val leftKeyCode: Int = KeyEvent.KEYCODE_A,
    val rightKeyCode: Int = KeyEvent.KEYCODE_D,
    val sprintKeyCode: Int = KeyEvent.KEYCODE_SHIFT_LEFT
)

@Serializable
data class CameraConfig(
    val enabled: Boolean = true,
    val centerX: Float = 0.70f,
    val centerY: Float = 0.44f,
    val boxRadiusX: Float = 0.18f,
    val boxRadiusY: Float = 0.22f,
    val sensitivityX: Float = 1.0f,
    val sensitivityY: Float = 0.85f,
    val invertY: Boolean = false,
    val idleResetMs: Long = 180L
)

@Serializable
data class KeyButtonConfig(
    val id: String,
    val label: String,
    val triggerCode: Int,
    val x: Float,
    val y: Float,
    val radius: Float = 0.042f,
    val isToggle: Boolean = false
)

@Serializable
data class KeymapProfile(
    val packageName: String,
    val displayName: String,
    val templateTag: String = "CUSTOM",
    val version: Int = 1,
    val joystick: JoystickConfig? = JoystickConfig(),
    val camera: CameraConfig? = CameraConfig(),
    val buttons: List<KeyButtonConfig> = emptyList()
)

