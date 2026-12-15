package com.simpc.app.display

enum class TileLayoutMode(val visibleTileCount: Int, val shortLabel: String) {
    SINGLE(1, "1 Ô"),
    SPLIT_HORIZONTAL(2, "2 Ngang"),
    SPLIT_VERTICAL(2, "2 Dọc"),
    ONE_PLUS_TWO(3, "1 + 2"),
    GRID_2X2(4, "2×2")
}

