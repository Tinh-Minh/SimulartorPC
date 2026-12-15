package com.simpc.app.keymap

import android.view.KeyEvent

/**
 * Starter templates with normalized [0..1] coordinates.
 * NOTE: HUD positions vary across games and device aspect ratios — users should align
 * nodes once over their live game using the visual drag-and-drop Keymap Editor.
 */
object KeymapTemplates {

    enum class TemplateType(val tag: String, val title: String, val subtitle: String) {
        FPS_SHOOTER(
            tag = "STARTER_FPS",
            title = "Mẫu khởi đầu: Bắn súng (FPS / BR)",
            subtitle = "Free Fire, PUBG Mobile, Valorant Mobile — WASD + Chuột xoay + LMB bắn + RMB ngắm"
        ),
        MOBA(
            tag = "STARTER_MOBA",
            title = "Mẫu khởi đầu: MOBA",
            subtitle = "Liên Quân, Tốc Chiến (Wild Rift) — WASD di chuyển + Q/E/R chiêu + Space đánh thường"
        ),
        ACTION_RPG(
            tag = "STARTER_ARPG",
            title = "Mẫu khởi đầu: Nhập vai hành động (ARPG)",
            subtitle = "Genshin Impact — WASD + Chuột xoay camera + LMB đánh + E/Q kỹ năng + 1-4 đổi nhân vật"
        ),
        FOOTBALL(
            tag = "STARTER_FOOTBALL",
            title = "Mẫu khởi đầu: Bóng đá",
            subtitle = "FC Mobile, eFootball — WASD + J/Space chuyền + K/LMB sút + L/RMB chọc khe + Shift bứt tốc"
        ),
        BLANK(
            tag = "BLANK",
            title = "Hồ sơ trống (tự thêm từng nút)",
            subtitle = "Bắt đầu từ màn hình trống để tự đặt phím theo ý muốn"
        )
    }

    fun create(type: TemplateType, packageName: String, displayName: String): KeymapProfile {
        return when (type) {
            TemplateType.FPS_SHOOTER -> fpsTemplate(packageName, displayName)
            TemplateType.MOBA -> mobaTemplate(packageName, displayName)
            TemplateType.ACTION_RPG -> actionRpgTemplate(packageName, displayName)
            TemplateType.FOOTBALL -> footballTemplate(packageName, displayName)
            TemplateType.BLANK -> KeymapProfile(
                packageName = packageName,
                displayName = displayName,
                templateTag = type.tag,
                joystick = JoystickConfig(enabled = false),
                camera = CameraConfig(enabled = false),
                buttons = emptyList()
            )
        }
    }

    /**
     * Picks a sensible starter template by package name hint ONLY when user has no saved profile yet.
     */
    fun defaultForPackage(packageName: String, displayName: String): KeymapProfile {
        val lower = packageName.lowercase()
        val type = when {
            lower.contains("freefire") || lower.contains("pubg") || lower.contains("ig") ||
                lower.contains("valorant") || lower.contains("codm") || lower.contains("shoot") -> TemplateType.FPS_SHOOTER
            lower.contains("kgvn") || lower.contains("ngame") || lower.contains("wildrift") ||
                lower.contains("mobilelegends") || lower.contains("aov") -> TemplateType.MOBA
            lower.contains("genshin") || lower.contains("mihoyo") || lower.contains("hoyoverse") ||
                lower.contains("wuthering") -> TemplateType.ACTION_RPG
            lower.contains("fifa") || lower.contains("football") || lower.contains("pes") ||
                lower.contains("konami") -> TemplateType.FOOTBALL
            else -> TemplateType.FPS_SHOOTER
        }
        return create(type, packageName, displayName)
    }

    private fun fpsTemplate(pkg: String, name: String) = KeymapProfile(
        packageName = pkg,
        displayName = name,
        templateTag = TemplateType.FPS_SHOOTER.tag,
        joystick = JoystickConfig(
            enabled = true,
            centerX = 0.16f,
            centerY = 0.74f,
            radius = 0.11f,
            sprintRadiusMultiplier = 1.35f
        ),
        camera = CameraConfig(
            enabled = true,
            centerX = 0.68f,
            centerY = 0.42f,
            boxRadiusX = 0.18f,
            boxRadiusY = 0.22f,
            sensitivityX = 1.0f,
            sensitivityY = 0.85f
        ),
        buttons = listOf(
            KeyButtonConfig("fire", "Bắn", TriggerCodes.MOUSE_LEFT, 0.87f, 0.72f),
            KeyButtonConfig("aim", "Ngắm", TriggerCodes.MOUSE_RIGHT, 0.91f, 0.48f),
            KeyButtonConfig("jump", "Nhảy", KeyEvent.KEYCODE_SPACE, 0.92f, 0.62f),
            KeyButtonConfig("crouch", "Ngồi", KeyEvent.KEYCODE_C, 0.83f, 0.84f),
            KeyButtonConfig("prone", "Nằm", KeyEvent.KEYCODE_Z, 0.76f, 0.88f),
            KeyButtonConfig("reload", "Nạp đạn", KeyEvent.KEYCODE_R, 0.78f, 0.74f),
            KeyButtonConfig("interact", "Nhặt / Mở", KeyEvent.KEYCODE_F, 0.68f, 0.64f),
            KeyButtonConfig("weapon1", "Súng 1", KeyEvent.KEYCODE_1, 0.45f, 0.88f),
            KeyButtonConfig("weapon2", "Súng 2", KeyEvent.KEYCODE_2, 0.56f, 0.88f),
            KeyButtonConfig("heal", "Hồi máu", KeyEvent.KEYCODE_4, 0.30f, 0.88f),
            KeyButtonConfig("bag", "Balo", KeyEvent.KEYCODE_TAB, 0.08f, 0.86f),
            KeyButtonConfig("map", "Bản đồ", KeyEvent.KEYCODE_M, 0.90f, 0.14f)
        )
    )

