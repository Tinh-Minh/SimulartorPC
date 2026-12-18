package com.simpc.app.cloud

import android.content.Context
import com.simpc.app.BuildConfig
import java.util.UUID

object SupabaseConfig {
    val URL: String get() = BuildConfig.SUPABASE_URL.trimEnd('/')
    val PUBLISHABLE_KEY: String get() = BuildConfig.SUPABASE_PUBLISHABLE_KEY

    private const val PREFS_NAME = "simpc_device_prefs"
    private const val KEY_DEVICE_ID = "device_uuid"

    @Volatile
    private var cachedDeviceId: String? = null

    fun getOrCreateDeviceId(context: Context): String {
        cachedDeviceId?.let { return it }
        val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val existing = prefs.getString(KEY_DEVICE_ID, null)
        if (!existing.isNullOrBlank()) {
            cachedDeviceId = existing
            return existing
        }
        val created = UUID.randomUUID().toString()
        prefs.edit().putString(KEY_DEVICE_ID, created).apply()
        cachedDeviceId = created
        return created
    }
}

