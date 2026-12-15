package com.simpc.app.input

/**
 * Thread-safe multi-touch pointer pool enforcing Android InputDispatcher invariants:
 * - Unique pointerIds (0..9) per concurrent virtual or physical touch slot
 * - Constant downTimeMs across the lifetime of an overlapping multi-touch gesture
 * - Proper ACTION_DOWN / ACTION_POINTER_DOWN / ACTION_MOVE / ACTION_POINTER_UP / ACTION_UP transitions
 * - Coordinates clamped strictly within [0, displayWidth - 1] x [0, displayHeight - 1]
 */
class VirtualTouchSynthesizer(
    private val dispatcher: TouchFrameDispatcher,
    private val clock: MonotonicClock = MonotonicClock { System.nanoTime() / 1_000_000L }
) {
    private data class ActiveSlot(
        val slotKey: String,
        val pointerId: Int,
        var x: Float,
        var y: Float
    )

    private var displayId: Int = -1
    private var displayWidth: Int = 1280
    private var displayHeight: Int = 720

    private val slots = LinkedHashMap<String, ActiveSlot>()
    private var gestureDownTimeMs: Long = 0L

    @Synchronized
    fun configureTarget(displayId: Int, width: Int, height: Int) {
        if (this.displayId != displayId && slots.isNotEmpty()) {
            releaseAll()
        }
        this.displayId = displayId
        this.displayWidth = width.coerceAtLeast(1)
        this.displayHeight = height.coerceAtLeast(1)
    }

    @Synchronized
    fun activeSlotCount(): Int = slots.size

    @Synchronized
    fun isSlotActive(slotKey: String): Boolean = slots.containsKey(slotKey)

    @Synchronized
    fun pointerDown(slotKey: String, x: Float, y: Float): Boolean {
        if (displayId < 0) return false
        val cx = clampX(x)
        val cy = clampY(y)

        if (slots.containsKey(slotKey)) {
            return pointerMove(slotKey, cx, cy)
        }

        val pointerId = allocatePointerId() ?: return false
        val now = clock.uptimeMillis()
        val wasEmpty = slots.isEmpty()
        if (wasEmpty) {
            gestureDownTimeMs = now
        }

        val newSlot = ActiveSlot(slotKey, pointerId, cx, cy)
        slots[slotKey] = newSlot

        val ordered = orderedSlots()
        val actionIndex = ordered.indexOfFirst { it.pointerId == pointerId }
        val action = if (wasEmpty) TouchAction.DOWN else TouchAction.POINTER_DOWN

        return emit(action, actionIndex, now, ordered)
    }

    @Synchronized
    fun pointerMove(slotKey: String, x: Float, y: Float): Boolean {
        if (displayId < 0) return false
        val slot = slots[slotKey] ?: return false
        slot.x = clampX(x)
        slot.y = clampY(y)
        val now = clock.uptimeMillis()
        return emit(TouchAction.MOVE, 0, now, orderedSlots())
    }

    @Synchronized
    fun pointerUp(slotKey: String): Boolean {
        if (displayId < 0) return false
        if (!slots.containsKey(slotKey)) return false

        val orderedBeforeRemoval = orderedSlots()
        val actionIndex = orderedBeforeRemoval.indexOfFirst { it.slotKey == slotKey }
        val isLast = orderedBeforeRemoval.size == 1
        val now = clock.uptimeMillis()
        val action = if (isLast) TouchAction.UP else TouchAction.POINTER_UP

        val dispatched = emit(action, actionIndex, now, orderedBeforeRemoval)
        slots.remove(slotKey)
        if (slots.isEmpty()) {
            gestureDownTimeMs = 0L
        }
        return dispatched
    }

    @Synchronized
    fun releaseSlotsByPrefix(prefix: String) {
        val keys = slots.keys.filter { it.startsWith(prefix) }
        for (key in keys) {
            pointerUp(key)
        }
    }

    @Synchronized
    fun releaseAll() {
        val keys = slots.keys.toList()
        for (key in keys) {
            pointerUp(key)
        }
        slots.clear()
        gestureDownTimeMs = 0L
    }

    private fun orderedSlots(): List<ActiveSlot> = slots.values.sortedBy { it.pointerId }

    private fun allocatePointerId(): Int? {
        val used = slots.values.mapTo(HashSet()) { it.pointerId }
        for (id in 0 until MAX_POINTERS) {
            if (id !in used) return id
        }
        return null
    }

    private fun clampX(x: Float): Float = x.coerceIn(0f, (displayWidth - 1).coerceAtLeast(0).toFloat())

    private fun clampY(y: Float): Float = y.coerceIn(0f, (displayHeight - 1).coerceAtLeast(0).toFloat())

    private fun emit(
        action: TouchAction,
        actionIndex: Int,
        eventTimeMs: Long,
        ordered: List<ActiveSlot>
    ): Boolean {
        val frame = TouchFrame(
            displayId = displayId,
            action = action,
            actionIndex = actionIndex,
            downTimeMs = gestureDownTimeMs,
            eventTimeMs = eventTimeMs,
            pointers = ordered.map { TouchPointer(it.pointerId, it.x, it.y) }
        )
        return dispatcher.dispatch(frame)
    }

    companion object {
        const val MAX_POINTERS = 10
    }
}

