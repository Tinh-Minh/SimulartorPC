package com.simpc.app.input

import android.view.KeyEvent
import com.simpc.app.keymap.TriggerCodes

enum class KeyRouteOutcome {
    TOGGLED_MODE,
    CYCLED_TILE,
    CONSUMED_BY_GAME_KEYMAP,
    FORWARD_RAW_KEY_TO_TILE,
    PASS_TO_UI
}

/**
 * Enforces the strict two-mode input contract:
 * - Mode 1 (MODE_1_UI): Mouse & physical keyboard control SimPC UI ONLY; games do NOT receive
 *   mouse/keyboard gameplay input. Physical touchscreens still work normally.
 * - Mode 2 (MODE_2_GAME): Captured mouse rotates camera, mouse buttons + keyboard map to multi-touch
 *   for the focused game tile, AND physical touchscreens STILL work normally.
 */
class InputModeRouter(
    initialMode: ControlMode = ControlMode.MODE_1_UI,
    private val toggleHotkeys: Set<Int> = setOf(
        KeyEvent.KEYCODE_F1,
        KeyEvent.KEYCODE_ALT_RIGHT
    )
) {
    var mode: ControlMode = initialMode
        private set

    fun setMode(newMode: ControlMode, activeEngine: KeymapEngine?): Boolean {
        if (mode == newMode) return false
        if (mode == ControlMode.MODE_2_GAME) {
            activeEngine?.releaseVirtualInputsOnly()
        }
        mode = newMode
        return true
    }

    fun toggleMode(activeEngine: KeymapEngine?): ControlMode {
        val next = if (mode == ControlMode.MODE_1_UI) {
            ControlMode.MODE_2_GAME
        } else {
            ControlMode.MODE_1_UI
        }
        setMode(next, activeEngine)
        return next
    }

    fun isModeToggleShortcut(keyCode: Int, isCtrlPressed: Boolean): Boolean {
        if (keyCode in toggleHotkeys) return true
        if (isCtrlPressed && keyCode == KeyEvent.KEYCODE_GRAVE) return true
        return false
    }

    fun onKeyDown(
        keyCode: Int,
        repeatCount: Int,
        isCtrlPressed: Boolean,
        activeEngine: KeymapEngine?,
        allowMode1RawKeyboard: Boolean = false
    ): KeyRouteOutcome {
        // Ignore auto-repeat for hotkeys & virtual touch triggers
        if (repeatCount > 0) {
            return if (mode == ControlMode.MODE_2_GAME) {
                KeyRouteOutcome.CONSUMED_BY_GAME_KEYMAP
            } else if (allowMode1RawKeyboard) {
                KeyRouteOutcome.FORWARD_RAW_KEY_TO_TILE
            } else {
                KeyRouteOutcome.PASS_TO_UI
            }
        }

        // Global toggle shortcut works in both Mode 1 and Mode 2
        if (isModeToggleShortcut(keyCode, isCtrlPressed)) {
            toggleMode(activeEngine)
            return KeyRouteOutcome.TOGGLED_MODE
        }

        // Ctrl + Tab switches active tile smoothly
        if (isCtrlPressed && keyCode == KeyEvent.KEYCODE_TAB) {
            activeEngine?.releaseVirtualInputsOnly()
            return KeyRouteOutcome.CYCLED_TILE
        }

        // Mode 1: STRICTLY do not send keyboard gameplay events to game
        if (mode == ControlMode.MODE_1_UI) {
            return if (allowMode1RawKeyboard) {
                KeyRouteOutcome.FORWARD_RAW_KEY_TO_TILE
            } else {
                KeyRouteOutcome.PASS_TO_UI
            }
        }

        // Mode 2: ESC always exits cleanly back to Mode 1 so cursor is never trapped
        if (keyCode == KeyEvent.KEYCODE_ESCAPE) {
            setMode(ControlMode.MODE_1_UI, activeEngine)
            return KeyRouteOutcome.TOGGLED_MODE
        }

        // Mode 2: Route key to focused tile's KeymapEngine
        activeEngine?.onTriggerDown(keyCode)
        return KeyRouteOutcome.CONSUMED_BY_GAME_KEYMAP
    }

    fun onKeyUp(
        keyCode: Int,
        isCtrlPressed: Boolean,
        activeEngine: KeymapEngine?,
        allowMode1RawKeyboard: Boolean = false
    ): KeyRouteOutcome {
        if (isModeToggleShortcut(keyCode, isCtrlPressed)) {
            return KeyRouteOutcome.TOGGLED_MODE
        }
        if (mode == ControlMode.MODE_1_UI) {
            return if (allowMode1RawKeyboard) {
                KeyRouteOutcome.FORWARD_RAW_KEY_TO_TILE
            } else {
                KeyRouteOutcome.PASS_TO_UI
            }
        }
        activeEngine?.onTriggerUp(keyCode)
        return KeyRouteOutcome.CONSUMED_BY_GAME_KEYMAP
    }

    /**
     * Captured mouse delta (only forwarded in Mode 2; strictly blocked in Mode 1).
     */
    fun onCapturedMouseDelta(dx: Float, dy: Float, activeEngine: KeymapEngine?): Boolean {
        if (mode != ControlMode.MODE_2_GAME) return false
        return activeEngine?.onMouseDelta(dx, dy) ?: false
    }

    /**
     * Mouse button press/release (only forwarded to game in Mode 2; strictly blocked in Mode 1).
     */
    fun onMouseButton(triggerCode: Int, isDown: Boolean, activeEngine: KeymapEngine?): Boolean {
        if (!TriggerCodes.isMouseTrigger(triggerCode)) return false
        if (mode != ControlMode.MODE_2_GAME) return false
        return if (isDown) {
            activeEngine?.onTriggerDown(triggerCode) ?: false
        } else {
            activeEngine?.onTriggerUp(triggerCode) ?: false
        }
    }

    fun onMouseScroll(vScroll: Float, activeEngine: KeymapEngine?): Boolean {
        if (mode != ControlMode.MODE_2_GAME) return false
        return activeEngine?.onMouseScroll(vScroll) ?: false
    }
}

