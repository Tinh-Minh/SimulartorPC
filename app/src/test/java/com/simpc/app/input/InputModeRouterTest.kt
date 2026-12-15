package com.simpc.app.input

import android.view.KeyEvent
import com.simpc.app.keymap.KeymapTemplates
import com.simpc.app.keymap.TriggerCodes
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class InputModeRouterTest {

    private fun createEngine(frames: MutableList<TouchFrame>): Pair<VirtualTouchSynthesizer, KeymapEngine> {
        val synth = VirtualTouchSynthesizer({ frames.add(it); true })
        val engine = KeymapEngine(synth)
        val profile = KeymapTemplates.create(
            KeymapTemplates.TemplateType.FPS_SHOOTER,
            "com.dts.freefireth",
            "Free Fire"
        )
        engine.configure(displayId = 5, width = 1280, height = 720, profile = profile)
        return synth to engine
    }

    @Test
    fun mode1StrictlyBlocksGameKeyboardAndMouseEvents() {
        val frames = mutableListOf<TouchFrame>()
        val (_, engine) = createEngine(frames)
        val router = InputModeRouter(initialMode = ControlMode.MODE_1_UI)

        // Keyboard gameplay keys must NOT trigger game touch injection in Mode 1
        assertEquals(
            KeyRouteOutcome.PASS_TO_UI,
            router.onKeyDown(KeyEvent.KEYCODE_W, 0, isCtrlPressed = false, activeEngine = engine)
        )
        assertEquals(
            KeyRouteOutcome.PASS_TO_UI,
            router.onKeyDown(KeyEvent.KEYCODE_SPACE, 0, isCtrlPressed = false, activeEngine = engine)
        )

        // Mouse camera delta and mouse clicks must NOT trigger game touch injection in Mode 1
        assertFalse(router.onCapturedMouseDelta(40f, -20f, engine))
        assertFalse(router.onMouseButton(TriggerCodes.MOUSE_LEFT, isDown = true, activeEngine = engine))
        assertFalse(router.onMouseButton(TriggerCodes.MOUSE_RIGHT, isDown = true, activeEngine = engine))
        assertTrue(frames.isEmpty())
    }

    @Test
    fun hotkeysToggleBetweenMode1AndMode2AndReleaseHeldKeysSafely() {
        val frames = mutableListOf<TouchFrame>()
        val (synth, engine) = createEngine(frames)
        val router = InputModeRouter(initialMode = ControlMode.MODE_1_UI)

        // F1 toggles Mode 1 -> Mode 2
        assertEquals(
            KeyRouteOutcome.TOGGLED_MODE,
            router.onKeyDown(KeyEvent.KEYCODE_F1, 0, isCtrlPressed = false, activeEngine = engine)
        )
        assertEquals(ControlMode.MODE_2_GAME, router.mode)

        // Now WASD + Mouse + LMB actively inject multi-touch into game!
        assertEquals(
            KeyRouteOutcome.CONSUMED_BY_GAME_KEYMAP,
            router.onKeyDown(KeyEvent.KEYCODE_W, 0, isCtrlPressed = false, activeEngine = engine)
        )
        assertTrue(router.onCapturedMouseDelta(30f, 10f, engine))
        assertTrue(router.onMouseButton(TriggerCodes.MOUSE_LEFT, isDown = true, activeEngine = engine))
        assertEquals(3, synth.activeSlotCount())

        // Pressing ESC immediately exits Mode 2 -> Mode 1 and clears all 3 virtual fingers (zero stuck keys!)
        assertEquals(
            KeyRouteOutcome.TOGGLED_MODE,
            router.onKeyDown(KeyEvent.KEYCODE_ESCAPE, 0, isCtrlPressed = false, activeEngine = engine)
        )
        assertEquals(ControlMode.MODE_1_UI, router.mode)
        assertEquals(0, synth.activeSlotCount())

        // Ctrl + ~ also toggles back to Mode 2
        assertEquals(
            KeyRouteOutcome.TOGGLED_MODE,
            router.onKeyDown(KeyEvent.KEYCODE_GRAVE, 0, isCtrlPressed = true, activeEngine = engine)
        )
        assertEquals(ControlMode.MODE_2_GAME, router.mode)

        // Right Alt toggles back to Mode 1
        assertEquals(
            KeyRouteOutcome.TOGGLED_MODE,
            router.onKeyDown(KeyEvent.KEYCODE_ALT_RIGHT, 0, isCtrlPressed = false, activeEngine = engine)
        )
        assertEquals(ControlMode.MODE_1_UI, router.mode)
    }

    @Test
    fun ctrlTabCyclesActiveTileAndMode1OptionalRawKeyboardWorks() {
        val frames = mutableListOf<TouchFrame>()
        val (_, engine) = createEngine(frames)
        val router = InputModeRouter(initialMode = ControlMode.MODE_1_UI)

        assertEquals(
            KeyRouteOutcome.CYCLED_TILE,
            router.onKeyDown(KeyEvent.KEYCODE_TAB, 0, isCtrlPressed = true, activeEngine = engine)
        )

        assertEquals(
            KeyRouteOutcome.FORWARD_RAW_KEY_TO_TILE,
            router.onKeyDown(
                KeyEvent.KEYCODE_A,
                0,
                isCtrlPressed = false,
                activeEngine = engine,
                allowMode1RawKeyboard = true
            )
        )
    }
}

