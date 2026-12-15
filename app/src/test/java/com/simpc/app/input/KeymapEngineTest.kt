package com.simpc.app.input

import android.view.KeyEvent
import com.simpc.app.keymap.CameraConfig
import com.simpc.app.keymap.JoystickConfig
import com.simpc.app.keymap.KeyButtonConfig
import com.simpc.app.keymap.KeymapProfile
import com.simpc.app.keymap.TriggerCodes
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.hypot

class KeymapEngineTest {

    private class FakeClock(var nowMs: Long = 1000L) : MonotonicClock {
        override fun uptimeMillis(): Long = nowMs
    }

    private fun sampleProfile() = KeymapProfile(
        packageName = "com.test.fps",
        displayName = "Test FPS",
        joystick = JoystickConfig(
            enabled = true,
            centerX = 0.20f,
            centerY = 0.75f,
            radius = 0.10f,
            sprintRadiusMultiplier = 1.5f
        ),
        camera = CameraConfig(
            enabled = true,
            centerX = 0.70f,
            centerY = 0.50f,
            boxRadiusX = 0.10f,
            boxRadiusY = 0.10f,
            sensitivityX = 1.0f,
            sensitivityY = 1.0f,
            idleResetMs = 200L
        ),
        buttons = listOf(
            KeyButtonConfig("fire", "Fire", TriggerCodes.MOUSE_LEFT, 0.85f, 0.75f),
            KeyButtonConfig("scope", "Scope", TriggerCodes.MOUSE_RIGHT, 0.90f, 0.45f, isToggle = true)
        )
    )

    @Test
    fun wasdDiagonalIsNormalizedAndSprintExpandsRadius() {
        val frames = mutableListOf<TouchFrame>()
        val clock = FakeClock()
        val synth = VirtualTouchSynthesizer({ frames.add(it); true }, clock)
        val engine = KeymapEngine(synth, clock)
        engine.configure(displayId = 2, width = 1000, height = 1000, profile = sampleProfile())

        // Press W + D simultaneously
        engine.onTriggerDown(KeyEvent.KEYCODE_W)
        engine.onTriggerDown(KeyEvent.KEYCODE_D)

        val lastDiag = frames.last().pointers.first()
        val cx = 200f
        val cy = 750f
        val distDiag = hypot((lastDiag.x - cx).toDouble(), (lastDiag.y - cy).toDouble()).toFloat()
        assertEquals(100f, distDiag, 0.5f) // Exact radius=100px, NOT 141.4px

        // Hold Shift to sprint -> radius expands by 1.5x = 150px
        engine.onTriggerDown(KeyEvent.KEYCODE_SHIFT_LEFT)
        val lastSprint = frames.last().pointers.first()
        val distSprint = hypot((lastSprint.x - cx).toDouble(), (lastSprint.y - cy).toDouble()).toFloat()
        assertEquals(150f, distSprint, 0.5f)

        // Release W + D -> finger lifts
        engine.onTriggerUp(KeyEvent.KEYCODE_W)
        engine.onTriggerUp(KeyEvent.KEYCODE_D)
        assertEquals(TouchAction.UP, frames.last().action)
        assertEquals(0, synth.activeSlotCount())
    }

    @Test
    fun mouseDeltaWrapsAroundCameraBoxForInfinite360Rotation() {
        val frames = mutableListOf<TouchFrame>()
        val clock = FakeClock(1000L)
        val synth = VirtualTouchSynthesizer({ frames.add(it); true }, clock)
        val engine = KeymapEngine(synth, clock)
        engine.configure(displayId = 2, width = 1000, height = 1000, profile = sampleProfile())

        // Camera center is x=700, boxRadiusX=100 -> safe bounds [600, 800]
        // Drag right repeatedly by +60px each step -> 760, then 820 exceeds 800 -> MUST re-center!
        engine.onMouseDelta(60f, 0f)
        clock.nowMs = 1016L
        engine.onMouseDelta(60f, 0f)

        // Verify a wrap-around occurred: UP -> DOWN(center=700) -> MOVE(760)
        val actions = frames.map { it.action }
        assertTrue(actions.contains(TouchAction.UP))
        val reanchorDownIdx = frames.indexOfLast { it.action == TouchAction.DOWN }
        assertTrue(reanchorDownIdx > 0)
        assertEquals(700f, frames[reanchorDownIdx].pointers[0].x, 0.5f)
        assertEquals(760f, frames.last().pointers[0].x, 0.5f)
    }

    @Test
    fun cameraIdleResetReleasesCameraFingerAfterThreshold() {
        val frames = mutableListOf<TouchFrame>()
        val clock = FakeClock(1000L)
        val synth = VirtualTouchSynthesizer({ frames.add(it); true }, clock)
        val engine = KeymapEngine(synth, clock)
        engine.configure(displayId = 2, width = 1000, height = 1000, profile = sampleProfile())

        engine.onMouseDelta(25f, -10f)
        assertTrue(synth.isSlotActive(KeymapEngine.SLOT_CAMERA))

        clock.nowMs = 1100L // 100ms < 200ms threshold
        engine.tickCameraIdleReset()
        assertTrue(synth.isSlotActive(KeymapEngine.SLOT_CAMERA))

        clock.nowMs = 1250L // 250ms >= 200ms threshold
        engine.tickCameraIdleReset()
        assertFalse(synth.isSlotActive(KeymapEngine.SLOT_CAMERA))
    }

    @Test
    fun physicalTouchCoexistsWithWasdCameraAndFireAndSurvivesVirtualRelease() {
        val frames = mutableListOf<TouchFrame>()
        val clock = FakeClock(1000L)
        val synth = VirtualTouchSynthesizer({ frames.add(it); true }, clock)
        val engine = KeymapEngine(synth, clock)
        engine.configure(displayId = 2, width = 1280, height = 720, profile = sampleProfile())

        engine.onTriggerDown(KeyEvent.KEYCODE_W)
        engine.onMouseDelta(15f, 0f)
        engine.onTriggerDown(TriggerCodes.MOUSE_LEFT)
        engine.onPhysicalTouchDown(physicalPointerId = 7, x = 500f, y = 400f)

        assertEquals(4, synth.activeSlotCount())

        // Leaving Mode 2 releases ONLY virtual inputs; physical touchscreen finger stays alive!
        engine.releaseVirtualInputsOnly()
        assertEquals(1, synth.activeSlotCount())
        assertTrue(synth.isSlotActive(KeymapEngine.physicalSlot(7)))
    }

    @Test
    fun toggleButtonLatchesOnAndReleasesOnSecondPress() {
        val frames = mutableListOf<TouchFrame>()
        val synth = VirtualTouchSynthesizer({ frames.add(it); true })
        val engine = KeymapEngine(synth)
        engine.configure(displayId = 2, width = 1000, height = 1000, profile = sampleProfile())

        // Press & release RMB -> stays DOWN because isToggle = true
        engine.onTriggerDown(TriggerCodes.MOUSE_RIGHT)
        engine.onTriggerUp(TriggerCodes.MOUSE_RIGHT)
        assertTrue(synth.isSlotActive(KeymapEngine.buttonSlot("scope")))

        // Second press -> lifts UP
        engine.onTriggerDown(TriggerCodes.MOUSE_RIGHT)
        assertFalse(synth.isSlotActive(KeymapEngine.buttonSlot("scope")))
    }
}

