package com.simpc.app.shizuku

import android.annotation.SuppressLint
import android.content.Context
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.os.Build
import android.os.IBinder
import android.os.ParcelFileDescriptor
import android.os.Process
import android.util.Log
import android.view.InputEvent
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.Surface
import androidx.annotation.Keep
import org.lsposed.hiddenapibypass.HiddenApiBypass
import java.io.BufferedReader
import java.io.File
import java.io.FileOutputStream
import java.io.InputStreamReader
import java.lang.reflect.Method
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import kotlin.system.exitProcess

/**
 * Privileged Shizuku UserService executing inside UID 2000 (ADB shell) or UID 0 (root).
 *
 * Responsibilities:
 * 1. Create and manage VirtualDisplays with progressive flag fallback (Android 10-15+).
 * 2. Launch external apps/games directly onto specific displayIds via `am start --display`.
 * 3. Inject multi-touch MotionEvents and KeyEvents targeting specific displayIds via IInputManager.
 * 4. Provide Freeform windowing fallback (`--windowingMode 5`) if a ROM blocks VirtualDisplay.
 */
@Keep
class SimPcShellService() : ISimPcShellService.Stub() {

    private var baseContext: Context? = null
    private var shellContext: Context? = null

    private val virtualDisplays = ConcurrentHashMap<Int, VirtualDisplay>()
    @Volatile
    private var lastErrorMessage: String = ""

    // Cached reflection handles for low-latency input injection (zero lookup per frame)
    private var inputManagerObj: Any? = null
    private var injectInputEventMethod: Method? = null
    private var injectArgCount: Int = 2
    private var setDisplayIdMethod: Method? = null

    @Keep
    constructor(context: Context) : this() {
        this.baseContext = context
        initShellContext(context)
    }

