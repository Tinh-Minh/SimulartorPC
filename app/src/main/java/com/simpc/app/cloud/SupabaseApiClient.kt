package com.simpc.app.cloud

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

sealed class ApiOutcome<out T> {
    data class Ok<T>(val data: T) : ApiOutcome<T>()
    data class Err(val code: String, val message: String, val httpCode: Int = 0) : ApiOutcome<Nothing>()
}

/**
 * Lightweight Supabase Auth + `api` schema RPC HTTP client.
 * Never logs or exposes tokens or secrets. Only uses Supabase Publishable Key + User JWT.
 */
class SupabaseApiClient(private val sessionStore: MasterSessionStore) {

    private val refreshMutex = Mutex()

    suspend fun signUp(
        email: String,
        password: String,
        displayName: String,
        redirectTo: String = DEFAULT_AUTH_REDIRECT_URL
    ): ApiOutcome<MasterSessionState> =
        withContext(Dispatchers.IO) {
            val encodedRedirect = URLEncoder.encode(redirectTo, "UTF-8")
            val body = JSONObject()
                .put("email", email.trim())
                .put("password", password)
                .put("data", JSONObject().put("display_name", displayName.trim()))
            val res = httpPost(
                "${SupabaseConfig.URL}/auth/v1/signup?redirect_to=$encodedRedirect",
                body.toString(),
                null,
                null
            )
            parseAuthResponse(res, email.trim(), isSignUp = true)
        }

    suspend fun signIn(email: String, password: String): ApiOutcome<MasterSessionState> =
        withContext(Dispatchers.IO) {
            val body = JSONObject()
                .put("email", email.trim())
                .put("password", password)
            val res = httpPost("${SupabaseConfig.URL}/auth/v1/token?grant_type=password", body.toString(), null, null)
            parseAuthResponse(res, email.trim(), isSignUp = false)
        }

    suspend fun sendPasswordReset(
        email: String,
        redirectTo: String = DEFAULT_AUTH_REDIRECT_URL
    ): ApiOutcome<Unit> =
        withContext(Dispatchers.IO) {
            val encodedRedirect = URLEncoder.encode(redirectTo, "UTF-8")
            val body = JSONObject().put("email", email.trim())
            val res = httpPost("${SupabaseConfig.URL}/auth/v1/recover?redirect_to=$encodedRedirect", body.toString(), null, null)
            if (res.first in 200..299) ApiOutcome.Ok(Unit)
            else extractHttpError(res.first, res.second)
        }

    suspend fun signOut() = withContext(Dispatchers.IO) {
        val current = sessionStore.load()
        if (current != null && current.accessToken.isNotBlank()) {
            runCatching {
                httpPost("${SupabaseConfig.URL}/auth/v1/logout", "{}", current.accessToken, null)
            }
        }
        sessionStore.clear()
    }

    suspend fun refreshIfNeeded(force: Boolean = false): ApiOutcome<MasterSessionState> = refreshMutex.withLock {
        val cur = sessionStore.load() ?: return@withLock ApiOutcome.Err("NOT_LOGGED_IN", "Chưa đăng nhập tài khoản SimPC")
        if (!force && !cur.isAccessTokenExpired()) {
            return@withLock ApiOutcome.Ok(cur)
        }
        return@withLock withContext(Dispatchers.IO) {
            val body = JSONObject().put("refresh_token", cur.refreshToken)
            val res = httpPost("${SupabaseConfig.URL}/auth/v1/token?grant_type=refresh_token", body.toString(), null, null)
            when (val parsed = parseAuthResponse(res, cur.email, isSignUp = false)) {
                is ApiOutcome.Ok -> parsed
                is ApiOutcome.Err -> {
                    if (parsed.httpCode == 400 || parsed.httpCode == 401) {
                        sessionStore.clear()
                    }
                    parsed
                }
            }
        }
    }

    suspend fun exchangeRecoveryOrMagicLinkTokens(
        accessToken: String,
        refreshToken: String,
        expiresInSec: Long
    ): ApiOutcome<MasterSessionState> = withContext(Dispatchers.IO) {
        val userRes = httpGet("${SupabaseConfig.URL}/auth/v1/user", accessToken)
        if (userRes.first !in 200..299) {
            return@withContext extractHttpError(userRes.first, userRes.second)
        }
        val uObj = runCatching { JSONObject(userRes.second) }.getOrNull() ?: JSONObject()
        val state = MasterSessionState(
            accessToken = accessToken,
            refreshToken = refreshToken,
            expiresAtEpochSec = System.currentTimeMillis() / 1000L + expiresInSec.coerceAtLeast(60L),
            userId = uObj.optString("id", ""),
            email = uObj.optString("email", "")
        )
        enrichAndSaveProfile(state)
    }

