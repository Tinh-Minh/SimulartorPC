package com.simpc.app.input

enum class ControlMode(val label: String, val shortBadge: String) {
    /**
     * Chế độ 1: Chuột & bàn phím chỉ điều khiển giao diện SimPC.
     * Game KHÔNG nhận chuột và bàn phím. Cảm ứng vẫn hoạt động bình thường.
     */
    MODE_1_UI(
        label = "Chế độ 1: Giao diện PC",
        shortBadge = "CHẾ ĐỘ 1 • UI"
    ),

    /**
     * Chế độ 2: Chuột xoay camera + WASD/phím tắt ánh xạ thành đa chạm ảo vào game đang chọn.
     * Cảm ứng màn hình VẪN hoạt động song song bình thường.
     */
    MODE_2_GAME(
        label = "Chế độ 2: Chơi Game PC",
        shortBadge = "CHẾ ĐỘ 2 • GAME"
    )
}

