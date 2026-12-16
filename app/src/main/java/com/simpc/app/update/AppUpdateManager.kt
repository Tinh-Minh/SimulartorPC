package com.simpc.app.update

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.provider.Settings
import androidx.core.content.FileProvider
import com.simpc.app.BuildConfig
import com.simpc.app.shizuku.ISimPcShellService
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

sealed class UpdateCheckResult {
    data class Available(val manifest: UpdateManifest) : UpdateCheckResult()
    data class UpToDate(val latestVersionName: String) : UpdateCheckResult()
    data class Error(val message: String) : UpdateCheckResult()
}

sealed class ApkDownloadResult {
    data class Success(val apkFile: File, val sha256Hex: String) : ApkDownloadResult()
    data class Error(val message: String) : ApkDownloadResult()
}

sealed class InstallOutcome {
    data object ShizukuSucceeded : InstallOutcome()
    data class FallbackToSystemInstaller(val reason: String) : InstallOutcome()
}

sealed class SystemInstallResult {
    data object Launched : SystemInstallResult()
    data object NeedsUnknownSourcesPermission : SystemInstallResult()
    data class Error(val message: String) : SystemInstallResult()
}

/**
 * End-to-end In-App OTA Self-Updater for SimPC:
 * 1. Fetches `update.json` from GitHub Raw (with GitHub Pages fallback).
 * 2. Downloads the new APK into private cache with real-time progress and SHA-256 verification.
 * 3. Installs with 1 tap via Shizuku (`cmd package install -r` + auto-relaunch), or falls back
 *    seamlessly to Android's native PackageInstaller via FileProvider if Shizuku is offline
 *    or restricted by an OEM ROM.
 */
