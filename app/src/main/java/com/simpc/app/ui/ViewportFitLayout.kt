package com.simpc.app.ui

import android.content.Context
import android.util.AttributeSet
import android.widget.FrameLayout
import com.simpc.app.desktop.ViewportFitCalculator

/**
 * A zero-jitter [FrameLayout] wrapper for a floating window's TextureView + KeymapOverlayView.
 *
 * When [aspectRatio] > 0 (e.g. 16:9, 20:9, 9:16), measures itself to the largest exact-aspect
 * rectangle that fits completely inside its parent in the SAME layout pass — guaranteeing
 * 0% cropping ("không mất phần dài"), 0 stretching, and 1:1 Keymap/touch alignment at every size.
 *
 * When [aspectRatio] <= 0 (DeX Reflow mode), behaves identically to a normal match_parent FrameLayout.
 */
class ViewportFitLayout @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : FrameLayout(context, attrs, defStyleAttr) {

    var aspectRatio: Float = 0f
        set(value) {
            if (field != value) {
                field = value
                requestLayout()
            }
        }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val ratio = aspectRatio
        val availW = MeasureSpec.getSize(widthMeasureSpec)
        val availH = MeasureSpec.getSize(heightMeasureSpec)

        if (ratio > 0f && availW > 0 && availH > 0) {
            val fit = ViewportFitCalculator.computeFitSize(availW, availH, ratio)
            super.onMeasure(
                MeasureSpec.makeMeasureSpec(fit.width, MeasureSpec.EXACTLY),
                MeasureSpec.makeMeasureSpec(fit.height, MeasureSpec.EXACTLY)
            )
        } else {
            super.onMeasure(widthMeasureSpec, heightMeasureSpec)
        }
    }
}

