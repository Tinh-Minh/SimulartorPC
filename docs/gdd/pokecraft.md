# GDD — PokeCraft 3D: Voxel Monster World (v4.x / v5.x)

> **Trạng thái:** Phase 0 Draft — Đã chuyển từ 2D top-down sang **3D Voxel góc nhìn tự do xoay 360° như Minecraft** theo yêu cầu ngày 18/12/2026  
> **Thể loại:** 3D Voxel Sandbox Survival + Thu phục & Chiến đấu Linh thú theo lượt  
> **Prototype tham chiếu v3:** `app/src/main/assets/games/pokecraft/game.js` (832 dòng), `index.html` (159 dòng)

---

## 1. Tầm nhìn, Fantasy & Pillars `[ĐỀ XUẤT V4]`

- **Fantasy người chơi:** Bước vào thế giới 3D voxel xoay 360° mượt mà như Minecraft, tự tay khai thác tài nguyên từ 6 quần xã sinh vật, xây dựng căn cứ, chế tạo công cụ và bóng bắt thú, chạm trán 20+ loài linh thú 3D sống động đi theo bên cạnh, chiến đấu theo lượt và chinh phục các Đền Thờ Hộ Vệ (Guardian).
- **4 trụ cột gameplay:**
  1. **Thế giới 3D Voxel xoay 360° thật:** Có độ cao địa hình (Y axis), hang động nông, nước, dung nham, mặt trời/trăng/sao, chuyển đổi góc nhìn Thứ nhất (FPP) & Thứ ba (TPP).
  2. **Đào, Xây & Chế tạo có chiều sâu (≥30 công thức):** Công cụ có độ bền, khắc đúng loại block, nguyên liệu chế tạo từ gỗ/đá đến Kim Cương.
  3. **20 loài Linh Thú 3D tiến hóa & Khắc hệ (7 hệ):** Quần tụ theo đúng 6 biome + chu kỳ Ngày/Đêm; trận chiến theo lượt có hiệu ứng kỹ năng 3D/overlay bắt mắt.
  4. **Độ dài End-to-End rõ ràng:** Có 6 Hộ Vệ Quần Xã (Biome Guardian) tạo thành tuyến chinh phục đến Đền Tối Thượng & hoàn thiện Từ điển Sinh vật (Endgame).

### Bảng đổi tên tránh rủi ro IP (Rebrand trước Public Release) `[ĐỀ XUẤT V4]`
| Tên v3 hiện có | Tên đề xuất trung tính | Ghi chú |
|---|---|---|
| PokeCraft / Pokédex / Master Ball / Great Ball / Potion | VoxelBeast World / Sổ Sinh Vật (Beastex) / Cầu Thần Ấn (Apex Orb) / Siêu Cầu (Prism Orb) / Bình Sinh Lực | Giữ nguyên tỉ lệ bắt 40% / 65% / 100% |
| 20 loài linh thú v3 (`Pyrokit..Cryophoenix`) | Tên hiện tại đã là tên sáng tác (`[ĐÃ XÁC MINH TRONG CODE v3]`) — giữ nguyên nhưng bắt buộc tạo model voxel nguyên bản | Không mô phỏng dáng Pokémon |

---

## 2. Kiến trúc 3D Voxel & Điều khiển Xoay 360° `[MỤC 32]`

- **Hệ trục & Chunk 3D:**
  - Mỗi chunk kích thước `16 × 64 × 16` (`X × Y × Z`), vùng thế giới khởi đầu tương đương hoặc mở rộng từ `64 × 64` (4×4 chunks tải trước quanh người chơi, chunk streaming theo Render Distance 2–4 chunks).
  - Tạo hình bằng Greedy Meshing + Face Culling + Frustum Culling để giảm số tam giác gửi GPU WebView.
- **Camera & Điều khiển:**
  - **Góc nhìn Thứ nhất (mặc định khi đào/xây)** và **Góc nhìn Thứ ba (nhấn `F5` hoặc nút đổi camera)** thấy nhân vật + Linh thú đồng hành chạy sau lưng.
  - **Xoay 360°:** Yaw không giới hạn (`0..360°`), Pitch `[-89°..+89°]`, tâm ngắm Crosshair ở giữa màn hình bắn `raycast` tầm với `4.5 block`.
  - **3 chế độ input:**
    1. Chuột + Bàn phím (`M2·Game`): `WASD` đi, `Space` nhảy, `Shift` ngồi/chạy nhanh, `1–9` chọn hotbar, Chuột trái giữ để đào, Chuột phải để đặt block/ném bóng. Mouse-look ưu tiên Pointer Lock → fallback `View.requestPointerCapture()` → fallback kéo-nhìn.
    2. Cảm ứng màn hình: Nửa trái điều khiển di chuyển joystick, vuốt nửa phải xoay camera 360°, nút Đào / Xây / Đấu-Bắt.
