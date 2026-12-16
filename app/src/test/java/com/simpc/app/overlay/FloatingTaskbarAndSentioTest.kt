package com.simpc.app.overlay

import com.simpc.app.desktop.SentioFreeformLauncher
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FloatingTaskbarAndSentioTest {

    @Test
    fun `floating taskbar hides inside SimPC and shows over external apps`() {
        val state = FloatingTaskbarState(maxRecent = 4)
        assertFalse(state.shouldShowOverlay(overlayEnabled = true))

        state.setSimPcForeground(false)
        assertTrue(state.shouldShowOverlay(overlayEnabled = true))
        assertFalse(state.shouldShowOverlay(overlayEnabled = false))

        state.setSimPcForeground(true)
        assertFalse(state.shouldShowOverlay(overlayEnabled = true))
    }

    @Test
    fun `recent packages stay deduplicated, newest first, and bounded`() {
        val state = FloatingTaskbarState(maxRecent = 3)
        state.recordLaunchedPackage("com.a")
        state.recordLaunchedPackage("com.b")
        state.recordLaunchedPackage("com.c")
        state.recordLaunchedPackage("com.b")
        state.recordLaunchedPackage("com.d")

        assertEquals(listOf("com.d", "com.b", "com.c"), state.getRecentPackages())
    }

    @Test
    fun `sentio freeform bounds stay inside landscape laptop screen`() {
        for (i in 0..6) {
            val r = SentioFreeformLauncher.computeSentioBounds(i, screenWidth = 2400, screenHeight = 1080)
            assertTrue(r.x >= 0 && r.y >= 0)
            assertTrue(r.right <= 2400)
            assertTrue(r.bottom <= 1080)
            assertTrue(r.width >= 480 && r.height >= 300)
        }
    }
}

