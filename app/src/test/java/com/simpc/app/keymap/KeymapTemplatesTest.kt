package com.simpc.app.keymap

import android.view.KeyEvent
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class KeymapTemplatesTest {

    @Test
    fun allTemplatesHaveValidNormalizedCoordinatesAndUniqueIds() {
        for (type in KeymapTemplates.TemplateType.entries) {
            val profile = KeymapTemplates.create(type, "com.test.${type.name.lowercase()}", type.title)

            profile.joystick?.let { joy ->
                assertTrue("${type.name} joystick centerX in 0..1", joy.centerX in 0f..1f)
                assertTrue("${type.name} joystick centerY in 0..1", joy.centerY in 0f..1f)
                assertTrue("${type.name} joystick radius positive", joy.radius in 0.02f..0.4f)
            }

            profile.camera?.let { cam ->
                assertTrue("${type.name} cam centerX in 0..1", cam.centerX in 0f..1f)
                assertTrue("${type.name} cam centerY in 0..1", cam.centerY in 0f..1f)
                assertTrue("${type.name} cam sensitivity > 0", cam.sensitivityX > 0f && cam.sensitivityY > 0f)
            }

            val ids = profile.buttons.map { it.id }
            assertEquals("${type.name} button IDs unique", ids.size, ids.toSet().size)
            for (btn in profile.buttons) {
                assertTrue("${type.name}/${btn.id} x in 0..1", btn.x in 0f..1f)
                assertTrue("${type.name}/${btn.id} y in 0..1", btn.y in 0f..1f)
                assertTrue("${type.name}/${btn.id} trigger label non-blank", TriggerCodes.displayName(btn.triggerCode).isNotBlank())
            }
        }
    }

    @Test
    fun triggerCodeLabelsAreHumanReadable() {
        assertEquals("LMB", TriggerCodes.displayName(TriggerCodes.MOUSE_LEFT))
        assertEquals("RMB", TriggerCodes.displayName(TriggerCodes.MOUSE_RIGHT))
        assertEquals("SPACE", TriggerCodes.displayName(KeyEvent.KEYCODE_SPACE))
        assertEquals("W", TriggerCodes.displayName(KeyEvent.KEYCODE_W))
        assertEquals("F1", TriggerCodes.displayName(KeyEvent.KEYCODE_F1))
    }
}