- **Chính sách đa cửa sổ 3D (`#29`):** Chỉ cửa sổ PokeCraft đang focus chạy render 3D full-rate; cửa sổ nền giảm FPS (10–15 FPS) hoặc tạm dừng render khi không focus để tránh tràn GPU/RAM iQOO.

---

## 3. Core Loop, Onboarding & Endgame `[ĐỀ XUẤT V4]`

- **Core loop:** Khám phá biome 3D → ngắm crosshair đào Gỗ/Đá/Quặng → chế tạo Công cụ/Bóng → gặp Linh thú 3D hoang dã → ném bóng/chiến đấu theo lượt → thu phục & tiến hóa → tiến sang biome cấp cao hơn.
- **Onboarding (6 bước):**
  1. Tạo thế giới (`seed`) + chọn ngoại hình nhân vật;
  2. Thử xoay camera 360° nhìn quanh & nhảy qua bậc thang;
  3. Đào 2 khối Gỗ + 2 khối Đá bằng phím/nút;
  4. Mở Bàn Chế Tạo tạo Cúp Đá + 3 Cầu Thường;
  5. Bắt 1 Linh thú hoang đầu tiên hoặc hoàn thành 1 trận đấu hướng dẫn;
  6. Đặt 1 khối Đá Cuội xây bậc → hoàn tất `tutorial_done`.
- **Tuyến chính 6 Hộ Vệ & Endgame:**
  - Mỗi trong 6 biome (`Meadow`, `Forest`, `Beach`, `Mountain`, `Snow`, `Volcano`) có **1 Đền Thờ Hộ Vệ**. Người chơi phải đạt cấp đội hình tối thiểu + mang đúng chìa khóa chế tạo hoặc thắng Hộ Vệ trước để mở Đền cuối ở Volcano.
  - **Endgame:** Thu thập 20/20 loài (bao gồm 2 Huyền Thoại `Solardragon` & `Cryophoenix`), chế tạo trang bị Kim Cương/Thần Ấn, tái đấu 6 Hộ Vệ mức Siêu Khó.

---

## 4. Số liệu v3 đã xác minh (`pokecraft/game.js` L11–69, L148–240, L331–545, L579–584)

- **7 Hệ & Khắc chế:** `1.8x` (Khắc hệ), `0.65x` (Bị khắc), `1.0x` (Thường). `FIRE > GRASS, ICE`; `WATER > FIRE`; `GRASS > WATER`; `ELEC > WATER`; `ICE > DRAGON, GRASS`; `DRAGON > DRAGON, DARK`; `DARK > ELEC, ICE`.
- **20 Loài Linh thú & Tiến hóa (`SPECIES`):**
  - Tiến hóa sẵn ở v3 (7 cặp = 14 loài): `Pyrokit Lv.8 → Blazefang`, `Aquafin Lv.8 → Tidalord`, `Leafling Lv.8 → Sylvanox`, `Voltpup Lv.9 → Stormfang`, `Frostcub Lv.9 → Glacieron`, `Umbrakit Lv.10 → Nightveil`, `Drakeling Lv.12 → Astradrake`.
  - 4 loài đơn v3 (`Pebbleon`, `Coralix`, `Emberwing`, `Sparkbug`) — **Đề xuất v4:** bổ sung 1–4 nhánh tiến hóa hoặc cấp đặc biệt để đạt ≥8 evolution paths (Mục 21.4).
  - 2 Huyền Thoại: `Solardragon` (HP 165, ATK 45, Volcano), `Cryophoenix` (HP 155, ATK 44, Snow).
- **Công thức chỉ số & Bắt thú v3:**
  - `maxHp = floor(baseHp + level * 9)`; `atk = floor(sp.baseAtk + level * 2.6)`; `maxXp = level * 45`.
  - Tỉ lệ bắt: `chance = min(1.0, (baseRate + (1 - hp/maxHp) * 0.48) * legendPenalty)` với `baseRate` = `0.40` (Thường) / `0.65` (Siêu) / `1.0` (Master); `legendPenalty = 0.45` nếu là Huyền Thoại và không dùng Master.
