package com.simpc.app.cloud

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class CloudBridgeAndSessionTest {

    @Test
    fun `master session codec roundtrip preserves role and limits`() {
        val original = MasterSessionState(
            accessToken = "jwt-access-123",
            refreshToken = "refresh-456",
            expiresAtEpochSec = 2_000_000_000L,
            userId = "11111111-1111-1111-1111-111111111111",
            email = "minh@simpc.app",
            displayName = "MinhVIP",
            role = "ADMIN",
            status = "ACTIVE",
            maxAccountsPerGame = 50,
            maxConcurrentWindows = 6
        )
        val encoded = MasterSessionCodec.encode(original)
        val decoded = MasterSessionCodec.decode(encoded)

        assertNotNull(decoded)
        assertEquals(original, decoded)
        assertTrue(decoded!!.isLoggedIn)
        assertFalse(decoded.isAccessTokenExpired(nowEpochSec = 1_900_000_000L))
        assertTrue(decoded.isAccessTokenExpired(nowEpochSec = 1_999_999_980L))
    }

    @Test
    fun `master session codec handles malformed input safely`() {
        assertNull(MasterSessionCodec.decode(null))
        assertNull(MasterSessionCodec.decode(""))
        assertNull(MasterSessionCodec.decode("{not-json"))
        assertFalse(MasterSessionState().isLoggedIn)
    }

    @Test
    fun `game bridge rpc allowlist excludes all admin functions and includes game rpcs`() {
        val allow = SupabaseApiClient.BRIDGE_GAME_RPC_ALLOWLIST
        assertTrue(allow.contains("rpc_ds_claim_rewards"))
        assertTrue(allow.contains("rpc_ds_upgrade_bean_tree"))
        assertTrue(allow.contains("rpc_ds_learn_or_upgrade_skill"))
        assertTrue(allow.contains("rpc_ds_disciple_action"))
        assertTrue(allow.contains("rpc_ds_socket_star"))
        assertTrue(allow.contains("rpc_ds_ext_gear_action"))
        assertTrue(allow.contains("rpc_ds_advance_quest"))
        assertTrue(allow.contains("rpc_gs_roll_fruit"))
        assertTrue(allow.contains("rpc_pc_apply_world_edits"))
        assertTrue(allow.contains("rpc_import_legacy_save"))

        assertFalse(allow.any { it.startsWith("rpc_admin_") })
        assertFalse(allow.contains("rpc_register_game_account"))
    }

    @Test
    fun `auth redirect url points to github pages callback and not localhost`() {
        val url = SupabaseApiClient.DEFAULT_AUTH_REDIRECT_URL
        assertTrue(url.startsWith("https://"))
        assertFalse(url.contains("localhost"))
        assertTrue(url.endsWith("auth-callback.html"))
    }
}

