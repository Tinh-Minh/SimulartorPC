package com.simpc.app.input

import android.view.InputDevice
import android.view.MotionEvent
import com.simpc.app.shizuku.ISimPcShellService

/**
 * Converts pure [TouchFrame] instances into Android [MotionEvent]s and sends them over Binder
 * to [ISimPcShellService.injectMotionEvent] targeting the tile's exact displayId.
 */
class AndroidTouchDispatcher(
    private val serviceProvider: () -> ISimPcShellService?
) : TouchFrameDispatcher {

    override fun dispatch(frame: TouchFrame): Boolean {
        val service = serviceProvider() ?: return false
        if (frame.displayId < 0 || frame.pointers.isEmpty()) return false

        val count = frame.pointers.size
        val props = Array(count) { i ->
            MotionEvent.PointerProperties().apply {
                id = frame.pointers[i].pointerId
                toolType = MotionEvent.TOOL_TYPE_FINGER
            }
        }
        val coords = Array(count) { i ->
            MotionEvent.PointerCoords().apply {
                x = frame.pointers[i].x
                y = frame.pointers[i].y
                pressure = 1.0f
                size = 0.08f
            }
        }

        val maskedAction = when (frame.action) {
            TouchAction.DOWN -> MotionEvent.ACTION_DOWN
            TouchAction.UP -> MotionEvent.ACTION_UP
            TouchAction.MOVE -> MotionEvent.ACTION_MOVE
            TouchAction.CANCEL -> MotionEvent.ACTION_CANCEL
            TouchAction.POINTER_DOWN ->
                MotionEvent.ACTION_POINTER_DOWN or (frame.actionIndex shl MotionEvent.ACTION_POINTER_INDEX_SHIFT)
            TouchAction.POINTER_UP ->
                MotionEvent.ACTION_POINTER_UP or (frame.actionIndex shl MotionEvent.ACTION_POINTER_INDEX_SHIFT)
        }

        val event = MotionEvent.obtain(
            frame.downTimeMs,
            frame.eventTimeMs,
            maskedAction,
            count,
            props,
            coords,
            0,
            0,
            1.0f,
            1.0f,
            0,
            0,
            InputDevice.SOURCE_TOUCHSCREEN,
            0
        )

        return try {
            service.injectMotionEvent(event, frame.displayId)
        } catch (_: Throwable) {
            false
        } finally {
            event.recycle()
        }
    }
}

