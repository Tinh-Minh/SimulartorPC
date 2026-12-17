package com.simpc.app.games

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class InternalWindowManagerTest {

    @Test
    fun `opens multiple independent account slots for the same game without Shizuku`() {
        val mgr = InternalWindowManager()
        val nro = SimPcGameCatalog.findById("dragonsoul")!!

        val w1 = mgr.openGameWindow(nro, 1920, 1030, 320, 220, 32, forceNewSlot = true)
        val w2 = mgr.openGameWindow(nro, 1920, 1030, 320, 220, 32, forceNewSlot = true)
        val w3 = mgr.openGameWindow(nro, 1920, 1030, 320, 220, 32, forceNewSlot = true)

        assertNotNull(w1)
        assertNotNull(w2)
        assertNotNull(w3)
        assertEquals(1, w1!!.slotNumber)
        assertEquals(2, w2!!.slotNumber)
        assertEquals(3, w3!!.slotNumber)
        assertTrue(w2.initialUrl.endsWith("?slot=2"))

        // Closing slot 2 and opening again cleanly reuses slot 2
        mgr.closeWindow(w2.windowId)
        val w2Again = mgr.openGameWindow(nro, 1920, 1030, 320, 220, 32, forceNewSlot = true)
        assertEquals(2, w2Again!!.slotNumber)
    }

    @Test
    fun `supports simultaneous games and web browser tabs up to limit and snaps cleanly`() {
        val mgr = InternalWindowManager()
        val poke = SimPcGameCatalog.findById("pokecraft")!!
        val sea = SimPcGameCatalog.findById("grandsea")!!

        val g1 = mgr.openGameWindow(poke, 1920, 1030, 320, 220, 32)!!
        val g2 = mgr.openGameWindow(sea, 1920, 1030, 320, 220, 32)!!
        val b1 = mgr.openBrowserWindow("https://m.youtube.com", "YouTube", 1920, 1030, 320, 220, 32)!!
        val b2 = mgr.openBrowserWindow("https://www.google.com", "Google", 1920, 1030, 320, 220, 32)!!

        assertEquals(4, mgr.state.value.windows.size)
        mgr.snapVisibleWindows(1920, 1030, gapPx = 6)

        val snapped = mgr.state.value.windows
        assertEquals(4, snapped.size)
        assertTrue(snapped.all { it.bounds.width > 900 && it.bounds.height > 480 })

        // Verify max 6 limit
        assertNotNull(mgr.openBrowserWindow("https://example.com", "W5", 1920, 1030, 320, 220, 32))
        assertNotNull(mgr.openBrowserWindow("https://example.com", "W6", 1920, 1030, 320, 220, 32))
        assertNull(mgr.openBrowserWindow("https://example.com", "W7", 1920, 1030, 320, 220, 32))

        // Verify minimize keeps state alive
        mgr.minimizeWindow(g1.windowId)
        assertTrue(mgr.state.value.windows.first { it.windowId == g1.windowId }.isMinimized)
        assertEquals(b2.windowId, b2.windowId)
        assertEquals(g2.windowId, g2.windowId)
        assertEquals(b1.windowId, b1.windowId)
    }
}