    suspend fun callApiRpc(fnName: String, params: JSONObject = JSONObject()): ApiOutcome<String> {
        val sessionRes = refreshIfNeeded(force = false)
        val session = when (sessionRes) {
            is ApiOutcome.Ok -> sessionRes.data
            is ApiOutcome.Err -> return sessionRes
        }

        return withContext(Dispatchers.IO) {
            val url = "${SupabaseConfig.URL}/rest/v1/rpc/$fnName"
            var res = httpPost(url, params.toString(), session.accessToken, "api")
            if (res.first == 401) {
                val refreshed = refreshIfNeeded(force = true)
                if (refreshed is ApiOutcome.Ok) {
                    res = httpPost(url, params.toString(), refreshed.data.accessToken, "api")
                }
            }
            if (res.first in 200..299) {
                ApiOutcome.Ok(res.second)
            } else {
                extractHttpError(res.first, res.second)
            }
        }
    }

    suspend fun refreshMasterProfile(): ApiOutcome<MasterSessionState> {
        val current = sessionStore.load() ?: return ApiOutcome.Err("NOT_LOGGED_IN", "Chưa đăng nhập")
        return enrichAndSaveProfile(current)
    }

    private suspend fun parseAuthResponse(
        res: Pair<Int, String>,
        fallbackEmail: String,
        isSignUp: Boolean
    ): ApiOutcome<MasterSessionState> {
        if (res.first !in 200..299) {
            return extractHttpError(res.first, res.second)
        }
        val obj = runCatching { JSONObject(res.second) }.getOrNull()
            ?: return ApiOutcome.Err("PARSE_ERROR", "Phản hồi Auth không hợp lệ")

        val accessToken = obj.optString("access_token", "")
        val refreshToken = obj.optString("refresh_token", "")
        if (accessToken.isBlank() || refreshToken.isBlank()) {
            return if (isSignUp) {
                ApiOutcome.Err(
                    "EMAIL_CONFIRM_REQUIRED",
                    "Đăng ký thành công! Vui lòng mở email xác nhận rồi đăng nhập lại."
                )
            } else {
                ApiOutcome.Err("AUTH_FAILED", "Không nhận được token đăng nhập")
            }
        }
        val expiresIn = obj.optLong("expires_in", 3600L)
        val userObj = obj.optJSONObject("user") ?: JSONObject()
        val metaObj = userObj.optJSONObject("user_metadata") ?: JSONObject()
        val state = MasterSessionState(
            accessToken = accessToken,
            refreshToken = refreshToken,
            expiresAtEpochSec = System.currentTimeMillis() / 1000L + expiresIn,
            userId = userObj.optString("id", ""),
            email = userObj.optString("email", fallbackEmail),
            displayName = metaObj.optString("display_name", fallbackEmail.substringBefore('@')).ifBlank { "Player" }
        )
        return enrichAndSaveProfile(state)
    }

    private suspend fun enrichAndSaveProfile(base: MasterSessionState): ApiOutcome<MasterSessionState> {
        sessionStore.save(base)
        val profRes = withContext(Dispatchers.IO) {
            httpPost("${SupabaseConfig.URL}/rest/v1/rpc/rpc_get_my_profile", "{}", base.accessToken, "api")
        }
        if (profRes.first in 200..299) {
            val pObj = runCatching { JSONObject(profRes.second) }.getOrNull()
            if (pObj != null) {
                val limObj = pObj.optJSONObject("limits")
                val updated = base.copy(
                    displayName = pObj.optString("display_name", base.displayName),
                    role = pObj.optString("role", "PLAYER"),
                    status = pObj.optString("status", "ACTIVE"),
                    maxAccountsPerGame = limObj?.optInt("max_game_accounts_per_game", 5) ?: 5,
                    maxConcurrentWindows = limObj?.optInt("max_concurrent_windows", 4) ?: 4
                )
                sessionStore.save(updated)
                return ApiOutcome.Ok(updated)
            }
        }
        return ApiOutcome.Ok(base)
    }

    private fun extractHttpError(code: Int, rawBody: String): ApiOutcome.Err {
        val obj = runCatching { JSONObject(rawBody) }.getOrNull()
        val msg = obj?.optString("message")?.takeIf { it.isNotBlank() }
            ?: obj?.optString("error_description")?.takeIf { it.isNotBlank() }
            ?: obj?.optString("msg")?.takeIf { it.isNotBlank() }
            ?: obj?.optString("error")?.takeIf { it.isNotBlank() }
            ?: rawBody.ifBlank { "HTTP $code" }
        val errCode = obj?.optString("code")?.takeIf { it.isNotBlank() }
            ?: msg.take(48)
        return ApiOutcome.Err(errCode, friendlyMessage(msg), code)
    }

