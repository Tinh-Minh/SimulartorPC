# SimPC — Không gian làm việc đa cửa sổ & điều khiển Chuột/Bàn phím cho Android

Ứng dụng Android (Kotlin, minSdk 29 / targetSdk 35) hỗ trợ:
1. **Đa cửa sổ trực tiếp (1–4 ô cùng lúc)**: chạy đồng thời nhiều ứng dụng/game (1 ô, 2 ngang, 2 dọc, 1+2, lưới 2×2) qua `VirtualDisplay` + `SurfaceView`, kèm chế độ **Freeform dự phòng** (`--windowingMode 5`) nếu game chặn màn hình ảo.
2. **Hệ thống 2 chế độ Chuột & Bàn phím tách biệt rõ ràng**:
   - **Chế độ 1 (Giao diện PC — mặc định)**: chuột và bàn phím **chỉ** điều khiển thanh tác vụ, bố cục, chọn ứng dụng và trình chỉnh phím của SimPC. **Game không nhận chuột và bàn phím** ở chế độ này. Cảm ứng màn hình vẫn hoạt động bình thường.
   - **Chế độ 2 (Chơi Game PC)**: bật Android `Pointer Capture` để chuột xoay camera 360° liên tục (tự động re-center khi chạm biên vùng xoay), kết hợp WASD di chuyển, Shift bứt tốc, LMB/RMB/MMB/Scroll và phím tắt ánh xạ sang đa chạm thật (`MotionEvent` nhiều ngón độc lập) vào ô đang chọn. **Cảm ứng vật lý trên màn hình vẫn hoạt động song song bình thường** (có thể vừa dùng chuột/phím chơi game ở Ô #1, vừa chạm tay đổi bài nhạc ở Ô #2).
3. **Trình chỉnh phím trực quan (kéo-thả) & Lưu JSON theo từng game**: kéo thả trực tiếp vòng WASD, vùng xoay Camera và các nút phím lên ngay phía trên game đang chạy, kèm mẫu khởi đầu (FPS / MOBA / ARPG / Bóng đá) và xuất/nhập JSON.

---

## Cảnh báo quan trọng trước khi dùng

- **Chống gian lận (Anti-Cheat)**: Một số game online (Free Fire, PUBG Mobile, Liên Quân, Valorant Mobile, Genshin Impact...) có hệ thống chống gian lận có thể phát hiện công cụ chèn cảm ứng / ánh xạ phím và **khóa tài khoản**. Luôn thử nghiệm bằng tài khoản phụ trước.
- **Giới hạn hệ điều hành Android / ROM hãng**:
  - Ứng dụng có cờ `FLAG_SECURE` có thể hiển thị màn hình đen trong `VirtualDisplay` — hãy bấm biểu tượng **Freeform** trên thanh tiêu đề ô đó để dùng phương án dự phòng.
  - Một số game tự tạm dừng khi mất focus hoặc khi đổi kích thước màn hình.
  - Cần bật **Shizuku** (chạy qua Gỡ lỗi không dây); sau mỗi lần khởi động lại điện thoại cần khởi động lại Shizuku.

---

## Cài đặt trên điện thoại (iQOO / Android 10–15+)

### Bước 1: Cài APK
1. Tải file APK đã build sẵn trong thư mục `dist/` (hoặc build mới bằng `./gradlew assembleDebug`).
2. Cho phép cài ứng dụng từ nguồn không xác định và cài đặt **SimPC**.

### Bước 2: Cài và khởi động Shizuku (không cần Root)
1. Cài **Shizuku** từ Google Play hoặc GitHub chính thức: https://github.com/RikkaApps/Shizuku/releases
2. Vào **Cài đặt → Giới thiệu điện thoại → chạm 7 lần vào Số bản dựng** để mở **Tùy chọn nhà phát triển**.
3. Vào **Tùy chọn nhà phát triển**, bật **Gỡ lỗi không dây (Wireless debugging)** (và nên bật thêm *Buộc các hoạt động có thể thay đổi kích thước*).
4. Mở **Shizuku → Bắt cặp (Pairing)** → nhập mã ghép nối từ mục Gỡ lỗi không dây → bấm **Khởi động (Start)**.
5. Mở **SimPC**, chạm vào nút trạng thái **Shizuku** ở góc phải thanh tác vụ → bấm **Xin quyền / Kết nối** và bấm **Bật cờ Đa cửa sổ**.

---

## Phím tắt nhanh trên bàn phím rời

| Phím tắt | Tác dụng |
|---|---|
| `F1` hoặc `Right Alt` hoặc `Ctrl + ~` | Chuyển nhanh giữa **Chế độ 1 (UI)** ↔ **Chế độ 2 (Chơi Game)** |
| `ESC` (trong Chế độ 2) | Thoát ngay về **Chế độ 1 (UI)**, nhả con trỏ chuột và nhả toàn bộ phím ảo |
| `Ctrl + Tab` | Chuyển nhanh ô đang chọn (`#1 → #2 → #3 → #4`) |

---

## Cách thiết lập phím cho từng game (1 lần cho mỗi game)

1. Mở game vào một ô (ví dụ Ô `#1`).
2. Ở **Chế độ 1 (UI)**, bấm **Chỉnh phím** trên thanh tác vụ.
3. Bấm **Mẫu / Độ nhạy** để nạp mẫu khởi đầu phù hợp (FPS / MOBA / ARPG / Bóng đá) và chỉnh độ nhạy trục X/Y.
4. **Kéo thả** vòng tròn WASD khớp vào joystick của game, kéo khung `CAMERA 360°` vào vùng trống xoay màn hình, kéo từng nút (`LMB`, `RMB`, `SPACE`, `E`, `Q`...) khớp vào vị trí nút trong game.
   - Bấm **+ Thêm nút** để tạo nút mới; **chạm đúp** vào bất kỳ nút nào để đổi phím hoặc tên nút.
   - Do tọa độ lưu ở dạng chuẩn hóa `[0.0..1.0]`, hồ sơ phím tự co giãn khi bạn đổi bố cục `1 Ô ↔ 2 Ngang ↔ 2×2`.
5. Bấm **Lưu JSON**. Sau đó nhấn `F1` (hoặc chọn **Chế độ 2 • Game**) để chơi.

---

## Cấu trúc mã nguồn

```text
app/src/main/
├── aidl/com/simpc/app/shizuku/ISimPcShellService.aidl  # Giao diện IPC với tiến trình shell UID 2000
├── java/com/simpc/app/
│   ├── shizuku/     # SimPcShellService (VirtualDisplay đa tầng + IInputManager inject) & ShizukuBridge
│   ├── display/     # TileSession (5 tầng dự phòng VirtualDisplay/Freeform) & WorkspaceManager (1-4 ô)
│   ├── input/       # VirtualTouchSynthesizer (đa chạm 10 ngón), KeymapEngine, InputModeRouter (Mode 1/2)
│   ├── keymap/      # KeymapModels (JSON), KeymapTemplates, KeymapRepository
│   ├── apps/        # InstalledAppRepository (quét game/ứng dụng đã cài)
│   └── ui/          # MainActivity, TileWindowView, KeymapOverlayView (kéo thả), các hộp thoại
└── test/            # Unit test cho đa chạm, wrap camera 360°, chặt chẽ Mode 1/2 và lưu JSON
```

---

## Build từ mã nguồn (Windows / macOS / Linux)

Yêu cầu: **JDK 17 hoặc JDK 21** và **Android SDK (API 35)**.

```bash
# Chạy toàn bộ unit test
./gradlew testDebugUnitTest

# Build Debug APK
./gradlew assembleDebug

# Build Release APK
./gradlew assembleRelease
```

APK đầu ra nằm tại `app/build/outputs/apk/` và được copy sẵn vào thư mục `dist/`.

