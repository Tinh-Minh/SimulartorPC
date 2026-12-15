package com.simpc.app.keymap

import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File

/**
 * Persists per-package [KeymapProfile]s as readable JSON files inside [profilesDir].
 */
class KeymapRepository(private val profilesDir: File) {

    private val json = Json {
        prettyPrint = true
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    init {
        if (!profilesDir.exists()) {
            profilesDir.mkdirs()
        }
    }

    fun loadProfile(packageName: String): KeymapProfile? {
        val file = profileFile(packageName)
        if (!file.exists()) return null
        return runCatching {
            json.decodeFromString<KeymapProfile>(file.readText(Charsets.UTF_8))
        }.getOrNull()
    }

    fun loadOrCreateDefault(packageName: String, displayName: String): KeymapProfile {
        return loadProfile(packageName) ?: KeymapTemplates.defaultForPackage(packageName, displayName)
    }

    fun saveProfile(profile: KeymapProfile): Boolean {
        return runCatching {
            if (!profilesDir.exists()) profilesDir.mkdirs()
            val file = profileFile(profile.packageName)
            file.writeText(json.encodeToString(profile), Charsets.UTF_8)
            true
        }.getOrDefault(false)
    }

    fun deleteProfile(packageName: String): Boolean {
        val file = profileFile(packageName)
        return if (file.exists()) file.delete() else false
    }

    fun listSavedProfiles(): List<KeymapProfile> {
        val files = profilesDir.listFiles { f -> f.isFile && f.extension.equals("json", ignoreCase = true) }
            ?: return emptyList()
        return files.mapNotNull { file ->
            runCatching { json.decodeFromString<KeymapProfile>(file.readText(Charsets.UTF_8)) }.getOrNull()
        }.sortedBy { it.displayName.lowercase() }
    }

    fun exportToJson(profile: KeymapProfile): String = json.encodeToString(profile)

    fun importFromJson(rawJson: String): Result<KeymapProfile> {
        return runCatching {
            val decoded = json.decodeFromString<KeymapProfile>(rawJson)
            require(decoded.packageName.isNotBlank()) { "packageName không được để trống" }
            saveProfile(decoded)
            decoded
        }
    }

    private fun profileFile(packageName: String): File {
        val safeName = packageName.replace(Regex("[^a-zA-Z0-9._-]"), "_")
        return File(profilesDir, "$safeName.json")
    }
}

