package com.simpc.app.shizuku

import android.content.ComponentName
import android.content.Context
import android.content.ServiceConnection
import android.content.pm.PackageManager
import android.os.IBinder
import android.util.Log
import com.simpc.app.BuildConfig
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import rikka.shizuku.Shizuku
import rikka.shizuku.ShizukuProvider

/**
 * Manages the app-side Shizuku permission lifecycle and binding to [SimPcShellService].
 */
class ShizukuBridge(private val context: Context) {

    private val _state = MutableStateFlow<ShizukuState>(ShizukuState.NotRunning)
    val state: StateFlow<ShizukuState> = _state.asStateFlow()

    @Volatile
    var service: ISimPcShellService? = null
        private set

    private var isBound = false

    private val userServiceArgs: Shizuku.UserServiceArgs by lazy {
        Shizuku.UserServiceArgs(
            ComponentName(context.packageName, SimPcShellService::class.java.name)
        )
            .daemon(false)
            .processNameSuffix("shell_service")
            .debuggable(BuildConfig.DEBUG)
            .version(BuildConfig.VERSION_CODE)
    }

    private val serviceConnection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, binder: IBinder?) {
            if (binder != null && binder.pingBinder()) {
                val aidl = ISimPcShellService.Stub.asInterface(binder)
                service = aidl
                isBound = true
                val info = runCatching { aidl.serviceInfo }.getOrDefault("Connected")
                val uid = runCatching { Shizuku.getUid() }.getOrDefault(-1)
                Log.i(TAG, "Shizuku UserService connected: $info")
                _state.value = ShizukuState.Connected(uid = uid, serviceInfo = info)
            } else {
                _state.value = ShizukuState.Error("Shizuku binder ping failed")
            }
        }

        override fun onServiceDisconnected(name: ComponentName?) {
            Log.w(TAG, "Shizuku UserService disconnected")
            service = null
            isBound = false
            refreshStatus()
        }
    }

    private val binderReceivedListener = Shizuku.OnBinderReceivedListener {
        refreshStatus()
    }

    private val binderDeadListener = Shizuku.OnBinderDeadListener {
        service = null
        isBound = false
        _state.value = ShizukuState.NotRunning
    }

    private val permissionResultListener = Shizuku.OnRequestPermissionResultListener { requestCode, grantResult ->
        if (requestCode == REQUEST_CODE_SHIZUKU) {
            if (grantResult == PackageManager.PERMISSION_GRANTED) {
                bindUserService()
            } else {
                _state.value = ShizukuState.PermissionRequired
            }
        }
    }

    fun register() {
        Shizuku.addBinderReceivedListenerSticky(binderReceivedListener)
        Shizuku.addBinderDeadListener(binderDeadListener)
        Shizuku.addRequestPermissionResultListener(permissionResultListener)
        refreshStatus()
    }

    fun unregister() {
        Shizuku.removeBinderReceivedListener(binderReceivedListener)
        Shizuku.removeBinderDeadListener(binderDeadListener)
        Shizuku.removeRequestPermissionResultListener(permissionResultListener)
        unbindUserService()
    }

    fun refreshStatus() {
        if (!isShizukuInstalled()) {
            _state.value = ShizukuState.NotInstalled
            return
        }
        val alive = runCatching { Shizuku.pingBinder() }.getOrDefault(false)
        if (!alive) {
            service = null
            isBound = false
            // Actively request a fresh binder from Shizuku server so user doesn't need to force-close SimPC
            runCatching { ShizukuProvider.requestBinderForNonProviderProcess(context) }
            _state.value = ShizukuState.NotRunning
            return
        }
        if (Shizuku.isPreV11()) {
            _state.value = ShizukuState.Error("Phiên bản Shizuku quá cũ (cần >= v11).")
            return
        }
        val granted = runCatching {
            Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED
        }.getOrDefault(false)

        if (!granted) {
            _state.value = ShizukuState.PermissionRequired
            return
        }

        if (service != null && service?.asBinder()?.pingBinder() == true) {
            val info = runCatching { service?.serviceInfo ?: "Connected" }.getOrDefault("Connected")
            _state.value = ShizukuState.Connected(Shizuku.getUid(), info)
        } else {
            bindUserService()
        }
    }

    fun requestPermission() {
        if (!runCatching { Shizuku.pingBinder() }.getOrDefault(false)) {
            refreshStatus()
            return
        }
        if (Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED) {
            bindUserService()
        } else if (!Shizuku.shouldShowRequestPermissionRationale()) {
            Shizuku.requestPermission(REQUEST_CODE_SHIZUKU)
        } else {
            Shizuku.requestPermission(REQUEST_CODE_SHIZUKU)
        }
    }

    fun bindUserService() {
        if (_state.value is ShizukuState.Connecting) return
        _state.value = ShizukuState.Connecting
        try {
            Shizuku.bindUserService(userServiceArgs, serviceConnection)
        } catch (t: Throwable) {
            Log.e(TAG, "bindUserService failed", t)
            _state.value = ShizukuState.Error("Không thể kết nối Shizuku UserService: ${t.message}")
        }
    }

    fun unbindUserService() {
        if (isBound || service != null) {
            runCatching {
                Shizuku.unbindUserService(userServiceArgs, serviceConnection, true)
            }
            service = null
            isBound = false
        }
    }

    fun isShizukuInstalled(): Boolean {
        return try {
            context.packageManager.getPackageInfo(SHIZUKU_PACKAGE, 0)
            true
        } catch (_: PackageManager.NameNotFoundException) {
            // Also allow if Shizuku binder is present via Sui (Magisk/KernelSU)
            runCatching { Shizuku.pingBinder() }.getOrDefault(false)
        }
    }

    companion object {
        private const val TAG = "ShizukuBridge"
        const val SHIZUKU_PACKAGE = "moe.shizuku.privileged.api"
        private const val REQUEST_CODE_SHIZUKU = 9001
    }
}

