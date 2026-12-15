package com.simpc.app.input

enum class TouchAction {
    DOWN,
    POINTER_DOWN,
    MOVE,
    POINTER_UP,
    UP,
    CANCEL
}

data class TouchPointer(
    val pointerId: Int,
    val x: Float,
    val y: Float
)

data class TouchFrame(
    val displayId: Int,
    val action: TouchAction,
    val actionIndex: Int,
    val downTimeMs: Long,
    val eventTimeMs: Long,
    val pointers: List<TouchPointer>
)

fun interface TouchFrameDispatcher {
    fun dispatch(frame: TouchFrame): Boolean
}

fun interface MonotonicClock {
    fun uptimeMillis(): Long
}