    private fun mobaTemplate(pkg: String, name: String) = KeymapProfile(
        packageName = pkg,
        displayName = name,
        templateTag = TemplateType.MOBA.tag,
        joystick = JoystickConfig(
            enabled = true,
            centerX = 0.15f,
            centerY = 0.75f,
            radius = 0.11f,
            sprintRadiusMultiplier = 1.15f
        ),
        camera = CameraConfig(
            enabled = false,
            centerX = 0.72f,
            centerY = 0.35f
        ),
        buttons = listOf(
            KeyButtonConfig("attack", "Đánh thường", KeyEvent.KEYCODE_SPACE, 0.89f, 0.80f),
            KeyButtonConfig("attack_lmb", "Đánh (LMB)", TriggerCodes.MOUSE_LEFT, 0.89f, 0.80f),
            KeyButtonConfig("skill1", "Chiêu 1", KeyEvent.KEYCODE_Q, 0.75f, 0.82f),
            KeyButtonConfig("skill2", "Chiêu 2", KeyEvent.KEYCODE_E, 0.80f, 0.64f),
            KeyButtonConfig("skill3", "Chiêu cuối", KeyEvent.KEYCODE_R, 0.89f, 0.52f),
            KeyButtonConfig("spell", "Phép bổ trợ", KeyEvent.KEYCODE_F, 0.65f, 0.84f),
            KeyButtonConfig("recall", "Biến về", KeyEvent.KEYCODE_B, 0.55f, 0.86f),
            KeyButtonConfig("heal", "Hồi phục", KeyEvent.KEYCODE_G, 0.60f, 0.86f)
        )
    )

    private fun actionRpgTemplate(pkg: String, name: String) = KeymapProfile(
        packageName = pkg,
        displayName = name,
        templateTag = TemplateType.ACTION_RPG.tag,
        joystick = JoystickConfig(
            enabled = true,
            centerX = 0.15f,
            centerY = 0.74f,
            radius = 0.11f,
            sprintRadiusMultiplier = 1.25f
        ),
        camera = CameraConfig(
            enabled = true,
            centerX = 0.66f,
            centerY = 0.40f,
            boxRadiusX = 0.18f,
            boxRadiusY = 0.20f,
            sensitivityX = 1.0f,
            sensitivityY = 0.85f
        ),
        buttons = listOf(
            KeyButtonConfig("attack", "Đánh thường", TriggerCodes.MOUSE_LEFT, 0.86f, 0.76f),
            KeyButtonConfig("dash", "Lướt", TriggerCodes.MOUSE_RIGHT, 0.92f, 0.82f),
            KeyButtonConfig("skill_e", "Kỹ năng E", KeyEvent.KEYCODE_E, 0.77f, 0.82f),
            KeyButtonConfig("burst_q", "Nộ Q", KeyEvent.KEYCODE_Q, 0.72f, 0.70f),
            KeyButtonConfig("jump", "Nhảy", KeyEvent.KEYCODE_SPACE, 0.92f, 0.62f),
            KeyButtonConfig("interact", "Tương tác", KeyEvent.KEYCODE_F, 0.64f, 0.56f),
            KeyButtonConfig("char1", "NV 1", KeyEvent.KEYCODE_1, 0.92f, 0.24f),
            KeyButtonConfig("char2", "NV 2", KeyEvent.KEYCODE_2, 0.92f, 0.34f),
            KeyButtonConfig("char3", "NV 3", KeyEvent.KEYCODE_3, 0.92f, 0.44f),
            KeyButtonConfig("char4", "NV 4", KeyEvent.KEYCODE_4, 0.92f, 0.54f)
        )
    )

    private fun footballTemplate(pkg: String, name: String) = KeymapProfile(
        packageName = pkg,
        displayName = name,
        templateTag = TemplateType.FOOTBALL.tag,
        joystick = JoystickConfig(
            enabled = true,
            centerX = 0.16f,
            centerY = 0.74f,
            radius = 0.11f,
            sprintRadiusMultiplier = 1.2f
        ),
        camera = CameraConfig(enabled = false),
        buttons = listOf(
            KeyButtonConfig("pass", "Chuyền", KeyEvent.KEYCODE_J, 0.78f, 0.82f),
            KeyButtonConfig("pass_space", "Chuyền (Space)", KeyEvent.KEYCODE_SPACE, 0.78f, 0.82f),
            KeyButtonConfig("shoot", "Sút", KeyEvent.KEYCODE_K, 0.89f, 0.76f),
            KeyButtonConfig("shoot_lmb", "Sút (LMB)", TriggerCodes.MOUSE_LEFT, 0.89f, 0.76f),
            KeyButtonConfig("through", "Chọc khe", KeyEvent.KEYCODE_L, 0.82f, 0.62f),
            KeyButtonConfig("sprint", "Bứt tốc", KeyEvent.KEYCODE_SHIFT_LEFT, 0.91f, 0.56f)
        )
    )
}