- **Lỗi v3 cần sửa khi lên v4:**
  - `game.js` L524: Khi `party.length == 6` rồi bắt thêm thú đẩy vào `storage`, điều kiện `S.party.length <= 6` vẫn luôn `true` nên thông báo ghi nhầm là vào `"Đội hình"` thay vì `"Kho thú"`.
  - L620–627: Dùng `Potion` trong trận chưa gọi `save()`, và `autosave` bị dừng khi đang mở battle modal.
  - Chưa có cơ chế **người chơi mất HP / chết / hồi sinh** khi rơi xuống hố hoặc chạm dung nham (`LAVA` mới chỉ là block cản đi).

---

## 5. Economy & Đồng bộ Thế giới 3D lên Cloud `[MỤC 32.4]`

- **Vào (Faucets):** Đào block/quặng (`Vàng` từ Quặng Vàng +35, Kim Cương +90, cỏ cao +5), thưởng trận thắng (`22 + wm.lv * 14` XP, `25 + wm.lv * 8` Vàng), thưởng Hộ Vệ.
- **Ra (Sinks):** 30+ công thức chế tạo (4 công thức bóng/thuốc hiện có + rìu/cúp gỗ-đá-vàng-kim cương, lò nung, block xây dựng, giường đặt điểm hồi sinh).
- **Đồng bộ Block Edit 3D:**
  - Lưu `pokecraft.worlds` (`world_seed`, `generator_version`) + `pokecraft.world_block_changes(world_id, x, y, z, block_id, revision, updated_at)`.
  - Client gom **hàng đợi edit có thứ tự**, gửi batch mỗi `10–30 giây` hoặc khi đóng chunk/cửa sổ (`api.rpc_pc_apply_world_edits`). Server phát lại kiểm tra: tầm với hợp lệ, đủ độ cứng/công cụ/vật liệu, không vượt trần tốc độ đào/đặt và giới hạn quota số block lưu tối đa mỗi nick (bảo vệ mốc 500 MB Free Tier).

---

## 6. Ma trận Truy vết Tính năng End-to-End (PokeCraft 3D)

