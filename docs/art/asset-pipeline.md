# Art Bible, AI Asset Pipeline & Licensing Registry — SimPC v4+

> **Tài liệu Phase 0** theo Mục 22 và Mục 33 của [implementation_plan_revision2_verified.md](../../implementation_plan_revision2_verified.md).

---

## 1. Nguyên tắc thiết kế & An toàn Bản quyền (IP)

1. **Nguyên bản 100%, không sao chép IP gốc:** Không trích xuất/rip sprite, tileset, âm thanh từ APK/game gốc; không viết prompt sinh ảnh yêu cầu tên nhân vật/tác phẩm có bản quyền (*Goku, Luffy, Pikachu, Dragon Ball, One Piece, Pokémon...*).
2. **Phong cách "Đạt chuẩn game thương mại gốc" bằng bộ quy chuẩn đồng nhất:**
   - **Dragon Soul:** 2D Side-View Pixel/Crisp Sprite Art (tỉ lệ chibi-chiến binh giống dòng game võ thuật 2D kinh điển), viền tối `1–2px` rõ nét, bóng đổ mặt đất chuẩn, 4–6 tư thế rõ ràng + tách chi/layer để code tạo animation mượt `60 FPS`.
   - **Grand Sea:** 2D Top-Down Stylized Adventure Art (đảo viền cát vàng + rạn san hô, nhân vật đầu to dễ nhìn từ trên xuống, thuyền buồm có bóng nước, icon trái & kiếm sắc nét).
   - **PokeCraft 3D:** Voxel 3D Crisp Pixel Texture (`16×16` / `32×32` nearest-neighbor không mờ khi phóng to trên khối 3D), sinh linh thú từ mô hình khối voxel/low-poly nhiều bộ phận có animation đi/nhàn rỗi/đánh, skybox bình minh–trưa–hoàng hôn–đêm.

---

## 2. Bảng màu & Tỷ lệ chuẩn (Art Bible)

### 2.1. Dragon Soul (2D Side-View)
- **Kích thước cell nhân vật chuẩn:** `64×64 px` (atlas `512×512`), giữ chân chạm đúng baseline `y = 58`, tâm ngang `x = 32`.
- **Kích thước Quái thường:** `64×64 px`; **Boss:** `96×96 px` hoặc `128×128 px`.
- **Bảng màu 3 Hệ Tộc (không đụng IP):**
  - *Hệ Hào Quang (Solar):* Áo cam cháy `#F97316`, đai xanh dương `#1D4ED8`, tóc đen nhọn `#0F172A`, hào quang vàng/xanh lam `#38BDF8`.
  - *Hệ Mộc Linh (Verdant):* Giáp trắng bạc `#E2E8F0`, da xanh ngọc `#4ADE80`, râu ăng-ten, tia năng lượng vàng `#FACC15`.
  - *Hệ Cuồng Chiến (Berserk):* Giáp chiến xanh đậm `#1E3A8A`, vai giáp vàng `#FACC15`, đuôi thú nâu, năng lượng tím `#A78BFA` (khi bộc phát hóa tóc & hào quang vàng rực `#FDE047`).

### 2.2. Grand Sea (2D Top-Down)
- **Kích thước cell:** Nhân vật & Mob `48×48 px`, Boss `80×80 px`, Thuyền `96×64 px`, Icon Trái/Kiếm `64×64 px` (UI).
- **Màu đại dương:** Xanh biển sâu `#063761`, viền bọt trắng `#BAE6FD`, đất đảo tách rõ rạn nông + cát + thảm cỏ/tuyết/nham thạch.

