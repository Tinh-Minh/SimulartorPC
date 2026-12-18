package com.simpc.app.cloud

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

@Serializable
data class MasterSessionState(
    val accessToken: String = "",
    val refreshToken: String = "",
    val expiresAtEpochSec: Long = 0L,
    val userId: String = "",
    val email: String = "",
    val displayName: String = "Player",
    val role: String = "PLAYER",
    val status: String = "ACTIVE",
    val maxAccountsPerGame: Int = 5,
    val maxConcurrentWindows: Int = 4
) {
    val isLoggedIn: Boolean
        get() = accessToken.isNotBlank() && refreshToken.isNotBlank() && userId.isNotBlank()

    fun isAccessTokenExpired(nowEpochSec: Long = System.currentTimeMillis() / 1000L): Boolean {
        return expiresAtEpochSec <= nowEpochSec + 45L
    }
}

object MasterSessionCodec {
    private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

    fun encode(state: MasterSessionState): String = json.encodeToString(state)

    fun decode(raw: String?): MasterSessionState? {
        if (raw.isNullOrBlank()) return null
        return runCatching { json.decodeFromString<MasterSessionState>(raw) }.getOrNull()
    }
}

/**
 * Persists Master Supabase session securely using Android Keystore AES-256-GCM.
 */
class MasterSessionStore(context: Context) {

    private val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    @Volatile
    private var memoryState: MasterSessionState? = null

    fun load(): MasterSessionState? {
        memoryState?.let { return it }
        val encoded = prefs.getString(KEY_CIPHER, null) ?: return null
        val decrypted = runCatching { decrypt(encoded) }.getOrNull() ?: return null
        val decoded = MasterSessionCodec.decode(decrypted)
        memoryState = decoded
        return decoded
    }

    fun save(state: MasterSessionState) {
        memoryState = state
        val raw = MasterSessionCodec.encode(state)
        val encrypted = runCatching { encrypt(raw) }.getOrNull() ?: return
        prefs.edit().putString(KEY_CIPHER, encrypted).apply()
    }

    fun clear() {
        memoryState = null
        prefs.edit().remove(KEY_CIPHER).apply()
    }

    private fun getOrCreateKey(): SecretKey {
        val ks = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        (ks.getKey(KEY_ALIAS, null) as? SecretKey)?.let { return it }

        val kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        val spec = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()
        kg.init(spec)
        return kg.generateKey()
    }

    private fun encrypt(plainText: String): String {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
        val iv = cipher.iv
        val encrypted = cipher.doFinal(plainText.toByteArray(Charsets.UTF_8))
        return Base64.encodeToString(iv, Base64.NO_WRAP) + ":" +
            Base64.encodeToString(encrypted, Base64.NO_WRAP)
    }

    private fun decrypt(payload: String): String {
        val parts = payload.split(":", limit = 2)
        require(parts.size == 2)
        val iv = Base64.decode(parts[0], Base64.NO_WRAP)
        val encrypted = Base64.decode(parts[1], Base64.NO_WRAP)
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(128, iv))
        return String(cipher.doFinal(encrypted), Charsets.UTF_8)
    }

    companion object {
        private const val PREFS_NAME = "simpc_master_session_v4"
        private const val KEY_CIPHER = "session_gcm_payload"
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val KEY_ALIAS = "SimPcMasterSessionKeyV4"
        private const val TRANSFORMATION = "AES/GCM/NoPadding"
    }
}