    private fun friendlyMessage(raw: String): String = when {
        raw.contains("INVALID_GAME_CREDENTIALS") -> "Sai tên tài khoản hoặc mật khẩu trong game."
        raw.contains("ACCOUNT_IN_USE") -> "Nick này đang mở ở cửa sổ/thiết bị khác."
        raw.contains("TOO_MANY_ATTEMPTS") -> "Nhập sai quá 5 lần, vui lòng chờ 5 phút."
        raw.contains("USERNAME_UNAVAILABLE") -> "Tên đăng nhập này đã có người dùng."
        raw.contains("SUBACCOUNT_QUOTA_REACHED") -> "Đã đạt giới hạn số nick con cho vai trò của bạn."
        raw.contains("CONCURRENT_WINDOW_LIMIT_REACHED") -> "Đã đạt giới hạn cửa sổ mở đồng thời."
        raw.contains("INSUFFICIENT_") -> "Không đủ tài nguyên hoặc tiền tệ để thực hiện."
        raw.contains("Invalid login credentials", true) -> "Sai email hoặc mật khẩu tài khoản SimPC."
        raw.contains("Email not confirmed", true) -> "Tài khoản chưa xác nhận email."
        else -> raw
    }

    private fun httpGet(urlStr: String, bearerToken: String): Pair<Int, String> {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 10000
            readTimeout = 12000
            setRequestProperty("apikey", SupabaseConfig.PUBLISHABLE_KEY)
            setRequestProperty("Authorization", "Bearer $bearerToken")
        }
        return readConn(conn)
    }

    private fun httpPost(urlStr: String, jsonBody: String, bearerToken: String?, profileSchema: String?): Pair<Int, String> {
        val conn = (URL(urlStr).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 10000
            readTimeout = 15000
            doOutput = true
            setRequestProperty("apikey", SupabaseConfig.PUBLISHABLE_KEY)
            setRequestProperty("Content-Type", "application/json; charset=utf-8")
            if (!bearerToken.isNullOrBlank()) {
                setRequestProperty("Authorization", "Bearer $bearerToken")
            } else {
                setRequestProperty("Authorization", "Bearer ${SupabaseConfig.PUBLISHABLE_KEY}")
            }
            if (!profileSchema.isNullOrBlank()) {
                setRequestProperty("Content-Profile", profileSchema)
                setRequestProperty("Accept-Profile", profileSchema)
            }
        }
        conn.outputStream.use { it.write(jsonBody.toByteArray(Charsets.UTF_8)) }
        return readConn(conn)
    }

    private fun readConn(conn: HttpURLConnection): Pair<Int, String> {
        return try {
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else (conn.errorStream ?: conn.inputStream)
            val text = stream?.use { BufferedReader(InputStreamReader(it, Charsets.UTF_8)).readText() }.orEmpty()
            code to text
        } catch (t: Throwable) {
            0 to (t.message ?: "Lỗi kết nối mạng")
        } finally {
            conn.disconnect()
        }
    }

    companion object {
        const val DEFAULT_AUTH_REDIRECT_URL = "https://tinh-minh.github.io/SimulartorPC/auth-callback.html"

        val BRIDGE_GAME_RPC_ALLOWLIST = setOf(
            "rpc_ds_create_character",
            "rpc_ds_spend_tn",
            "rpc_ds_buy_item",
            "rpc_ds_equip_item",
            "rpc_ds_upgrade_star",
            "rpc_ds_unlock_disciple",
            "rpc_ds_buy_buff",
            "rpc_ds_harvest_and_eat_bean",
            "rpc_ds_summon_dragon",
            "rpc_ds_claim_rewards",
            "rpc_ds_upgrade_bean_tree",
            "rpc_ds_learn_or_upgrade_skill",
            "rpc_ds_disciple_action",
            "rpc_ds_socket_star",
            "rpc_ds_ext_gear_action",
            "rpc_ds_advance_quest",
            "rpc_gs_create_character",
            "rpc_gs_add_stat",
            "rpc_gs_roll_fruit",
            "rpc_gs_equip_fruit",
            "rpc_gs_buy_or_equip_sword",
            "rpc_gs_quest_accept",
            "rpc_gs_claim_rewards",
            "rpc_pc_craft",
            "rpc_pc_apply_world_edits",
            "rpc_pc_capture",
            "rpc_pc_battle_reward",
            "rpc_pc_heal_party",
            "rpc_pc_set_lead",
            "rpc_import_legacy_save"
        )
    }
}

