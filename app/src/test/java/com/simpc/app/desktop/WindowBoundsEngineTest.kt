package com.simpc.app.desktop

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class WindowBoundsEngineTest {

    @Test
    fun hitTestDetectsAll8EdgesAndCornersAndInterior() {
        val w = 800f
        val h = 600f
        val edge = 16f

        assertEquals(ResizeHandle.TOP_LEFT, WindowBoundsEngine.hitTestHandle(5f, 5f, w, h, edge))
        assertEquals(ResizeHandle.TOP_RIGHT, WindowBoundsEngine.hitTestHandle(795f, 10f, w, h, edge))
        assertEquals(ResizeHandle.BOTTOM_LEFT, WindowBoundsEngine.hitTestHandle(10f, 595f, w, h, edge))
        assertEquals(ResizeHandle.BOTTOM_RIGHT, WindowBoundsEngine.hitTestHandle(790f, 590f, w, h, edge))
        assertEquals(ResizeHandle.LEFT, WindowBoundsEngine.hitTestHandle(8f, 300f, w, h, edge))
        assertEquals(ResizeHandle.RIGHT, WindowBoundsEngine.hitTestHandle(792f, 300f, w, h, edge))
        assertEquals(ResizeHandle.TOP, WindowBoundsEngine.hitTestHandle(400f, 6f, w, h, edge))
        assertEquals(ResizeHandle.BOTTOM, WindowBoundsEngine.hitTestHandle(400f, 594f, w, h, edge))
        assertEquals(ResizeHandle.NONE, WindowBoundsEngine.hitTestHandle(400f, 300f, w, h, edge))
    }

    @Test
    fun resizeRightAndBottomExpandsAndShrinksWithinConstraints() {
        val start = WindowRect(x = 100, y = 100, width = 600, height = 400)

        // Expand bottom-right corner by (+200, +150)
        val expanded = WindowBoundsEngine.applyResize(
            start = start,
            handle = ResizeHandle.BOTTOM_RIGHT,
            dx = 200,
            dy = 150,
            minWidth = 320,
            minHeight = 220,
            desktopWidth = 1920,
            desktopHeight = 1000
        )
        assertEquals(WindowRect(100, 100, 800, 550), expanded)

        // Shrink aggressively past minimum -> clamps cleanly to minWidth x minHeight
        val shrunk = WindowBoundsEngine.applyResize(
            start = start,
            handle = ResizeHandle.BOTTOM_RIGHT,
            dx = -500,
            dy = -500,
            minWidth = 320,
            minHeight = 220,
            desktopWidth = 1920,
            desktopHeight = 1000
        )
        assertEquals(320, shrunk.width)
        assertEquals(220, shrunk.height)
    }

    @Test
    fun resizeTopLeftKeepsBottomRightAnchorFixed() {
        val start = WindowRect(x = 300, y = 200, width = 600, height = 400) // right=900, bottom=600
        val resized = WindowBoundsEngine.applyResize(
            start = start,
            handle = ResizeHandle.TOP_LEFT,
            dx = -100,
            dy = -50,
            minWidth = 320,
            minHeight = 220,
            desktopWidth = 1920,
            desktopHeight = 1000
        )
        assertEquals(200, resized.x)
        assertEquals(150, resized.y)
        assertEquals(900, resized.right)
        assertEquals(600, resized.bottom)
    }

    @Test
    fun moveAndSnapGridStayInsideDesktopBounds() {
        val start = WindowRect(200, 100, 600, 400)
        val moved = WindowBoundsEngine.applyMove(start, dx = 0, dy = -500, desktopWidth = 1920, desktopHeight = 1000)
        assertEquals(0, moved.y) // Titlebar never vanishes above top edge

        val grid4 = WindowBoundsEngine.computeSnapGrid(4, 1920, 1000, gapPx = 8)
        assertEquals(4, grid4.size)
        for (r in grid4) {
            assertTrue(r.x >= 0 && r.y >= 0)
            assertTrue(r.right <= 1920 && r.bottom <= 1000)
        }
    }
}

