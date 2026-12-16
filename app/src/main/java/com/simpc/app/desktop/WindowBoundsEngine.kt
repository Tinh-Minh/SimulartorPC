package com.simpc.app.desktop

/**
 * Resize edges and corners for PC-style floating windows (all 8 directions + interior).
 */
enum class ResizeHandle {
    NONE,
    LEFT,
    RIGHT,
    TOP,
    BOTTOM,
    TOP_LEFT,
    TOP_RIGHT,
    BOTTOM_LEFT,
    BOTTOM_RIGHT
}

data class WindowRect(
    val x: Int,
    val y: Int,
    val width: Int,
    val height: Int
) {
    val right: Int get() = x + width
    val bottom: Int get() = y + height
}

/**
 * Pure Kotlin geometry engine for PC-style floating window hit-testing, moving,
 * 8-edge/corner free resizing, cascading new windows, and snap arrangements.
 */
object WindowBoundsEngine {

    /**
     * Detects which edge or corner (if any) a pointer at local (localX, localY) is touching/hovering.
     * Corners have slightly larger hit zones so diagonal resizing feels effortless with mouse or finger.
     */
    fun hitTestHandle(
        localX: Float,
        localY: Float,
        width: Float,
        height: Float,
        edgePx: Float,
        cornerPx: Float = edgePx * 1.8f
    ): ResizeHandle {
        if (width <= 0f || height <= 0f) return ResizeHandle.NONE

        val nearLeftCorner = localX <= cornerPx
        val nearRightCorner = localX >= width - cornerPx
        val nearTopCorner = localY <= cornerPx
        val nearBottomCorner = localY >= height - cornerPx

        if (nearLeftCorner && nearTopCorner) return ResizeHandle.TOP_LEFT
        if (nearRightCorner && nearTopCorner) return ResizeHandle.TOP_RIGHT
        if (nearLeftCorner && nearBottomCorner) return ResizeHandle.BOTTOM_LEFT
        if (nearRightCorner && nearBottomCorner) return ResizeHandle.BOTTOM_RIGHT

        val onLeft = localX <= edgePx
        val onRight = localX >= width - edgePx
        val onTop = localY <= edgePx
        val onBottom = localY >= height - edgePx

        return when {
            onLeft -> ResizeHandle.LEFT
            onRight -> ResizeHandle.RIGHT
            onTop -> ResizeHandle.TOP
            onBottom -> ResizeHandle.BOTTOM
            else -> ResizeHandle.NONE
        }
    }

    /**
     * Computes new window bounds after dragging [handle] by (dx, dy) from [start],
     * enforcing [minWidth]/[minHeight] and staying strictly inside [desktopWidth] x [desktopHeight].
     */
    fun applyResize(
        start: WindowRect,
        handle: ResizeHandle,
        dx: Int,
        dy: Int,
        minWidth: Int,
        minHeight: Int,
        desktopWidth: Int,
        desktopHeight: Int
    ): WindowRect {
        val safeMaxW = desktopWidth.coerceAtLeast(minWidth)
        val safeMaxH = desktopHeight.coerceAtLeast(minHeight)

        var left = start.x
        var top = start.y
        var right = start.right
        var bottom = start.bottom

        when (handle) {
            ResizeHandle.LEFT, ResizeHandle.TOP_LEFT, ResizeHandle.BOTTOM_LEFT -> {
                val maxLeft = right - minWidth
                left = (start.x + dx).coerceIn(0, maxLeft)
            }
            ResizeHandle.RIGHT, ResizeHandle.TOP_RIGHT, ResizeHandle.BOTTOM_RIGHT -> {
                val minRight = left + minWidth
                right = (start.right + dx).coerceIn(minRight, safeMaxW)
            }
            else -> Unit
        }

        when (handle) {
            ResizeHandle.TOP, ResizeHandle.TOP_LEFT, ResizeHandle.TOP_RIGHT -> {
                val maxTop = bottom - minHeight
                top = (start.y + dy).coerceIn(0, maxTop)
            }
            ResizeHandle.BOTTOM, ResizeHandle.BOTTOM_LEFT, ResizeHandle.BOTTOM_RIGHT -> {
                val minBottom = top + minHeight
                bottom = (start.bottom + dy).coerceIn(minBottom, safeMaxH)
            }
            else -> Unit
        }

        return WindowRect(
            x = left,
            y = top,
            width = (right - left).coerceIn(minWidth, safeMaxW),
            height = (bottom - top).coerceIn(minHeight, safeMaxH)
        )
    }

