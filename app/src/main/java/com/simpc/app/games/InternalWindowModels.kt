package com.simpc.app.games

import com.simpc.app.desktop.WindowRect

enum class InternalWindowKind {
    GAME,
    BROWSER
}

data class BuiltInGameInfo(
    val id: String,
    val title: String,
    val subtitle: String,
    val genreTag: String,
    val assetEntry: String,
    val supportsMultiSlot: Boolean,
    val accentHex: String
)

data class InternalWindowState(
    val windowId: Int,
    val kind: InternalWindowKind,
    val appKey: String,
    val title: String,
    val initialUrl: String,
    val slotNumber: Int = 1,
    val bounds: WindowRect,
    val restoreBounds: WindowRect,
    val isMaximized: Boolean = false,
    val isMinimized: Boolean = false,
    val zIndex: Int = 0,
    val accentHex: String = "#38BDF8"
)

object SimPcGameCatalog {

    const val ASSET_HOST = "https://appassets.androidplatform.net/assets"

    val GAMES: List<BuiltInGameInfo> = listOf(
        BuiltInGameInfo(
            id = "dragonsoul",
            title = "Ngọc Rồng: Dragon Soul",
            subtitle = "3 Hành tinh (Trái Đất/Namek/Xayda) • 6 Map • Đậu Thần • 7 Ngọc Rồng • Đệ tử • Treo máy tự đánh nhiều Acc",
            genreTag = "RPG • Đa Acc",
            assetEntry = "games/dragonsoul/index.html",
            supportsMultiSlot = true,
            accentHex = "#F59E0B"
        ),
        BuiltInGameInfo(
            id = "grandsea",
            title = "Grand Sea: Fruit Quest",
            subtitle = "Khám phá 5 hòn đảo • Chèo thuyền • 9 Trái Ác Quỷ (Z/X/C/V) • Đánh Boss vượt ải • Nâng cấp chỉ số & Kiếm",
            genreTag = "Hành động • Blox",
            assetEntry = "games/grandsea/index.html",
            supportsMultiSlot = true,
            accentHex = "#38BDF8"
        ),
        BuiltInGameInfo(
            id = "pokecraft",
            title = "PokeCraft World",
            subtitle = "Đào/xây khối kiểu Minecraft • Bắt 20 loài linh thú tiến hóa • Chiến đấu khắc hệ • Đội hình 6 thú",
            genreTag = "Sandbox • Bắt thú",
            assetEntry = "games/pokecraft/index.html",
            supportsMultiSlot = true,
            accentHex = "#10B981"
        )
    )

    fun gameUrl(game: BuiltInGameInfo, slot: Int = 1): String {
        return "$ASSET_HOST/${game.assetEntry}?slot=${slot.coerceAtLeast(1)}"
    }

    fun findById(id: String): BuiltInGameInfo? = GAMES.firstOrNull { it.id == id }
}