| ID | Cơ chế | Luật & Công thức | Bảng / Cột Dữ liệu | RPC / Validation | UI & Lỗi | Asset 3D/2D | Test |
|---|---|---|---|---|---|---|---|
| PC-01 | Tạo thế giới & nhân vật | Seed ngẫu nhiên/nhập tay, spawn an toàn trên mặt đất, 6 bước tutorial | `pokecraft.players`, `pokecraft.worlds` | `api.rpc_pc_create_world` | Màn tạo world + chọn skin | Model nhân vật 3D + skybox | Test spawn không kẹt trong đá/nước |
| PC-02 | Camera 360° & Di chuyển 3D | FPP/TPP (`F5`), Yaw 360°, Pitch ±89°, nhảy, va chạm AABB, bơi/rơi | `px, py, pz, yaw, pitch` (snapshot) | Check bounds chunk đã sinh | Crosshair + cài đặt độ nhạy + kéo xoay cảm ứng | Nhân vật 3D có tay cầm vật phẩm | Benchmark 3D WebView trên iQOO (Mục 23.3) |
| PC-03 | Thế giới Chunk 3D & Ngày/Đêm | 6 biome theo noise, chunk 16×64×16, mặt trời/trăng/sao | `world_seed`, `generator_version` | Tái sinh deterministic cùng seed ở client & server | Hiển thị biome + giờ Ngày/Đêm | Skybox + ánh sáng ambient/directional | Test cùng seed sinh cùng địa hình |
| PC-04 | Đào & Đặt Block 3D | Raycast 4.5 block, thời gian đào theo độ cứng block & công cụ, rơi item 3D | `pokecraft.world_block_changes`, `inventory_items` | `api.rpc_pc_apply_world_edits` (batch queue) | Vết nứt block khi đào + khung chọn khối | Texture atlas ≥30 block 16×16/32×32 (nhiều mặt) | Test batch rollback nếu thiếu nguyên liệu |
| PC-05 | Inventory, Hotbar 9 ô & Công cụ | Hotbar 9 ô, kho stack, độ bền công cụ (gỗ/đá/vàng/kim cương) | `pokecraft.inventory_items` | Chỉ đổi qua RPC craft/edit/battle | Hotbar dưới đáy + modal Kho đồ | Icon 30+ vật phẩm/công cụ + model cầm tay | Test tiêu hao độ bền & rớt vật phẩm |
| PC-06 | Chế tạo (≥30 công thức) | Bàn chế tạo theo tier (tay không / bàn chế tạo / lò nung) | `pokecraft.crafting_recipes` | `api.rpc_pc_craft(recipe_id, qty, operation_id)` | Modal công thức lọc theo đủ/thiếu nguyên liệu | Icon công thức + SFX chế tạo | Test retry không chế tạo 2 lần |
| PC-07 | Sinh tồn Người chơi & Hồi sinh | Thanh HP & Đói; rơi cao/chạm LAVA/quái dữ mất HP; về Giường/Campfire | `hp`, `hunger`, `spawn_x/y/z` | Server validate điểm hồi sinh | Màn hình tử trận *"Hồi sinh tại Trại Lửa"* | Hiệu ứng đỏ viền khi thấp máu + Giường 3D | Test chạm LAVA mất HP & hồi sinh |
| PC-08 | Linh thú 3D hoang dã & Khám phá | 20 loài model voxel/low-poly đi lang thang theo biome & ngày/đêm | Runtime spawn (chỉ thú đã bắt mới lưu DB) | — | Tên + cấp + huy hiệu Huyền Thoại trên đầu thú 3D | 20 model 3D + animation đi/tấn công/nhàn rỗi | Kiểm tra 20 model render đủ, không tràn RAM |
| PC-09 | Chiến đấu Theo lượt & Bắt thú | Khắc hệ `1.8x/0.65x`, đổi thú, dùng Bình Sinh Lực, ném 3 loại Cầu | `pokecraft.creatures`, `pokedex_entries`, `inventory_items` | `api.rpc_pc_capture`, `api.rpc_pc_battle_reward`, `api.rpc_pc_use_potion` | Màn battle 3D/overlay + thanh HP + fix lỗi log khi full 6 thú | VFX chiêu 7 hệ + animation ném cầu rung 1-2-3 | Test bắt thú khi `party=6` đẩy đúng vào `storage` |
| PC-10 | Tiến hóa, Đội hình & Kho | Party tối đa 6, đổi thứ tự xuất chiến, cất/lấy từ Kho, tiến hóa đúng cấp | `pokecraft.creatures` (`location`, `position`) | `api.rpc_pc_party_swap`, `api.rpc_pc_evolve` | UI Đội hình/Kho thú + cutscene tiến hóa | Hiệu ứng tiến hóa + model dạng tiến hóa | SQL constraint kiểm tra `party <= 6` |
| PC-11 | 6 Hộ Vệ Quần Xã & Endgame | Quest từng biome, Đền Thờ Hộ Vệ, Đền Tối Thượng, hoàn thành Từ điển 20/20 | `pokecraft.quests`, `guardian_clears` | `api.rpc_pc_quest_*`, `api.rpc_pc_guardian_reward` | Bảng nhiệm vụ + huy hiệu Hộ Vệ + Từ điển sinh vật | 6 Đền Thờ 3D + Boss Guardian | Golden Path từ thế giới mới → Endgame |
| PC-12 | Cloud Sync & Import v3 | Đồng bộ snapshot + batch block edit; v3 import chỉ nhận `party/inv/dex` | `core.legacy_import_receipts` | `api.rpc_import_legacy_save` (bỏ `modifiedTiles` 2D) | Wizard import rõ ghi chú không mang map 2D | UI trạng thái sync | Test offline + reconnect conflict |

---

## 7. Tiêu chí hoàn thành (Golden Path & Gate 3D)
1. **Gate 3D trước mở rộng (Mục 32.3):** Prototype 3D voxel 1 biome (camera xoay 360° FPP/TPP + raycast đào/đặt + 1 thú 3D) chạy trên iQOO Z10 Turbo Pro 5G đạt ≥45 FPS (1 cửa sổ) và ≥30 FPS (khi chạy cùng cửa sổ khác, áp dụng FPS cap cho cửa sổ nền), 30 phút không OOM/crash.
2. **Golden Path E2E:** Tạo world → Tutorial nhìn/đi/nhảy → Đào gỗ/đá → Chế tạo cúp & Cầu → Gặp thú 3D → Đấu & bắt → Lên cấp & tiến hóa → Hạ 6 Hộ Vệ → Thu đủ Từ điển → Thoát app vào lại, vị trí 3D, block đã xây và đội hình khớp 100%.

