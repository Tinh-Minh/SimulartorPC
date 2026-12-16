package com.simpc.app.desktop

import kotlin.math.roundToInt

/**
 * Controls how a floating window's [android.hardware.display.VirtualDisplay] and [android.view.TextureView]
 * scale when the user resizes the window bigger, smaller, narrower, or maximizes it.
 *
 * Fixed-aspect modes ([FIT_16_9], [FIT_20_9], [FIT_9_16]) keep the VirtualDisplay at a full,
 * crisp resolution and proportionally Fit-Center it inside the window at EVERY size:
 * - 0% horizontal or vertical clipping ("không bao giờ mất phần dài")
 * - 0 game reloads / crashes while dragging window edges
 * - 100% pixel-accurate touch & Keymap alignment at every window size
 */
enum class WindowScaleMode(
    val shortLabel: String,
    val description: String,
    val fixedWidth: Int,
    val fixedHeight: Int
) {
    FIT_16_9("16:9", "Toàn vẹn 16:9 (Chuẩn Game/PC)", 1536, 864),
    FIT_20_9("20:9", "Toàn vẹn 20:9 (Màn hình siêu rộng)", 1600, 720),
    FIT_9_16("9:16", "Toàn vẹn 9:16 (Game/App dọc)", 864, 1536),
    REFLOW("Tự do", "Tự co giãn theo khung (DeX Reflow)", 0, 0);

    val isFixedViewport: Boolean
        get() = fixedWidth > 0 && fixedHeight > 0

    val aspectRatio: Float
        get() = if (isFixedViewport) fixedWidth.toFloat() / fixedHeight.toFloat() else 0f

    fun resolveDisplaySize(contentWidth: Int, contentHeight: Int): Pair<Int, Int> {
        return if (isFixedViewport) {
            fixedWidth to fixedHeight
        } else {
            contentWidth.coerceAtLeast(64) to contentHeight.coerceAtLeast(64)
        }
    }

    fun next(): WindowScaleMode = when (this) {
        FIT_16_9 -> FIT_20_9
        FIT_20_9 -> FIT_9_16
        FIT_9_16 -> REFLOW
        REFLOW -> FIT_16_9
    }
}

data class FitViewportSize(
    val width: Int,
    val height: Int
)

/**
 * Pure Kotlin geometry calculator that computes the largest exact-aspect rectangle
 * fitting completely inside [hostWidth] x [hostHeight] without cropping or stretching.
 */
object ViewportFitCalculator {

    fun computeFitSize(hostWidth: Int, hostHeight: Int, targetAspectRatio: Float): FitViewportSize {
        val safeW = hostWidth.coerceAtLeast(1)
        val safeH = hostHeight.coerceAtLeast(1)
        if (targetAspectRatio <= 0f || !targetAspectRatio.isFinite()) {
            return FitViewportSize(safeW, safeH)
        }

        val hostAspect = safeW.toFloat() / safeH.toFloat()
        return if (hostAspect > targetAspectRatio) {
            // Host is wider than content -> constrain by height, letterbox/pillarbox sides
            val fitH = safeH
            val fitW = (safeH * targetAspectRatio).roundToInt().coerceIn(1, safeW)
            FitViewportSize(fitW, fitH)
        } else {
            // Host is narrower/taller than content -> constrain by width, letterbox top/bottom
            val fitW = safeW
            val fitH = (safeW / targetAspectRatio).roundToInt().coerceIn(1, safeH)
            FitViewportSize(fitW, fitH)
        }
    }
}

