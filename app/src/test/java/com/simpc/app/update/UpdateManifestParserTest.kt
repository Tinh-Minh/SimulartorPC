package com.simpc.app.update

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class UpdateManifestParserTest {

    @Test
    fun `parses valid update manifest with extra unknown fields safely`() {
        val raw = """
            {
              "versionCode": 7,
              "versionName": "2.4.0",
              "apkUrl": "https://raw.githubusercontent.com/Tinh-Minh/SimulartorPC/main/dist/SimPC-v2.4.0-release.apk",
              "fallbackApkUrl": "https://tinh-minh.github.io/SimulartorPC/dist/SimPC-v2.4.0-release.apk",
              "sha256": "ABCDEF0123456789",
              "sizeBytes": 12109607,
              "changelog": ["Tự cập nhật 1 chạm", "Tối ưu DeX"],
              "futureField": true
            }
        """.trimIndent()

        val manifest = UpdateManifestParser.parse(raw)
        assertNotNull(manifest)
        assertEquals(7, manifest!!.versionCode)
        assertEquals("2.4.0", manifest.versionName)
        assertEquals(2, manifest.changelog.size)
        assertTrue(UpdateManifestParser.isUpdateAvailable(currentVersionCode = 6, manifest = manifest))
        assertFalse(UpdateManifestParser.isUpdateAvailable(currentVersionCode = 7, manifest = manifest))
        assertFalse(UpdateManifestParser.isUpdateAvailable(currentVersionCode = 8, manifest = manifest))
    }

    @Test
    fun `rejects malformed or incomplete manifests`() {
        assertNull(UpdateManifestParser.parse(""))
        assertNull(UpdateManifestParser.parse("{not-json"))
        assertNull(UpdateManifestParser.parse("""{"versionCode":0,"versionName":"2.3.0","apkUrl":"https://x"}"""))
        assertNull(UpdateManifestParser.parse("""{"versionCode":7,"versionName":"","apkUrl":"https://x"}"""))
        assertNull(UpdateManifestParser.parse("""{"versionCode":7,"versionName":"2.3.0","apkUrl":""}"""))
    }

    @Test
    fun `verifies sha256 case-insensitively and formats MB cleanly`() {
        assertTrue(UpdateManifestParser.matchesSha256("aabbcc11", "AABBCC11"))
        assertFalse(UpdateManifestParser.matchesSha256("aabbcc11", "AABBCC22"))
        assertTrue(UpdateManifestParser.matchesSha256("anything", ""))
        assertEquals("11.55 MB", UpdateManifestParser.formatSizeMb(12109607L))
        assertEquals("-- MB", UpdateManifestParser.formatSizeMb(0L))
    }
}

