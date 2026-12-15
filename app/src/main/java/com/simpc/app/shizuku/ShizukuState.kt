package com.simpc.app.shizuku

sealed class ShizukuState {
    data object NotInstalled : ShizukuState()
    data object NotRunning : ShizukuState()
    data object PermissionRequired : ShizukuState()
    data object Connecting : ShizukuState()
    data class Connected(
        val uid: Int,
        val serviceInfo: String
    ) : ShizukuState()
    data class Error(val message: String) : ShizukuState()

    val isReady: Boolean
        get() = this is Connected
}