    /**
     * Moves a window while keeping the titlebar reachable inside the desktop workspace.
     */
    fun applyMove(
        start: WindowRect,
        dx: Int,
        dy: Int,
        desktopWidth: Int,
        desktopHeight: Int,
        minVisibleEdgePx: Int = 96
    ): WindowRect {
        val minX = -(start.width - minVisibleEdgePx).coerceAtLeast(0)
        val maxX = (desktopWidth - minVisibleEdgePx).coerceAtLeast(0)
        val maxY = (desktopHeight - minVisibleEdgePx).coerceAtLeast(0)
        return start.copy(
            x = (start.x + dx).coerceIn(minX, maxX),
            y = (start.y + dy).coerceIn(0, maxY)
        )
    }

    /**
     * Generates a clean default cascaded window rectangle for a newly opened app.
     * When [preferredContentAspect] > 0 (e.g. 16:9 / 20:9 / 9:16), matches the inner content
     * area exactly to that aspect ratio so newly opened windows have zero black bars!
     */
    fun defaultCascadedRect(
        openIndex: Int,
        desktopWidth: Int,
        desktopHeight: Int,
        minWidth: Int,
        minHeight: Int,
        cascadeStepPx: Int,
        preferredContentAspect: Float = 0f,
        chromeHeightPx: Int = 0,
        chromeWidthPx: Int = 0
    ): WindowRect {
        val maxW = desktopWidth.coerceAtLeast(minWidth)
        val maxH = desktopHeight.coerceAtLeast(minHeight)

        val (w, h) = if (preferredContentAspect > 0f && preferredContentAspect.isFinite()) {
            val availContentW = (desktopWidth * 0.68f - chromeWidthPx).toInt().coerceAtLeast(64)
            val availContentH = (desktopHeight * 0.80f - chromeHeightPx).toInt().coerceAtLeast(64)
            val fit = ViewportFitCalculator.computeFitSize(availContentW, availContentH, preferredContentAspect)
            Pair(
                (fit.width + chromeWidthPx).coerceIn(minWidth, maxW),
                (fit.height + chromeHeightPx).coerceIn(minHeight, maxH)
            )
        } else {
            Pair(
                (desktopWidth * 0.62f).toInt().coerceIn(minWidth, maxW),
                (desktopHeight * 0.76f).toInt().coerceIn(minHeight, maxH)
            )
        }

        val baseX = ((desktopWidth - w) / 2).coerceAtLeast(0)
        val baseY = ((desktopHeight - h) / 2).coerceAtLeast(0)

        val slot = openIndex % 5
        val offset = (slot - 1) * cascadeStepPx
        val x = (baseX + offset).coerceIn(0, (desktopWidth - w).coerceAtLeast(0))
        val y = (baseY + offset).coerceIn(0, (desktopHeight - h).coerceAtLeast(0))
        return WindowRect(x = x, y = y, width = w, height = h)
    }

    /**
     * Computes clean tiled rectangles when user clicks Quick Snap (Split Left/Right or 2x2 Grid).
     */
    fun computeSnapGrid(
        count: Int,
        desktopWidth: Int,
        desktopHeight: Int,
        gapPx: Int = 6
    ): List<WindowRect> {
        if (count <= 0 || desktopWidth <= 0 || desktopHeight <= 0) return emptyList()
        return when (count) {
            1 -> listOf(WindowRect(0, 0, desktopWidth, desktopHeight))
            2 -> {
                val halfW = (desktopWidth - gapPx) / 2
                listOf(
                    WindowRect(0, 0, halfW, desktopHeight),
                    WindowRect(halfW + gapPx, 0, desktopWidth - halfW - gapPx, desktopHeight)
                )
            }
            3 -> {
                val leftW = (desktopWidth * 0.56f).toInt()
                val rightX = leftW + gapPx
                val rightW = desktopWidth - rightX
                val halfH = (desktopHeight - gapPx) / 2
                listOf(
                    WindowRect(0, 0, leftW, desktopHeight),
                    WindowRect(rightX, 0, rightW, halfH),
                    WindowRect(rightX, halfH + gapPx, rightW, desktopHeight - halfH - gapPx)
                )
            }
            else -> {
                val cols = if (count <= 4) 2 else 3
                val rows = (count + cols - 1) / cols
                val cellW = (desktopWidth - gapPx * (cols - 1)) / cols
                val cellH = (desktopHeight - gapPx * (rows - 1)) / rows
                List(count) { i ->
                    val c = i % cols
                    val r = i / cols
                    WindowRect(
                        x = c * (cellW + gapPx),
                        y = r * (cellH + gapPx),
                        width = if (c == cols - 1) desktopWidth - c * (cellW + gapPx) else cellW,
                        height = if (r == rows - 1) desktopHeight - r * (cellH + gapPx) else cellH
                    )
                }
            }
        }
    }
}

