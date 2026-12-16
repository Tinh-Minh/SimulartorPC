package com.simpc.app.desktop

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

class ViewportFitCalculatorTest {

    @Test
    fun `16 by 9 game fits completely inside narrow tall window without clipping`() {
        // User shrinks window narrow/tall (e.g. half-width 2H split or dragged narrow)
        val fit = ViewportFitCalculator.computeFitSize(
            hostWidth = 420,
            hostHeight = 760,
            targetAspectRatio = WindowScaleMode.FIT_16_9.aspectRatio
        )
        assertEquals(420, fit.width)
        assertEquals(236, fit.height)
        assertTrue(fit.width <= 420 && fit.height <= 760)
        assertTrue(abs((fit.width.toFloat() / fit.height) - (16f / 9f)) < 0.02f)
    }

    @Test
    fun `16 by 9 game fits completely inside ultrawide short window without clipping`() {
        val fit = ViewportFitCalculator.computeFitSize(
            hostWidth = 1600,
            hostHeight = 450,
            targetAspectRatio = WindowScaleMode.FIT_16_9.aspectRatio
        )
        assertEquals(800, fit.width)
        assertEquals(450, fit.height)
    }

    @Test
    fun `20 by 9 ultrawide game preserves full width when shrunk tiny`() {
        val fit = ViewportFitCalculator.computeFitSize(
            hostWidth = 360,
            hostHeight = 280,
            targetAspectRatio = WindowScaleMode.FIT_20_9.aspectRatio
        )
        assertEquals(360, fit.width)
        assertEquals(162, fit.height)
        assertEquals(1600 to 720, WindowScaleMode.FIT_20_9.resolveDisplaySize(360, 280))
    }

    @Test
    fun `9 by 16 portrait app fits cleanly inside wide landscape window`() {
        val fit = ViewportFitCalculator.computeFitSize(
            hostWidth = 1200,
            hostHeight = 640,
            targetAspectRatio = WindowScaleMode.FIT_9_16.aspectRatio
        )
        assertEquals(360, fit.width)
        assertEquals(640, fit.height)
    }

    @Test
    fun `reflow mode fills entire host dimensions unchanged`() {
        val fit = ViewportFitCalculator.computeFitSize(
            hostWidth = 537,
            hostHeight = 419,
            targetAspectRatio = WindowScaleMode.REFLOW.aspectRatio
        )
        assertEquals(537, fit.width)
        assertEquals(419, fit.height)
        assertEquals(537 to 419, WindowScaleMode.REFLOW.resolveDisplaySize(537, 419))
    }

    @Test
    fun `all fixed viewport dimensions are exact multiples of 16`() {
        for (mode in WindowScaleMode.entries) {
            if (mode.isFixedViewport) {
                assertEquals(0, mode.fixedWidth % 16)
                assertEquals(0, mode.fixedHeight % 16)
            }
        }
    }
}

