package com.simpc.app.keymap

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class KeymapRepositoryTest {

    @get:Rule
    val tempFolder = TemporaryFolder()

    @Test
    fun saveLoadExportImportAndDeleteRoundTrip() {
        val repo = KeymapRepository(tempFolder.newFolder("profiles"))
        val profile = KeymapTemplates.create(
            KeymapTemplates.TemplateType.ACTION_RPG,
            "com.miHoYo.GenshinImpact",
            "Genshin Impact"
        )

        assertTrue(repo.saveProfile(profile))
        val loaded = repo.loadProfile("com.miHoYo.GenshinImpact")
        assertNotNull(loaded)
        assertEquals(profile, loaded)
        assertEquals(1, repo.listSavedProfiles().size)

        // Export and re-import JSON cleanly
        val json = repo.exportToJson(profile)
        assertTrue(json.contains("Genshin Impact"))

        val imported = repo.importFromJson(json)
        assertTrue(imported.isSuccess)
        assertEquals(profile, imported.getOrThrow())

        // Delete removes file
        assertTrue(repo.deleteProfile("com.miHoYo.GenshinImpact"))
        assertNull(repo.loadProfile("com.miHoYo.GenshinImpact"))
    }

    @Test
    fun corruptedJsonReturnsNullSafelyWithoutCrashing() {
        val dir = tempFolder.newFolder("corrupt_profiles")
        val repo = KeymapRepository(dir)
        File(dir, "com.broken.game.json").writeText("{ invalid json !!!")

        assertNull(repo.loadProfile("com.broken.game"))
        assertTrue(repo.importFromJson("{ bad }").isFailure)
    }
}

