# Render Engine & 4-WebView Benchmark Plan — SimPC v4

> **Tài liệu Phase 0** theo Mục 23 và Mục 32.3 của [implementation_plan_revision2_verified.md](../../implementation_plan_revision2_verified.md).  
> **Thiết bị mục tiêu đo thực tế:** iQOO Z10 Turbo Pro 5G (Android 15, OriginOS 5)

---

## 1. Cấu hình WebView hiện tại (`[ĐÃ XÁC MINH TRONG CODE v3]`)

Nguồn: `app/src/main/java/com/simpc/app/ui/InternalWindowView.kt` (L90–142), `app/build.gradle.kts`:
- `LAYER_TYPE_HARDWARE` đã bật sẵn trên từng `internalWebView` (hỗ trợ hardware-accelerated Canvas 2D & WebGL).
- `WebViewAssetLoader` phục vụ asset nội bộ qua `https://appassets.androidplatform.net/assets/...`.
- `androidx.webkit:webkit:1.12.1` đã có sẵn (để kiểm tra `WebViewFeature.WEB_MESSAGE_LISTENER` khi chuyển sang Bridge v4).
- `InternalWindowManager.MAX_INTERNAL_WINDOWS = 6` (tối đa 4 cửa sổ game + trình duyệt).

---

## 2. Ma trận Ứng viên Engine & Chiến lược Đánh giá

| Game | Ứng viên chính | Ứng viên so sánh | Tiêu chí quyết định |
|---|---|---|---|
| **Dragon Soul** (2D Side-Scroll) | **Phaser 4.3.0** (WebGL mới, phát hành 10/12/2026) | Canvas 2D hiện tại, PixiJS 8.x | Đo hiệu năng sprite atlas + particle + text damage ở **4 WebView mở cùng lúc** |
| **Grand Sea** (2D Top-Down) | Theo kết quả chung của Dragon Soul (Phaser 4.3 / PixiJS 8) | Canvas 2D | Tối ưu 36 VFX kỹ năng + mặt biển động |
| **PokeCraft 3D** (3D Voxel 360°) | **Three.js** (WebGL, lightweight bundle, kiểm soát trực tiếp greedy mesh) | Babylon.js | Đo khả năng giữ **1–4 WebView** không OOM / không WebGL `context lost` |

---

## 3. Bộ Bài Test Benchmark Bắt buộc (Chưa chốt Engine trước khi có số đo)

### Bài Test A — So sánh 2D (Dragon Soul Vertical Slice Scene)
Tạo cùng một cảnh thử nghiệm: nền parallax 3 lớp, 1 nhân vật sprite + 1 Đệ Tử + 6 quái + 1 Boss + 40 hạt VFX + text damage liên tục; chạy trên:
1. Canvas 2D thuần (tích hợp Sprite Atlas);
2. Phaser 4.3.0 (WebGL);
3. PixiJS 8.x (WebGL).

Chạy hai kịch bản trên **iQOO Z10 Turbo Pro 5G**:
- **A1 (1 cửa sổ foreground):** Mục tiêu ≥ **55–60 FPS**, input latency < **50 ms**.
- **A2 (4 cửa sổ game chạy AUTO đồng thời ở dạng split 2×2):** Mục tiêu mỗi cửa sổ hiển thị trung bình ≥ **30 FPS**, cửa sổ đang focus ≥ **45 FPS**, không mất context WebGL / không OOM sau **30 phút**.

### Bài Test B — Thử nghiệm 3D Voxel 360° (PokeCraft Prototype)
Cảnh thử nghiệm: 4×4 chunks (`16×64×16` mỗi chunk, greedy meshing + face culling), texture atlas `32×32 NearestFilter`, 10 thực thể linh thú 3D voxel, bầu trời ngày/đêm, crosshair raycast đào/đặt block, camera xoay 360° (kiểm tra cả 3 cơ chế mouse-look: Pointer Lock vs Android `requestPointerCapture()` vs kéo-nhìn):
- **B1 (1 cửa sổ PokeCraft 3D):** Mục tiêu **55–60 FPS**, cold start < **2.5s**, RAM tiến trình WebView ổn định.
- **B2 (1 PokeCraft 3D đang focus + 3 cửa sổ game khác chạy nền/hiển thị):** Kiểm chứng chính sách **giảm FPS cửa sổ không focus xuống 10–15 FPS** hoặc tạm dừng render 3D khi cửa sổ PokeCraft mất focus (đáp ứng Mục 18 `#29`).
- **B3 (Đo thực tế 4 cửa sổ PokeCraft 3D cùng lúc):** Ghi rõ giới hạn tối đa an toàn (có cho phép 4 tab 3D cùng lúc hay giới hạn số tab 3D đồng thời dựa trên mức RAM/nhiệt thực tế).

---

## 4. Các Chỉ số Phải Ghi lại trong Báo cáo Đo Thật

| Chỉ số | Công cụ đo đề xuất | Ngưỡng Gate Đạt |
|---|---|---|
| FPS median & 1% low | Performance counter trong JS (`requestAnimationFrame` delta) | Theo A1/A2/B1/B2 |
| JS Long Tasks (>50ms) | `PerformanceObserver` (`longtask`) | < 2% thời gian chạy |
| Bộ nhớ RAM / GPU Texture | Chrome DevTools (`chrome://inspect`) + `adb shell dumpsys meminfo` | Không tăng liên tục (no memory leak) trong 30 phút |
| Renderer Crash / Context Lost | Lắng nghe `webglcontextlost` + `logcat` Chromium | **0 lần** trong 30 phút |
| Pin & Nhiệt độ thân máy | Đọc `dumpsys battery` trước/sau 30 phút chạy 4 cửa sổ | Ghi số thực tế để cảnh báo người dùng ở chế độ treo |
| Khả năng Mouse-look 360° | Thử trực tiếp trên WebView iQOO Android 15 (chuột USB/BT + cảm ứng) | Chọn phương án #1/#2/#3 hoạt động ổn định nhất |