### 2.3. PokeCraft 3D (Voxel)
- **Block Texture chuẩn:** `32×32 px` pixel-art crisp (tuyệt đối đặt `THREE.NearestFilter` cho `magFilter` & `minFilter`, tắt mipmap mờ nếu dùng atlas để giữ cạnh vuông nét như Minecraft).
- **Texture nhiều mặt cho mỗi block:** Ví dụ Khối Cỏ (`GRASS`) cần 3 vùng trên atlas: *Mặt trên xanh cỏ*, *Mặt bên đất viền cỏ*, *Mặt đáy đất nâu*; Thân cây (`TREE_LOG`) cần *Vỏ cây bên* và *Vân gỗ vòng tròn trên/dưới*.

---

## 3. Pipeline Tạo Ảnh AI -> Xử Lý -> Đóng Gói vào Game

```text
[1. Art Bible & Prompt chuẩn]
       ↓
[2. Sinh ảnh bằng AI (image-generator / công cụ AI của user)]
    - Yêu cầu nền trắng/trơn đơn sắc, không chữ, không watermark, chính diện/ngang rõ tư thế
       ↓
[3. Tách nền & Chuẩn hóa (Python script Pillow/PIL)]
    - Xóa nền -> crop sát khung -> padding về đúng ô 64x64 / 32x32 (pixel-snap)
       ↓
[4. Đóng gói Sprite Sheet / Texture Atlas + JSON]
    - Kiểm tra tileable liền mạch cho block 3D (lặp 3x3 không thấy đường ghép)
       ↓
[5. Ghi sổ assets-manifest.json + QA bằng mắt người]
    - Ghi rõ: file, game, công cụ sinh, ngày, license/điều khoản thương mại, SHA-256
       ↓
[6. Đặt vào app/src/main/assets/games/<game>/assets/]
```

### Quy tắc Animation (Giải quyết giới hạn AI nhiều frame)
- Vì AI sinh từng frame dễ lệch kích thước quần áo/khuôn mặt:
  1. Sinh **ảnh tĩnh chất lượng cao theo bộ tư thế chuẩn** hoặc **tách bộ phận** (đầu, thân, tay/vũ khí, hào quang).
  2. Hoạt ảnh `idle`, `walk`, `fly`, `hit`, `attack` kết hợp lật sprite/xoay tay/squash-stretch và hạt VFX/hào quang vẽ bằng code (`Canvas`/`WebGL`).
  3. Với **PokeCraft 3D**: Ảnh AI chỉ sinh **texture block phẳng** (tileable) và **icon 2D**; còn mô hình linh thú 3D dựng bằng **cấu trúc khối voxel JSON** (ví dụ: đầu, thân, cánh, đuôi gắn xương con) phủ texture/màu thống nhất nên xoay 360° mọi góc không bị méo!

---

## 4. Mẫu Prompt chuẩn & Cấu trúc `assets-manifest.json`

### Mẫu Prompt chuẩn (Template)
- **Nhân vật Dragon Soul:** `"2D side-view pixel art game character sprite, stylized chibi martial arts warrior in orange gi and dark spiky hair, crisp black outline, battle ready stance facing right, isolated on solid flat pure white background, no text, no watermark, retro-modern RPG game asset"`
- **Texture Block PokeCraft 3D:** `"Seamless tileable 2D square pixel art game texture for voxel block top grass surface, vibrant emerald green blades with subtle pixel shading, orthographic flat top-down view, crisp pixel grid, no border, no text"`

### Cấu trúc bắt buộc cho `assets-manifest.json`
```json
{
  "manifestVersion": 1,
  "items": [
    {
      "id": "ds_char_solar_idle",
      "game": "dragonsoul",
      "path": "assets/sprites/char_solar_idle.webp",
      "dimensions": "64x64",
      "sourceType": "ai_generated",
      "tool": "Nano Banana (image-generator)",
      "commercialCheck": "PENDING_OWNER_REVIEW",
      "sha256": "...",
      "qaStatus": "SAMPLE_APPROVED"
    }
  ]
}
```
> **Lưu ý bản quyền:** Người dùng cần xác nhận mục 18 `#27` — kiểm tra điều khoản công cụ AI tạo ảnh trước khi phát hành thương mại công khai.

