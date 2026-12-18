package com.simpc.app.cloud

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

data class ActiveWindowSession(
    val windowId: Int,
    val windowInstanceId: String,
    val gameId: String,
    val gameAccountId: String,
    val username: String,
    val sessionId: String,
    @Volatile var saveVersion: Long = 1L,
    @Volatile var pendingSnapshot: JSONObject? = null,
    @Volatile var syncStatus: String = "SYNCED"
)

/**
 * Coordinates app-level batch heartbeat (1 request/75s for all windows)
 * and batch snapshot saving (1 request/50s for dirty windows only) to stay within
 * 4G & Supabase Free Tier request budgets.
 */
class CloudSyncManager(
    private val apiClient: SupabaseApiClient,
    private val deviceId: String
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val sessions = ConcurrentHashMap<Int, ActiveWindowSession>()

    private val _statusSummary = MutableStateFlow("LOCAL")
    val statusSummary: StateFlow<String> = _statusSummary.asStateFlow()

    var onWindowSyncEvent: ((windowId: Int, eventType: String, payload: JSONObject) -> Unit)? = null

    private var heartbeatJob: Job? = null
    private var batchSaveJob: Job? = null

    fun startLoops() {
        if (heartbeatJob?.isActive != true) {
            heartbeatJob = scope.launch {
                while (isActive) {
                    delay(75_000L)
                    sendBatchHeartbeat()
                }
            }
        }
        if (batchSaveJob?.isActive != true) {
            batchSaveJob = scope.launch {
                while (isActive) {
                    delay(50_000L)
                    flushDirtySnapshots()
                }
            }
        }
    }

    fun getOrCreateWindowInstanceId(windowId: Int): String {
        return sessions[windowId]?.windowInstanceId ?: UUID.randomUUID().toString()
    }

    fun getActiveSession(windowId: Int): ActiveWindowSession? = sessions[windowId]

    fun registerSession(
        windowId: Int,
        windowInstanceId: String,
        gameId: String,
        gameAccountId: String,
        username: String,
        sessionId: String,
        initialSaveVersion: Long
    ) {
        sessions[windowId] = ActiveWindowSession(
            windowId = windowId,
            windowInstanceId = windowInstanceId,
            gameId = gameId,
            gameAccountId = gameAccountId,
            username = username,
            sessionId = sessionId,
            saveVersion = initialSaveVersion
        )
        _statusSummary.value = "SYNCED"
    }

    fun queueSnapshot(windowId: Int, snapshot: JSONObject, newKnownVersion: Long? = null) {
        val sess = sessions[windowId] ?: return
        if (newKnownVersion != null && newKnownVersion > sess.saveVersion) {
            sess.saveVersion = newKnownVersion
        }
        sess.pendingSnapshot = snapshot
        sess.syncStatus = "LOCAL"
    }

    fun updateSaveVersion(windowId: Int, version: Long) {
        sessions[windowId]?.saveVersion = version
    }

    suspend fun sendBatchHeartbeat() {
        val active = sessions.values.toList()
        if (active.isEmpty()) return
        val arr = JSONArray()
        active.forEach { arr.put(it.sessionId) }
        val res = apiClient.callApiRpc("rpc_heartbeat_game_sessions", JSONObject().put("p_session_ids", arr))
        if (res is ApiOutcome.Ok) {
            val obj = runCatching { JSONObject(res.data) }.getOrNull() ?: return
            val results = obj.optJSONArray("results") ?: return
            for (i in 0 until results.length()) {
                val r = results.optJSONObject(i) ?: continue
                val sid = r.optString("session_id")
                val st = r.optString("status")
                if (st == "EXPIRED" || st == "NOT_FOUND") {
                    val win = sessions.values.firstOrNull { it.sessionId == sid }
                    if (win != null) {
                        win.syncStatus = "EXPIRED"
                        onWindowSyncEvent?.invoke(win.windowId, "SESSION_EXPIRED", r)
                    }
                }
            }
        }
    }

    suspend fun flushDirtySnapshots(): Int {
        val dirty = sessions.values.filter { it.pendingSnapshot != null }
        if (dirty.isEmpty()) return 0

        _statusSummary.value = "SYNCING"
        val items = JSONArray()
        for (s in dirty) {
            val snap = s.pendingSnapshot ?: continue
            items.put(
                JSONObject()
                    .put("session_id", s.sessionId)
                    .put("expected_save_version", s.saveVersion)
                    .put("snapshot", snap)
            )
        }

        val res = apiClient.callApiRpc("rpc_save_game_states", JSONObject().put("p_items", items))
        return when (res) {
            is ApiOutcome.Ok -> {
                val obj = runCatching { JSONObject(res.data) }.getOrNull()
                val results = obj?.optJSONArray("results")
                if (results != null) {
                    for (i in 0 until results.length()) {
                        val r = results.optJSONObject(i) ?: continue
                        val sid = r.optString("session_id")
                        val status = r.optString("status")
                        val win = sessions.values.firstOrNull { it.sessionId == sid } ?: continue
                        when (status) {
                            "SAVED" -> {
                                win.saveVersion = r.optLong("save_version", win.saveVersion)
                                win.pendingSnapshot = null
                                win.syncStatus = "SYNCED"
                                onWindowSyncEvent?.invoke(win.windowId, "SYNCED", r)
                            }
                            "SAVE_CONFLICT" -> {
                                win.syncStatus = "CONFLICT"
                                onWindowSyncEvent?.invoke(win.windowId, "SAVE_CONFLICT", r)
                            }
                            "SESSION_EXPIRED" -> {
                                win.syncStatus = "EXPIRED"
                                onWindowSyncEvent?.invoke(win.windowId, "SESSION_EXPIRED", r)
                            }
                        }
                    }
                }
                _statusSummary.value = if (sessions.values.any { it.syncStatus == "CONFLICT" }) "CONFLICT" else "SYNCED"
                dirty.size
            }
            is ApiOutcome.Err -> {
                _statusSummary.value = "OFFLINE"
                0
            }
        }
    }

    fun flushAndCloseWindowAsync(windowId: Int) {
        val removed = sessions.remove(windowId) ?: return
        scope.launch {
            if (removed.pendingSnapshot != null) {
                val items = JSONArray().put(
                    JSONObject()
                        .put("session_id", removed.sessionId)
                        .put("expected_save_version", removed.saveVersion)
                        .put("snapshot", removed.pendingSnapshot)
                )
                runCatching { apiClient.callApiRpc("rpc_save_game_states", JSONObject().put("p_items", items)) }
            }
            runCatching {
                apiClient.callApiRpc("rpc_close_game_session", JSONObject().put("p_session_id", removed.sessionId))
            }
        }
    }

    fun closeAllOnStopAsync() {
        val ids = sessions.keys.toList()
        ids.forEach { flushAndCloseWindowAsync(it) }
    }

    fun getDeviceId(context: android.content.Context): String = SupabaseConfig.getOrCreateDeviceId(context)
}

