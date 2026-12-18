package com.simpc.app.cloud

import android.content.Context
import android.net.Uri
import android.webkit.WebView
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import org.json.JSONObject

/**
 * Secure WebMessageListener Bridge strictly attached ONLY to InternalWindowKind.GAME WebViews
 * locked to origin `https://appassets.androidplatform.net`.
 * - Browser WebViews NEVER receive this bridge.
 * - Tokens, passwords, and DB secrets are NEVER passed to JavaScript.
 * - Window identity (windowId / gameId / sessionId) is enforced natively on Kotlin side.
 */
class SimPcCloudBridge(
    private val context: Context,
    private val windowId: Int,
    private val gameId: String,
    private val sessionStore: MasterSessionStore,
    private val apiClient: SupabaseApiClient,
    private val syncManager: CloudSyncManager,
    private val onRequestMasterLogin: () -> Unit,
    private val onWindowAccountBound: (windowId: Int, gameId: String, username: String) -> Unit
) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    fun attachTo(webView: WebView) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            return
        }
        WebViewCompat.addWebMessageListener(
            webView,
            "SimPcNativeBridge",
            setOf(ALLOWED_ORIGIN),
            object : WebViewCompat.WebMessageListener {
                override fun onPostMessage(
                    view: WebView,
                    message: WebMessageCompat,
                    sourceOrigin: Uri,
                    isMainFrame: Boolean,
                    replyProxy: JavaScriptReplyProxy
                ) {
                    if (!isMainFrame || sourceOrigin.scheme != "https" || sourceOrigin.host != "appassets.androidplatform.net") return
                    val raw = message.data ?: return
                    val req = runCatching { JSONObject(raw) }.getOrNull() ?: return
                    val reqId = req.optString("reqId", "")
                    val method = req.optString("method", "")
                    val payload = req.optJSONObject("payload") ?: JSONObject()

                    scope.launch {
                        val resp = handleMessage(method, payload)
                        resp.put("reqId", reqId)
                        view.post {
                            runCatching { replyProxy.postMessage(resp.toString()) }
                        }
                    }
                }
            }
        )
    }

    fun dispose() {
        scope.cancel()
    }

    private suspend fun handleMessage(method: String, payload: JSONObject): JSONObject {
        return when (method) {
            "getMasterContext" -> {
                val ms = sessionStore.load()
                val active = syncManager.getActiveSession(windowId)
                JSONObject()
                    .put("ok", true)
                    .put("data", JSONObject()
                        .put("loggedIn", ms?.isLoggedIn == true)
                        .put("userId", ms?.userId ?: "")
                        .put("displayName", ms?.displayName ?: "Khách (Offline)")
                        .put("role", ms?.role ?: "PLAYER")
                        .put("maxAccountsPerGame", ms?.maxAccountsPerGame ?: 5)
                        .put("syncStatus", active?.syncStatus ?: syncManager.statusSummary.value)
                        .put("boundUsername", active?.username ?: "")
                        .put("boundSessionId", active?.sessionId ?: "")
                        .put("saveVersion", active?.saveVersion ?: 1L)
                    )
            }

            "openMasterAuth" -> {
                onRequestMasterLogin()
                JSONObject().put("ok", true)
            }

            "listSubAccounts" -> {
                when (val res = apiClient.callApiRpc("rpc_list_my_game_accounts", JSONObject().put("p_game_id", gameId))) {
                    is ApiOutcome.Ok -> JSONObject().put("ok", true).put("rawData", res.data)
                    is ApiOutcome.Err -> JSONObject().put("ok", false).put("code", res.code).put("error", res.message)
                }
            }

            "registerSubAccount" -> {
                val params = JSONObject()
                    .put("p_game_id", gameId)
                    .put("p_username", payload.optString("username", ""))
                    .put("p_password", payload.optString("password", ""))
                when (val res = apiClient.callApiRpc("rpc_register_game_account", params)) {
                    is ApiOutcome.Ok -> JSONObject().put("ok", true).put("rawData", res.data)
                    is ApiOutcome.Err -> JSONObject().put("ok", false).put("code", res.code).put("error", res.message)
                }
            }

            "loginSubAccount" -> {
                val winInstanceId = syncManager.getOrCreateWindowInstanceId(windowId)
                val deviceId = SupabaseConfig.getOrCreateDeviceId(context)
                val params = JSONObject()
                    .put("p_game_id", gameId)
                    .put("p_username", payload.optString("username", ""))
                    .put("p_password", payload.optString("password", ""))
                    .put("p_device_id", deviceId)
                    .put("p_window_instance_id", winInstanceId)
                    .put("p_force_takeover", payload.optBoolean("forceTakeover", false))
                when (val res = apiClient.callApiRpc("rpc_login_game_account", params)) {
                    is ApiOutcome.Ok -> {
                        val obj = runCatching { JSONObject(res.data) }.getOrNull()
                        if (obj != null) {
                            val sessionId = obj.optString("session_id")
                            val gameAccId = obj.optString("game_account_id")
                            val username = obj.optString("username")
                            val st = obj.optJSONObject("state")
                            val rootKey = if (gameId == "pokecraft") "player" else "character"
                            val ver = st?.optJSONObject(rootKey)?.optLong("save_version", 1L) ?: 1L

                            syncManager.registerSession(
                                windowId = windowId,
                                windowInstanceId = winInstanceId,
                                gameId = gameId,
                                gameAccountId = gameAccId,
                                username = username,
                                sessionId = sessionId,
                                initialSaveVersion = ver
                            )
                            onWindowAccountBound(windowId, gameId, username)
                        }
                        JSONObject().put("ok", true).put("rawData", res.data)
                    }
                    is ApiOutcome.Err -> JSONObject().put("ok", false).put("code", res.code).put("error", res.message)
                }
            }

            "resetSubAccountPassword" -> {
                val params = JSONObject()
                    .put("p_game_account_id", payload.optString("gameAccountId", ""))
                    .put("p_new_password", payload.optString("newPassword", ""))
                when (val res = apiClient.callApiRpc("rpc_reset_my_game_account_password", params)) {
                    is ApiOutcome.Ok -> JSONObject().put("ok", true).put("rawData", res.data)
                    is ApiOutcome.Err -> JSONObject().put("ok", false).put("code", res.code).put("error", res.message)
                }
            }

            "loadState" -> {
                val active = syncManager.getActiveSession(windowId)
                    ?: return JSONObject().put("ok", false).put("code", "NO_ACTIVE_SESSION").put("error", "Chưa đăng nhập tài khoản con.")
                when (val res = apiClient.callApiRpc("rpc_load_game_state", JSONObject().put("p_session_id", active.sessionId))) {
                    is ApiOutcome.Ok -> {
                        val st = runCatching { JSONObject(res.data) }.getOrNull()
                        val rootKey = if (gameId == "pokecraft") "player" else "character"
                        val ver = st?.optJSONObject(rootKey)?.optLong("save_version", active.saveVersion) ?: active.saveVersion
                        syncManager.updateSaveVersion(windowId, ver)
                        JSONObject().put("ok", true).put("rawData", res.data)
                    }
                    is ApiOutcome.Err -> JSONObject().put("ok", false).put("code", res.code).put("error", res.message)
                }
            }

            "queueSnapshot" -> {
                val active = syncManager.getActiveSession(windowId)
                    ?: return JSONObject().put("ok", true).put("localOnly", true)
                val snap = payload.optJSONObject("snapshot") ?: JSONObject()
                syncManager.queueSnapshot(windowId, snap)
                if (payload.optBoolean("immediate", false)) {
                    syncManager.flushDirtySnapshots()
                }
                JSONObject()
                    .put("ok", true)
                    .put("syncStatus", active.syncStatus)
                    .put("saveVersion", active.saveVersion)
            }

            "runRpc" -> {
                val fn = payload.optString("fn", "")
                if (fn !in SupabaseApiClient.BRIDGE_GAME_RPC_ALLOWLIST) {
                    return JSONObject().put("ok", false).put("code", "FORBIDDEN_RPC").put("error", "RPC không hợp lệ")
                }
                val active = syncManager.getActiveSession(windowId)
                    ?: return JSONObject().put("ok", false).put("code", "NO_ACTIVE_SESSION").put("error", "Cần đăng nhập tài khoản con trước khi giao dịch.")

                val args = payload.optJSONObject("args") ?: JSONObject()
                args.put("p_session_id", active.sessionId)

                when (val res = apiClient.callApiRpc(fn, args)) {
                    is ApiOutcome.Ok -> {
                        val obj = runCatching { JSONObject(res.data) }.getOrNull()
                        val st = obj?.optJSONObject("state")
                        val rootKey = if (gameId == "pokecraft") "player" else "character"
                        val ver = st?.optJSONObject(rootKey)?.optLong("save_version", -1L) ?: -1L
                        if (ver > 0L) {
                            syncManager.updateSaveVersion(windowId, ver)
                        }
                        JSONObject().put("ok", true).put("rawData", res.data)
                    }
                    is ApiOutcome.Err -> JSONObject().put("ok", false).put("code", res.code).put("error", res.message)
                }
            }

            "closeSession" -> {
                syncManager.flushAndCloseWindowAsync(windowId)
                JSONObject().put("ok", true)
            }

            else -> JSONObject().put("ok", false).put("code", "UNKNOWN_METHOD").put("error", "Không hỗ trợ method $method")
        }
    }

    companion object {
        const val ALLOWED_ORIGIN = "https://appassets.androidplatform.net"
    }
}

