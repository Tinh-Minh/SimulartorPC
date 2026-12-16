package com.simpc.app.exe

import com.simpc.app.apps.InstalledAppInfo
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class PcExeBridgeTest {

    @Test
    fun `finds official winlator before forks and ignores unrelated apps`() {
        val apps = listOf(
            InstalledAppInfo("com.android.chrome", "Main", "Chrome", false, null),
            InstalledAppInfo("com.winlator.bionic", "Main", "Winlator Bionic", false, null),
            InstalledAppInfo("com.winlator", "Main", "Winlator", false, null)
        )
        val detected = PcExeBridge.findInstalledRunner(apps)
        assertNotNull(detected)
        assertEquals("com.winlator", detected!!.app.packageName)
        assertEquals("Winlator", detected.engineLabel)
    }

    @Test
    fun `finds fuzzy winlator fork when official package is absent`() {
        val apps = listOf(
            InstalledAppInfo("org.custom.winlator.mod", "Main", "Winlator Frost", false, null)
        )
        val detected = PcExeBridge.findInstalledRunner(apps)
        assertNotNull(detected)
        assertEquals("org.custom.winlator.mod", detected!!.app.packageName)
    }

    @Test
    fun `returns null when no windows exe engine is installed`() {
        val apps = listOf(
            InstalledAppInfo("pk9r327.DragonBoy.CommunityMod", "Main", "NRO", true, null)
        )
        assertNull(PcExeBridge.findInstalledRunner(apps))
    }

    @Test
    fun `filters exe and archive files with exe prioritized first`() {
        val raw = """
            photo.jpg
            NRO_PC_v244.zip
            QLTK.exe
            notes.txt
            DragonBoy.exe
            .hidden.exe
            setup.msi
        """.trimIndent()

        val files = PcExeBridge.filterPcGameFiles(raw)
        assertEquals(listOf("DragonBoy.exe", "QLTK.exe", "NRO_PC_v244.zip", "setup.msi"), files)
    }
}

