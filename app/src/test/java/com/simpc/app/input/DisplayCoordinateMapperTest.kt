package com.simpc.app.input

import android.view.Surface
import org.junit.Assert.assertEquals
import org.junit.Test

class DisplayCoordinateMapperTest {

    @Test
    fun rotation0MapsLinearlyAndClampsBounds() {
        val center = DisplayCoordinateMapper.mapViewToDisplay(
            viewX = 500f,
            viewY = 250f,
            viewWidth = 1000f,
            viewHeight = 500f,
            displayWidth = 2000,
            displayHeight = 1000,
            displayRotation = Surface.ROTATION_0
        )
        assertEquals(1000f, center.x, 0.01f)
        assertEquals(500f, center.y, 0.01f)

        val edge = DisplayCoordinateMapper.mapViewToDisplay(
            viewX = 1200f,
            viewY = -10f,
            viewWidth = 1000f,
            viewHeight = 500f,
            displayWidth = 800,
            displayHeight = 600,
            displayRotation = Surface.ROTATION_0
        )
        assertEquals(799f, edge.x, 0.01f)
        assertEquals(0f, edge.y, 0.01f)
    }

    @Test
    fun rotation90And270SwapAndInvertAxesCorrectly() {
        // Top-right corner of view (nx=1, ny=0) under ROTATION_90 -> (0, 0)
        val r90TopRight = DisplayCoordinateMapper.mapViewToDisplay(
            viewX = 100f,
            viewY = 0f,
            viewWidth = 100f,
            viewHeight = 200f,
            displayWidth = 1280,
            displayHeight = 720,
            displayRotation = Surface.ROTATION_90
        )
        assertEquals(0f, r90TopRight.x, 0.01f)
        assertEquals(0f, r90TopRight.y, 0.01f)

        // Bottom-right corner (nx=1, ny=1) under ROTATION_90 -> (maxX, 0)
        val r90BottomRight = DisplayCoordinateMapper.mapViewToDisplay(
            viewX = 100f,
            viewY = 200f,
            viewWidth = 100f,
            viewHeight = 200f,
            displayWidth = 1280,
            displayHeight = 720,
            displayRotation = Surface.ROTATION_90
        )
        assertEquals(1279f, r90BottomRight.x, 0.01f)
        assertEquals(0f, r90BottomRight.y, 0.01f)

        // Top-left corner (nx=0, ny=0) under ROTATION_270 -> (maxX, 0)
        val r270TopLeft = DisplayCoordinateMapper.mapViewToDisplay(
            viewX = 0f,
            viewY = 0f,
            viewWidth = 100f,
            viewHeight = 200f,
            displayWidth = 1280,
            displayHeight = 720,
            displayRotation = Surface.ROTATION_270
        )
        assertEquals(1279f, r270TopLeft.x, 0.01f)
        assertEquals(0f, r270TopLeft.y, 0.01f)
    }

    @Test
    fun rotation180InvertsBothAxes() {
        val pt = DisplayCoordinateMapper.mapViewToDisplay(
            viewX = 25f,
            viewY = 50f,
            viewWidth = 100f,
            viewHeight = 200f,
            displayWidth = 1000,
            displayHeight = 1000,
            displayRotation = Surface.ROTATION_180
        )
        assertEquals(750f, pt.x, 0.01f)
        assertEquals(750f, pt.y, 0.01f)
    }
}

