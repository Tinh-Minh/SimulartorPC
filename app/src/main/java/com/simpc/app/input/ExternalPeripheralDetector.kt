package com.simpc.app.input

import android.content.Context
import android.hardware.input.InputManager
import android.os.Handler
import android.os.Looper
import android.view.InputDevice
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

data class PeripheralStatus(
    val hasExternalKeyboard: Boolean = false,
    val hasExternalMouse: Boolean = false,
    val deviceSummary: String = ""
) {
    val hasAnyExternal: Boolean get() = hasExternalKeyboard || hasExternalMouse
    val hasBoth: Boolean get() = hasExternalKeyboard && hasExternalMouse
}

/**
 * Monitors USB Hub / Bluetooth external keyboards and mice in real time via Android's [InputManager].
 */
class ExternalPeripheralDetector(context: Context) : InputManager.InputDeviceListener {

    private val inputManager = context.getSystemService(Context.INPUT_SERVICE) as InputManager
    private val mainHandler = Handler(Looper.getMainLooper())

    private val _status = MutableStateFlow(scanDevices())
    val status: StateFlow<PeripheralStatus> = _status.asStateFlow()

    var onPeripheralConnected: ((PeripheralStatus) -> Unit)? = null

    fun register() {
        inputManager.registerInputDeviceListener(this, mainHandler)
        _status.value = scanDevices()
    }

    fun unregister() {
        inputManager.unregisterInputDeviceListener(this)
    }

    override fun onInputDeviceAdded(deviceId: Int) {
        val prev = _status.value
        val next = scanDevices()
        _status.value = next
        if ((next.hasExternalKeyboard && !prev.hasExternalKeyboard) ||
            (next.hasExternalMouse && !prev.hasExternalMouse)
        ) {
            onPeripheralConnected?.invoke(next)
        }
    }

    override fun onInputDeviceRemoved(deviceId: Int) {
        _status.value = scanDevices()
    }

    override fun onInputDeviceChanged(deviceId: Int) {
        _status.value = scanDevices()
    }

    fun scanDevices(): PeripheralStatus {
        var hasKb = false
        var hasMouse = false
        val names = mutableListOf<String>()

        for (id in inputManager.inputDeviceIds) {
            val dev = inputManager.getInputDevice(id) ?: continue
            if (dev.isVirtual) continue
            val sources = dev.sources
            val nameLower = dev.name.lowercase()
            // Ignore built-in side buttons / fingerprint sensors reported as non-alphabetic keyboards
            val isRealKeyboard = (sources and InputDevice.SOURCE_KEYBOARD) == InputDevice.SOURCE_KEYBOARD &&
                dev.keyboardType == InputDevice.KEYBOARD_TYPE_ALPHABETIC &&
                !nameLower.contains("gpio") && !nameLower.contains("fingerprint")
            val isRealMouse = ((sources and InputDevice.SOURCE_MOUSE) == InputDevice.SOURCE_MOUSE ||
                (sources and InputDevice.SOURCE_MOUSE_RELATIVE) == InputDevice.SOURCE_MOUSE_RELATIVE) &&
                !nameLower.contains("touchscreen")

            if (isRealKeyboard) {
                hasKb = true
                names.add(dev.name)
            }
            if (isRealMouse) {
                hasMouse = true
                if (!names.contains(dev.name)) names.add(dev.name)
            }
        }

        return PeripheralStatus(
            hasExternalKeyboard = hasKb,
            hasExternalMouse = hasMouse,
            deviceSummary = names.distinct().joinToString(", ")
        )
    }
}