class AppUpdateManager(
    private val context: Context,
    private val manifestUrls: List<String> = DEFAULT_MANIFEST_URLS
) {
    private val updatesDir: File
        get() = File(context.cacheDir, "updates").apply { mkdirs() }

    suspend fun checkForUpdate(
        currentVersionCode: Int = BuildConfig.VERSION_CODE
    ): UpdateCheckResult = withContext(Dispatchers.IO) {
        var lastErr = "Không thể kết nối máy chủ cập nhật."
        val bust = System.currentTimeMillis()

        for (baseUrl in manifestUrls) {
            val sep = if (baseUrl.contains("?")) "&" else "?"
            val urlWithBust = "$baseUrl${sep}t=$bust"
            try {
                val body = fetchTextFollowingRedirects(urlWithBust)
                val manifest = UpdateManifestParser.parse(body)
                if (manifest != null) {
                    return@withContext if (UpdateManifestParser.isUpdateAvailable(currentVersionCode, manifest)) {
                        UpdateCheckResult.Available(manifest)
                    } else {
                        UpdateCheckResult.UpToDate(manifest.versionName)
                    }
                } else {
                    lastErr = "Dữ liệu bản cập nhật không hợp lệ."
                }
            } catch (t: Throwable) {
                lastErr = t.message ?: "Lỗi mạng khi kiểm tra cập nhật."
            }
        }
        UpdateCheckResult.Error(lastErr)
    }

    suspend fun downloadAndVerifyApk(
        manifest: UpdateManifest,
        onProgress: (downloadedBytes: Long, totalBytes: Long, percent: Int) -> Unit
    ): ApkDownloadResult = withContext(Dispatchers.IO) {
        val urls = listOf(manifest.apkUrl, manifest.fallbackApkUrl)
            .map { it.trim() }
            .filter { it.isNotEmpty() }
            .distinct()

        // Clean older cached APKs so cache never grows unbounded
        updatesDir.listFiles()?.forEach { old ->
            if (old.isFile) runCatching { old.delete() }
        }

        val targetFile = File(updatesDir, "SimPC-v${manifest.versionName}.apk")
        val partFile = File(updatesDir, "SimPC-v${manifest.versionName}.apk.part")
        var lastError = "Tải xuống thất bại."

        for (url in urls) {
            runCatching { partFile.delete() }
            try {
                val shaHex = downloadFileWithSha256(
                    urlString = url,
                    destination = partFile,
                    expectedSizeBytes = manifest.sizeBytes,
                    onProgress = onProgress
                )
                if (!UpdateManifestParser.matchesSha256(shaHex, manifest.sha256)) {
                    runCatching { partFile.delete() }
                    lastError = "File tải về không khớp mã toàn vẹn SHA-256. Vui lòng thử lại."
                    continue
                }
                if (targetFile.exists()) targetFile.delete()
                if (!partFile.renameTo(targetFile)) {
                    partFile.copyTo(targetFile, overwrite = true)
                    partFile.delete()
                }
                return@withContext ApkDownloadResult.Success(targetFile, shaHex)
            } catch (t: Throwable) {
                runCatching { partFile.delete() }
                lastError = t.message ?: "Lỗi kết nối khi tải bản cập nhật."
            }
        }
        ApkDownloadResult.Error(lastError)
    }

    /**
     * Attempts silent 1-tap self-update over Shizuku (`UID 2000`), streaming the verified APK
     * over a read-only ParcelFileDescriptor (zero external storage permission needed).
     * Automatically signals fallback to the system installer if Shizuku is disconnected or blocked.
     */
    suspend fun installViaShizuku(
        apkFile: File,
        shellService: ISimPcShellService?,
        relaunchComponent: String = "${context.packageName}/.ui.MainActivity"
    ): InstallOutcome = withContext(Dispatchers.IO) {
        if (shellService == null) {
            return@withContext InstallOutcome.FallbackToSystemInstaller("Shizuku chưa kết nối")
        }
        if (!apkFile.exists() || apkFile.length() <= 0L) {
            return@withContext InstallOutcome.FallbackToSystemInstaller("Không tìm thấy file APK đã tải")
        }

        var pfd: ParcelFileDescriptor? = null
        try {
            pfd = ParcelFileDescriptor.open(apkFile, ParcelFileDescriptor.MODE_READ_ONLY)
            val result = shellService.installApkFromFd(pfd, apkFile.length(), relaunchComponent)
            if (result != null && result.startsWith("OK")) {
                InstallOutcome.ShizukuSucceeded
            } else {
                InstallOutcome.FallbackToSystemInstaller(result ?: "Shizuku không hỗ trợ cài tự động trên ROM này")
            }
        } catch (t: Throwable) {
            // Note: If the app process itself was killed mid-call because install succeeded,
            // we wouldn't even reach here — reaching here means Binder rejected or failed safely.
            InstallOutcome.FallbackToSystemInstaller(t.message ?: "Lỗi gọi Shizuku cài APK")
        } finally {
            runCatching { pfd?.close() }
        }
    }

    fun launchSystemInstaller(apkFile: File): SystemInstallResult {
        if (!context.packageManager.canRequestPackageInstalls()) {
            return SystemInstallResult.NeedsUnknownSourcesPermission
        }
        return try {
            val uri = FileProvider.getUriForFile(
                context,
                "${BuildConfig.APPLICATION_ID}.fileprovider",
                apkFile
            )
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(intent)
            SystemInstallResult.Launched
        } catch (t: Throwable) {
            SystemInstallResult.Error("Không mở được trình cài đặt Android: ${t.message}")
        }
    }

    fun createUnknownSourcesSettingsIntent(): Intent {
        return Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:${context.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    }

    private fun fetchTextFollowingRedirects(urlString: String): String {
        val conn = openConnectionFollowingRedirects(urlString, connectTimeoutMs = 8000, readTimeoutMs = 10000)
        return try {
            val code = conn.responseCode
            if (code !in 200..299) {
                throw IllegalStateException("HTTP $code")
            }
            conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
        } finally {
            conn.disconnect()
        }
    }

    private fun downloadFileWithSha256(
        urlString: String,
        destination: File,
        expectedSizeBytes: Long,
        onProgress: (downloadedBytes: Long, totalBytes: Long, percent: Int) -> Unit
    ): String {
        val conn = openConnectionFollowingRedirects(urlString, connectTimeoutMs = 12000, readTimeoutMs = 30000)
        return try {
            val code = conn.responseCode
            if (code !in 200..299) {
                throw IllegalStateException("Máy chủ trả về lỗi HTTP $code")
            }
            val contentLength = conn.contentLengthLong.takeIf { it > 0L } ?: expectedSizeBytes
            val digest = MessageDigest.getInstance("SHA-256")
            val buffer = ByteArray(16 * 1024)
            var downloaded = 0L
            var lastReportedPct = -1

            conn.inputStream.use { input ->
                FileOutputStream(destination).use { output ->
                    while (true) {
                        val read = input.read(buffer)
                        if (read <= 0) break
                        output.write(buffer, 0, read)
                        digest.update(buffer, 0, read)
                        downloaded += read

                        val pct = if (contentLength > 0L) {
                            ((downloaded * 100L) / contentLength).toInt().coerceIn(0, 100)
                        } else {
                            0
                        }
                        if (pct != lastReportedPct || downloaded == contentLength) {
                            lastReportedPct = pct
                            onProgress(downloaded, contentLength, pct)
                        }
                    }
                    output.flush()
                }
            }
            if (downloaded <= 0L) {
                throw IllegalStateException("File tải xuống rỗng (0 bytes)")
            }
            digest.digest().joinToString("") { "%02X".format(it) }
        } finally {
            conn.disconnect()
        }
    }

    private fun openConnectionFollowingRedirects(
        startUrl: String,
        connectTimeoutMs: Int,
        readTimeoutMs: Int,
        maxRedirects: Int = 5
    ): HttpURLConnection {
        var currentUrl = startUrl
        repeat(maxRedirects) {
            val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                requestMethod = "GET"
                setRequestProperty("User-Agent", "SimPC/${BuildConfig.VERSION_NAME} (Android)")
                setRequestProperty("Cache-Control", "no-cache")
            }
            val code = conn.responseCode
            if (code in 301..308) {
                val location = conn.getHeaderField("Location")
                conn.disconnect()
                if (location.isNullOrBlank()) {
                    throw IllegalStateException("Chuyển hướng không hợp lệ ($code)")
                }
                currentUrl = URL(URL(currentUrl), location).toString()
            } else {
                return conn
            }
        }
        throw IllegalStateException("Quá nhiều lần chuyển hướng HTTP")
    }

    companion object {
        val DEFAULT_MANIFEST_URLS = listOf(
            "https://raw.githubusercontent.com/Tinh-Minh/SimulartorPC/main/update.json",
            "https://tinh-minh.github.io/SimulartorPC/update.json"
        )
    }
}

