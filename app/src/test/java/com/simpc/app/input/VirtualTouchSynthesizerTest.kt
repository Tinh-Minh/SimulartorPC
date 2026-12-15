package com.simpc.app.input

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class VirtualTouchSynthesizerTest {

    private class FakeClock(var nowMs: Long = 1000L) : MonotonicClock {
        override fun uptimeMillis(): Long = nowMs
    }

    @Test
    fun singleFingerDownMoveUpEmitsValidInvariants() {
        val frames = mutableListOf<TouchFrame>()
        val clock = FakeClock(500L)
        val synth = VirtualTouchSynthesizer({ frames.add(it); true }, clock)
        synth.configureTarget(displayId = 2, width = 1280, height = 720)

        assertTrue(synth.pointerDown("btn_fire", 100f, 200f))
        clock.nowMs = 516L
        assertTrue(synth.pointerMove("btn_fire", 150f, 250f))
        clock.nowMs = 540L
        assertTrue(synth.pointerUp("btn_fire"))

        assertEquals(3, frames.size)
        assertEquals(TouchAction.DOWN, frames[0].action)
        assertEquals(TouchAction.MOVE, frames[1].action)
        assertEquals(TouchAction.UP, frames[2].action)

        // Constant downTime across entire gesture
        assertEquals(500L, frames[0].downTimeMs)
        assertEquals(500L, frames[1].downTimeMs)
        assertEquals(500L, frames[2].downTimeMs)
        assertEquals(2, frames[0].displayId)
        assertEquals(0, synth.activeSlotCount())
    }

    @Test
    fun threeConcurrentFingersMaintainUniquePointerIdsAndActionIndexes() {
        val frames = mutableListOf<TouchFrame>()
        val clock = FakeClock(100L)
        val synth = VirtualTouchSynthesizer({ frames.add(it); true }, clock)
        synth.configureTarget(displayId = 3, width = 1000, height = 500)

        synth.pointerDown("joystick", 150f, 350f)      // pointerId 0 -> DOWN
        clock.nowMs = 110L
        synth.pointerDown("camera", 700f, 250f)        // pointerId 1 -> POINTER_DOWN idx 1
        clock.nowMs = 120L
        synth.pointerDown("fire", 850f, 400f)          // pointerId 2 -> POINTER_DOWN idx 2
        clock.nowMs = 130L
        synth.pointerMove("camera", 740f, 240f)        // MOVE with all 3 pointers
        clock.nowMs = 140L
        synth.pointerUp("camera")                      // POINTER_UP idx 1 (middle finger lifts)
        clock.nowMs = 150L
        synth.pointerUp("fire")                        // POINTER_UP idx 1 (remaining: joystick, fire)
        clock.nowMs = 160L
        synth.pointerUp("joystick")                    // UP idx 0

        assertEquals(TouchAction.DOWN, frames[0].action)
        assertEquals(1, frames[0].pointers.size)

        assertEquals(TouchAction.POINTER_DOWN, frames[1].action)
        assertEquals(1, frames[1].actionIndex)
        assertEquals(2, frames[1].pointers.size)

        assertEquals(TouchAction.POINTER_DOWN, frames[2].action)
        assertEquals(2, frames[2].actionIndex)
        assertEquals(3, frames[2].pointers.size)
        assertEquals(listOf(0, 1, 2), frames[2].pointers.map { it.pointerId })

        assertEquals(TouchAction.MOVE, frames[3].action)
        assertEquals(3, frames[3].pointers.size)

        // When pointer 1 lifts, Android requires pointer 1 still present in the POINTER_UP frame
        assertEquals(TouchAction.POINTER_UP, frames[4].action)
        assertEquals(1, frames[4].actionIndex)
        assertEquals(3, frames[4].pointers.size)

        assertEquals(TouchAction.POINTER_UP, frames[5].action)
        assertEquals(1, frames[5].actionIndex)
        assertEquals(2, frames[5].pointers.size)

        assertEquals(TouchAction.UP, frames[6].action)
        assertEquals(0, frames[6].actionIndex)
        assertEquals(1, frames[6].pointers.size)
        assertEquals(0, synth.activeSlotCount())
    }

    @Test
    fun coordinatesAreClampedWithinDisplayBounds() {
        val frames = mutableListOf<TouchFrame>()
        val synth = VirtualTouchSynthesizer({ frames.add(it); true })
        synth.configureTarget(displayId = 1, width = 800, height = 600)

        synth.pointerDown("edge", -50f, 9999f)
        assertEquals(0f, frames[0].pointers[0].x, 0.001f)
        assertEquals(599f, frames[0].pointers[0].y, 0.001f)
    }

    @Test
    fun releaseByPrefixPreservesPhysicalTouchSlots() {
        val frames = mutableListOf<TouchFrame>()
        val synth = VirtualTouchSynthesizer({ frames.add(it); true })
        synth.configureTarget(displayId = 4, width = 1280, height = 720)

        synth.pointerDown("virt_joystick", 120f, 500f)
        synth.pointerDown("phys_0", 400f, 300f)
        synth.pointerDown("virt_btn_fire", 900f, 500f)

        synth.releaseSlotsByPrefix("virt_")

        assertFalse(synth.isSlotActive("virt_joystick"))
        assertFalse(synth.isSlotActive("virt_btn_fire"))
        assertTrue(synth.isSlotActive("phys_0"))
        assertEquals(1, synth.activeSlotCount())
    }
}

