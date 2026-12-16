package com.simpc.app.update

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.util.Locale

@Serializable
data class UpdateManifest(
    val versionCode: Int,
    val versionName: String,
    val apkUrl: String,
    val fallbackApkUrl: String = "",
    val sha256: String = "",
    val sizeBytes: Long = 0L,
    val changelog: List<String> = emptyList()
)

object UpdateManifestParser {
    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
    }

    fun parse(rawJson: String): UpdateManifest? {
        if (rawJson.isBlank()) return null
        return runCatching {
            val parsed = json.decodeFromString<UpdateManifest>(rawJson.trim())
            if (parsed.versionCode <= 0 || parsed.versionName.isBlank() || parsed.apkUrl.isBlank()) {
                null
            } else {
                parsed
            }
        }.getOrNull()
    }

    fun isUpdateAvailable(currentVersionCode: Int, manifest: UpdateManifest): Boolean {
        return manifest.versionCode > currentVersionCode
    }

    fun matchesSha256(actualHex: String, expectedHex: String): Boolean {
        val cleanExpected = expectedHex.trim()
        if (cleanExpected.isEmpty()) return true
        return actualHex.trim().equals(cleanExpected, ignoreCase = true)
    }

    fun formatSizeMb(bytes: Long): String {
        if (bytes <= 0L) return "-- MB"
        val mb = bytes.toDouble() / (1024.0 * 1024.0)
        return String.format(Locale.US, "%.2f MB", mb)
    }
}

