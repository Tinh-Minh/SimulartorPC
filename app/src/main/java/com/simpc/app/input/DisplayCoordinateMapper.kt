package com.simpc.app.input

import android.view.Surface

data class DisplayPoint(val x: Float, val y: Float)

/**
 * Maps touch coordinates from a host View (SurfaceView of size viewWidth x viewHeight)
 * to the exact logical coordinate space of a target VirtualDisplay, accounting for
 * scaling and any active Display rotation (ROTATION_0 / 90 / 180 / 270).
 */
object DisplayCoordinateMapper {

    fun mapViewToDisplay(
        viewX: Float,
        viewY: Float,
        viewWidth: Float,
        viewHeight: Float,
        displayWidth: Int,
        displayHeight: Int,
        displayRotation: Int = Surface.ROTATION_0
    ): DisplayPoint {
        val vw = viewWidth.coerceAtLeast(1f)
        val vh = viewHeight.coerceAtLeast(1f)
        val dw = displayWidth.coerceAtLeast(1).toFloat()
        val dh = displayHeight.coerceAtLeast(1).toFloat()

        val nx = (viewX / vw).coerceIn(0f, 1f)
        val ny = (viewY / vh).coerceIn(0f, 1f)

        val (rawX, rawY) = when (displayRotation) {
            Surface.ROTATION_90 -> Pair(ny * dw, (1f - nx) * dh)
            Surface.ROTATION_180 -> Pair((1f - nx) * dw, (1f - ny) * dh)
            Surface.ROTATION_270 -> Pair((1f - ny) * dw, nx * dh)
            else -> Pair(nx * dw, ny * dh)
        }

        return DisplayPoint(
            x = rawX.coerceIn(0f, (dw - 1f).coerceAtLeast(0f)),
            y = rawY.coerceIn(0f, (dh - 1f).coerceAtLeast(0f))
        )
    }
}