    init {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            try {
                HiddenApiBypass.addHiddenApiExemptions("")
            } catch (t: Throwable) {
                recordError("HiddenApiBypass failed: ${t.message}")
            }
        }
        initInputReflection()
    }

    private fun initShellContext(ctx: Context?) {
        val candidate = ctx ?: resolveSystemContext()
        if (candidate == null) {
            recordError("Unable to obtain Context inside Shizuku UserService")
            return
        }
        shellContext = try {
            val targetPkg = when (Process.myUid()) {
                2000 -> "com.android.shell"
                0 -> "android"
                else -> candidate.packageName
            }
            if (candidate.packageName == targetPkg) {
                candidate
            } else {
                candidate.createPackageContext(
                    targetPkg,
                    Context.CONTEXT_INCLUDE_CODE or Context.CONTEXT_IGNORE_SECURITY
                )
            }
        } catch (t: Throwable) {
            Log.w(TAG, "createPackageContext fallback: ${t.message}")
            candidate
        }
    }

    private fun resolveSystemContext(): Context? {
        return try {
            val activityThreadClass = Class.forName("android.app.ActivityThread")
            val currentMethod = activityThreadClass.getDeclaredMethod("currentActivityThread")
            currentMethod.isAccessible = true
            var thread = currentMethod.invoke(null)
            if (thread == null) {
                val systemMain = activityThreadClass.getDeclaredMethod("systemMain")
                systemMain.isAccessible = true
                thread = systemMain.invoke(null)
            }
            val getSystemContext = activityThreadClass.getDeclaredMethod("getSystemContext")
            getSystemContext.isAccessible = true
            getSystemContext.invoke(thread) as? Context
        } catch (t: Throwable) {
            recordError("resolveSystemContext failed: ${t.message}")
            null
        }
    }

    @SuppressLint("PrivateApi", "BlockedPrivateApi", "DiscouragedPrivateApi")
    private fun initInputReflection() {
        // 1. Resolve InputEvent.setDisplayId(int) (works inside Shizuku UID 2000 with HiddenApiBypass)
        setDisplayIdMethod = try {
            InputEvent::class.java.getMethod("setDisplayId", Int::class.javaPrimitiveType).apply {
                isAccessible = true
            }
        } catch (e: Throwable) {
            try {
                MotionEvent::class.java.getDeclaredMethod("setDisplayId", Int::class.javaPrimitiveType)
                    .apply { isAccessible = true }
            } catch (e2: Throwable) {
                recordError("setDisplayId lookup failed: ${e2.message}")
                null
            }
        }

        // 2. Resolve IInputManager via ServiceManager (works across Android 10-15+)
        if (tryInitServiceManagerInput()) return

        // 3. Fallback: InputManagerGlobal (Android 14+) or InputManager (Android 10-13)
        tryInitInputManagerGlobal()
    }

    private fun tryInitServiceManagerInput(): Boolean {
        return try {
            val smClass = Class.forName("android.os.ServiceManager")
            val getService = smClass.getMethod("getService", String::class.java)
            val binder = getService.invoke(null, "input") as? IBinder ?: return false

            val stubClass = Class.forName("android.hardware.input.IInputManager\$Stub")
            val asInterface = stubClass.getMethod("asInterface", IBinder::class.java)
            val im = asInterface.invoke(null, binder) ?: return false

            val method2 = runCatching {
                im.javaClass.getMethod(
                    "injectInputEvent",
                    InputEvent::class.java,
                    Int::class.javaPrimitiveType
                )
            }.getOrNull()

            if (method2 != null) {
                method2.isAccessible = true
                inputManagerObj = im
                injectInputEventMethod = method2
                injectArgCount = 2
                return true
            }

            val method3 = runCatching {
                im.javaClass.getMethod(
                    "injectInputEvent",
                    InputEvent::class.java,
                    Int::class.javaPrimitiveType,
                    Int::class.javaPrimitiveType
                )
            }.getOrNull()

            if (method3 != null) {
                method3.isAccessible = true
                inputManagerObj = im
                injectInputEventMethod = method3
                injectArgCount = 3
                return true
            }
            false
        } catch (t: Throwable) {
            recordError("IInputManager init failed: ${t.message}")
            false
        }
    }

    private fun tryInitInputManagerGlobal(): Boolean {
        val candidates = listOf(
            "android.hardware.input.InputManagerGlobal",
            "android.hardware.input.InputManager"
        )
        for (className in candidates) {
            try {
                val cls = Class.forName(className)
                val getInstance = cls.getDeclaredMethod("getInstance")
                getInstance.isAccessible = true
                val instance = getInstance.invoke(null) ?: continue

                val method = cls.getMethod(
                    "injectInputEvent",
                    InputEvent::class.java,
                    Int::class.javaPrimitiveType
                )
                method.isAccessible = true
                inputManagerObj = instance
                injectInputEventMethod = method
                injectArgCount = 2
                return true
            } catch (_: Throwable) {
                // Try next candidate
            }
        }
        recordError("Failed to bind InputManager / InputManagerGlobal")
        return false
    }

    override fun destroy() {
        releaseAllDisplays()
        exitProcess(0)
    }

    override fun exit() {
        destroy()
    }

    override fun getServiceInfo(): String {
        val uid = Process.myUid()
        val pid = Process.myPid()
        val role = when (uid) {
            0 -> "root"
            2000 -> "shell"
            else -> "uid_$uid"
        }
        val inputReady = inputManagerObj != null && injectInputEventMethod != null
        val displayIdReady = setDisplayIdMethod != null
        val ctxPkg = shellContext?.packageName ?: "none"
        return "UID=$uid ($role) | PID=$pid | API=${Build.VERSION.SDK_INT} | " +
            "InputInject=$inputReady(args=$injectArgCount) | SetDisplayId=$displayIdReady | Ctx=$ctxPkg"
    }

    override fun getLastError(): String = lastErrorMessage

    override fun createVirtualDisplay(
        name: String?,
        width: Int,
        height: Int,
        densityDpi: Int,
        surface: Surface?
    ): Int {
        if (width <= 0 || height <= 0 || surface == null || !surface.isValid) {
            recordError("Invalid VirtualDisplay params: ${width}x$height, surfaceValid=${surface?.isValid}")
            return -1
        }
        if (shellContext == null) {
            initShellContext(baseContext)
        }
        val ctx = shellContext
        val displayManager = ctx?.getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager
        if (displayManager == null) {
            recordError("DisplayManager unavailable in shell context")
            return -1
        }

        val safeName = name ?: "SimPC_${System.currentTimeMillis()}"
        val safeDpi = densityDpi.coerceIn(120, 640)

        // Progressive flag fallback:
        // - WITHOUT FLAG_ROTATES_WITH_CONTENT (prevents 90-degree touch desync).
        // - WITH FLAG_TRUSTED | FLAG_OWN_FOCUS | FLAG_STEAL_TOP_FOCUS_DISABLED on Tier 1:
        //   The game keeps its own focus (never pauses), while AOSP forbids the VirtualDisplay
        //   from EVER stealing top keyboard/mouse/PointerCapture focus away from MainActivity (displayId=0)!
        val flagTiers = listOf(
            "TIER1_TRUSTED_NO_STEAL" to (
                DisplayManager.VIRTUAL_DISPLAY_FLAG_PUBLIC or
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION or
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY or
                    FLAG_SUPPORTS_TOUCH or
                    FLAG_DESTROY_CONTENT_ON_REMOVAL or
                    FLAG_TRUSTED or
                    FLAG_OWN_FOCUS or
                    FLAG_STEAL_TOP_FOCUS_DISABLED
                ),
            "TIER2_TOUCH_NO_TRUSTED" to (
                DisplayManager.VIRTUAL_DISPLAY_FLAG_PUBLIC or
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION or
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY or
                    FLAG_SUPPORTS_TOUCH or
                    FLAG_DESTROY_CONTENT_ON_REMOVAL
                ),
            "TIER3_TOUCH_BASIC" to (
                DisplayManager.VIRTUAL_DISPLAY_FLAG_PUBLIC or
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION or
                    FLAG_SUPPORTS_TOUCH
                ),
            "TIER4_PUBLIC_ONLY" to (
                DisplayManager.VIRTUAL_DISPLAY_FLAG_PUBLIC or
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_PRESENTATION
                )
        )

        val errors = StringBuilder()
        for ((tierName, flags) in flagTiers) {
            try {
                val vd = displayManager.createVirtualDisplay(
                    safeName,
                    width,
                    height,
                    safeDpi,
                    surface,
                    flags
                )
                if (vd != null) {
                    val displayId = vd.display.displayId
                    virtualDisplays[displayId] = vd
                    lastErrorMessage = ""
                    Log.i(TAG, "Created VirtualDisplay #$displayId via $tierName (${width}x$height @ ${safeDpi}dpi)")
                    return displayId
                }
            } catch (t: Throwable) {
                errors.append("$tierName: ${t.javaClass.simpleName}: ${t.message}; ")
                Log.w(TAG, "VirtualDisplay $tierName failed: ${t.message}")
            }
        }

        recordError("All shell VirtualDisplay tiers failed -> $errors")
        return -1
    }

    override fun resizeVirtualDisplay(displayId: Int, width: Int, height: Int, densityDpi: Int): Boolean {
        val vd = virtualDisplays[displayId] ?: return false
        return try {
            vd.resize(width.coerceAtLeast(64), height.coerceAtLeast(64), densityDpi.coerceIn(120, 640))
            true
        } catch (t: Throwable) {
            recordError("resizeVirtualDisplay(#$displayId) failed: ${t.message}")
            false
        }
    }

    override fun setVirtualDisplaySurface(displayId: Int, surface: Surface?): Boolean {
        val vd = virtualDisplays[displayId] ?: return false
        return try {
            vd.surface = surface
            true
        } catch (t: Throwable) {
            recordError("setVirtualDisplaySurface(#$displayId) failed: ${t.message}")
            false
        }
    }

    override fun releaseVirtualDisplay(displayId: Int) {
        virtualDisplays.remove(displayId)?.let { vd ->
            runCatching { vd.release() }
        }
    }

    override fun launchAppOnDisplay(packageName: String?, activityName: String?, displayId: Int): Boolean {
        if (packageName.isNullOrBlank()) return false
        val component = if (!activityName.isNullOrBlank()) {
            "$packageName/$activityName"
        } else {
            resolveLauncherComponent(packageName) ?: return false
        }

        // Launch with FLAG_ACTIVITY_NEW_TASK (0x10000000) targeting exact VirtualDisplay ID
        val cmdPrimary = arrayOf(
            "am", "start",
            "--display", displayId.toString(),
            "--windowingMode", "1",
            "-a", "android.intent.action.MAIN",
            "-c", "android.intent.category.LAUNCHER",
            "-f", "0x10000000",
            "-n", component
        )
        val resultPrimary = execCommand(cmdPrimary)
        if (resultPrimary.exitCode == 0 && !resultPrimary.output.contains("Error:", ignoreCase = true)) {
            return true
        }

        // Fallback without --windowingMode (some OEM ROMs reject windowingMode on secondary display)
        val cmdFallback = arrayOf(
            "am", "start",
            "--display", displayId.toString(),
            "-f", "0x10000000",
            "-n", component
        )
        val resultFallback = execCommand(cmdFallback)
        if (resultFallback.exitCode == 0 && !resultFallback.output.contains("Error:", ignoreCase = true)) {
            return true
        }

        recordError("am start failed for $component on display #$displayId: ${resultFallback.output}")
        return false
    }

    override fun launchAppFreeform(
        packageName: String?,
        activityName: String?,
        left: Int,
        top: Int,
        right: Int,
        bottom: Int
    ): Boolean {
        if (packageName.isNullOrBlank()) return false
        val component = if (!activityName.isNullOrBlank()) {
            "$packageName/$activityName"
        } else {
            resolveLauncherComponent(packageName) ?: return false
        }
        val cmd = arrayOf(
            "am", "start",
            "--windowingMode", "5",
            "-f", "0x10000000",
            "-n", component
        )
        val result = execCommand(cmd)
        if (result.exitCode != 0 || result.output.contains("Error:", ignoreCase = true)) {
            recordError("Freeform launch failed for $component: ${result.output}")
            return false
        }
        return true
    }

    override fun injectMotionEvent(event: MotionEvent?, displayId: Int): Boolean {
        if (event == null) return false
        return injectEventInternal(event, displayId)
    }

    override fun injectKeyEvent(event: KeyEvent?, displayId: Int): Boolean {
        if (event == null) return false
        return injectEventInternal(event, displayId)
    }

    private fun injectEventInternal(event: InputEvent, displayId: Int): Boolean {
        val im = inputManagerObj
        val method = injectInputEventMethod
        if (im == null || method == null) {
            recordError("InputManager not initialized")
            return false
        }
        return try {
            if (displayId >= 0) {
                setDisplayIdMethod?.invoke(event, displayId)
            }
            val result = if (injectArgCount == 3) {
                method.invoke(im, event, INJECT_INPUT_EVENT_MODE_ASYNC, INVALID_UID)
            } else {
                method.invoke(im, event, INJECT_INPUT_EVENT_MODE_ASYNC)
            }
            (result as? Boolean) ?: true
        } catch (t: Throwable) {
            val cause = t.cause ?: t
            recordError("injectInputEvent(display=#$displayId) failed: ${cause.javaClass.simpleName}: ${cause.message}")
            false
        }
    }

    override fun enableMultiWindowFlags(): Boolean {
        val r1 = execCommand(arrayOf("settings", "put", "global", "force_resizable_activities", "1"))
        val r2 = execCommand(arrayOf("settings", "put", "global", "enable_freeform_support", "1"))
        val r3 = execCommand(arrayOf("settings", "put", "global", "enable_non_resizable_multi_window", "1"))
        return r1.exitCode == 0 && r2.exitCode == 0 && r3.exitCode == 0
    }

    override fun runShellCommand(command: String?): String {
        if (command.isNullOrBlank()) return ""
        val res = execCommand(arrayOf("sh", "-c", command))
        return res.output
    }

    @Suppress("DEPRECATION")
    override fun getDisplayMetrics(displayId: Int): IntArray {
        val vd = virtualDisplays[displayId] ?: return intArrayOf(0, 0, 0)
        return try {
            val display = vd.display
            val pt = android.graphics.Point()
            display.getRealSize(pt)
            intArrayOf(pt.x, pt.y, display.rotation)
        } catch (_: Throwable) {
            intArrayOf(0, 0, 0)
        }
    }

    /**
     * Streams a verified APK from a read-only [ParcelFileDescriptor] into UID 2000 temp storage
     * and installs it via `cmd package install -r`, automatically relaunching [relaunchComponent]
     * from a detached UID 2000 subshell right after replacement completes.
     */
    override fun installApkFromFd(
        apkFd: ParcelFileDescriptor?,
        sizeBytes: Long,
        relaunchComponent: String?
    ): String {
        if (apkFd == null || sizeBytes <= 0L) {
            return "ERR: File APK không hợp lệ"
        }
        val tmpApk = File("/data/local/tmp/simpc_ota.apk")
        return try {
            var written = 0L
            ParcelFileDescriptor.AutoCloseInputStream(apkFd).use { input ->
                FileOutputStream(tmpApk).use { output ->
                    val buf = ByteArray(32 * 1024)
                    while (true) {
                        val n = input.read(buf)
                        if (n <= 0) break
                        output.write(buf, 0, n)
                        written += n
                    }
                    output.flush()
                }
            }
            if (written != sizeBytes) {
                runCatching { tmpApk.delete() }
                return "ERR: Sao chép APK thiếu dữ liệu ($written/$sizeBytes)"
            }

            val safeComponent = relaunchComponent
                ?.takeIf { it.matches(Regex("^[a-zA-Z0-9._/]+$")) }
                .orEmpty()

            val script = """
                trap '' PIPE HUP
                out=${'$'}(cmd package install -r /data/local/tmp/simpc_ota.apk 2>&1)
                rc=${'$'}?
                rm -f /data/local/tmp/simpc_ota.apk
                echo "${'$'}out" 2>/dev/null || true
                case "${'$'}out" in
                  *Success*)
                    if [ -n "${'$'}1" ]; then
                      sleep 1
                      am start -f 0x10000000 -n "${'$'}1" </dev/null >/dev/null 2>&1
                    fi
                    exit 0
                    ;;
                  *)
                    exit 1
                    ;;
                esac
            """.trimIndent()

            val res = execCommand(
                arrayOf("setsid", "sh", "-c", script, "simpc_ota", safeComponent),
                timeoutSeconds = 60L
            )
            if (res.exitCode == 0 && res.output.contains("Success", ignoreCase = true)) {
                "OK"
            } else {
                val msg = res.output.ifBlank { "exit=${res.exitCode}" }
                recordError("installApkFromFd failed: $msg")
                "ERR: $msg"
            }
        } catch (t: Throwable) {
            runCatching { tmpApk.delete() }
            recordError("installApkFromFd exception: ${t.message}")
            "ERR: ${t.message}"
        }
    }

    private fun resolveLauncherComponent(packageName: String): String? {
        val res = execCommand(arrayOf("cmd", "package", "resolve-activity", "--brief", packageName))
        val lines = res.output.lines().map { it.trim() }.filter { it.contains("/") }
        return lines.lastOrNull()
    }

    private fun releaseAllDisplays() {
        for (vd in virtualDisplays.values) {
            runCatching { vd.release() }
        }
        virtualDisplays.clear()
    }

    private fun recordError(msg: String) {
        lastErrorMessage = msg
        Log.e(TAG, msg)
    }

    private data class CommandResult(val exitCode: Int, val output: String)

    private fun execCommand(cmd: Array<String>, timeoutSeconds: Long = 8L): CommandResult {
        return try {
            val process = ProcessBuilder(*cmd)
                .redirectErrorStream(true)
                .start()
            val out = StringBuilder()
            BufferedReader(InputStreamReader(process.inputStream)).use { reader ->
                var line = reader.readLine()
                while (line != null) {
                    out.append(line).append('\n')
                    line = reader.readLine()
                }
            }
            val finished = process.waitFor(timeoutSeconds, TimeUnit.SECONDS)
            val code = if (finished) process.exitValue() else -1
            if (!finished) process.destroyForcibly()
            CommandResult(code, out.toString().trim())
        } catch (t: Throwable) {
            CommandResult(-1, "Exception: ${t.message}")
        }
    }

    companion object {
        private const val TAG = "SimPcShellService"

        // Hidden DisplayManager VirtualDisplay flags from AOSP
        private const val FLAG_SUPPORTS_TOUCH = 1 shl 6          // 64
        private const val FLAG_ROTATES_WITH_CONTENT = 1 shl 7    // 128
        private const val FLAG_DESTROY_CONTENT_ON_REMOVAL = 1 shl 8 // 256
        private const val FLAG_TRUSTED = 1 shl 10                // 1024
        private const val FLAG_OWN_FOCUS = 1 shl 14              // 16384
        private const val FLAG_STEAL_TOP_FOCUS_DISABLED = 1 shl 16 // 65536 (prevents stealing keyboard/mouse focus!)

        private const val INJECT_INPUT_EVENT_MODE_ASYNC = 0
        private const val INVALID_UID = -1
    }
}

