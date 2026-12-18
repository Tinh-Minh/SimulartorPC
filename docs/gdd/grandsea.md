# GDD — Grand Sea: Fruit Quest (v4.x)

> **Trạng thái:** Phase 0 Draft — Chờ người dùng duyệt cùng Mục 18 của [implementation_plan_revision2_verified.md](../../implementation_plan_revision2_verified.md)  
> **Thể loại:** Top-Down 2D Action Adventure RPG (đảo, chèo thuyền, Trái năng lực, Kiếm, Boss)  
> **Mã nguồn tham chiếu v3:** `app/src/main/assets/games/grandsea/game.js` (712 dòng), `index.html` (90 dòng)

---

## 1. Tầm nhìn, Fantasy & Pillars `[ĐỀ XUẤT V4]`

- **Fantasy người chơi:** Thuyền trưởng hải tặc tự do vượt đại dương qua 5 quần đảo (mở rộng thêm ở endgame), săn Trái Ác Quỷ hiếm, rèn kiếm pháp, tích lũy Bounty/Beli và hạ gục các Đô Đốc/Tứ Hoàng bảo vệ từng vùng biển.
- **4 trụ cột gameplay:**
  1. **Đại dương mở & Chèo thuyền chuyển đảo:** Thế giới `3000×2200` liền mạch giữa đất liền và mặt biển (`[ĐÃ XÁC MINH TRONG CODE v3]`, `game.js` L10, L450–451).
  2. **Hệ thống Trái năng lực Z/X/C/V + Né hệ Nguyên tố:** 9 trái với độ hiếm từ Phổ Thông đến Thần Thoại và cơ chế miễn nhiễm quái thường khi vượt cấp (`Logia dodge`, L539).
  3. **Build đa hướng 4 chỉ số (`melee`, `defense`, `sword`, `fruit`):** Tùy biến lối chơi cận chiến kiếm sĩ hay pháp sư trái năng lực.
  4. **Gacha & Săn trái hoang dã chuẩn server:** Kết hợp quay trái tại shop và nhặt trái rơi ngẫu nhiên trên đảo (chuyển random sang server để không bị hack client).

### Bảng đổi tên tránh rủi ro IP (Rebrand trước Public Release) `[ĐỀ XUẤT V4]`
| Tên v3 hiện có | Tên đề xuất trung tính | Ghi chú |
|---|---|---|
| Trái Ác Quỷ / Logia | Trái Nguyên Tố (Spirit Fruit) / Thể Nguyên Tố (Elemental Shift) | Giữ nguyên 9 bộ chiêu Z/X/C/V |
| Katana Tam Kiếm / Bisento / Yoru | Tam Phong Kiếm / Bá Đao Hoàng Kim / Hắc Dạ Kiếm | Giữ nguyên bonus sát thương |
| Pháo Đài Hải Quân / Tứ Hoàng Dung Nham | Pháo Đài Thiết Giáp / Chúa Tể Dung Nham | Giữ nguyên cấp độ & phần thưởng đảo 0..4 |

---

## 2. Core Loop, Session Loop & Meta Loop `[ĐỀ XUẤT V4]`

- **Core loop (30–90 giây):** Nhận nhiệm vụ tại NPC trên đảo → đánh mob bằng M1 + bộ chiêu Z/X/C/V → nhận XP, Beli và độ thuần thục Trái (`fruitMastery`, trần 300) → né đòn hoặc hồi HP tại cảng khi ngất.
- **Session loop (5–15 phút):** Lên cấp nhận `3 statPoints` → phân bổ chỉ số → mua Kiếm mới hoặc thử vận may Quay Trái (`400 Beli`) → đánh Boss đảo → chèo thuyền sang đảo cấp cao hơn.
- **Meta loop:** Hoàn thành chuỗi nhiệm vụ cốt truyện qua cả 5 đảo → đánh bại Boss đảo 5 (Lv.120) → mở khóa **Endgame (Bounty Hunt, Đột kích Tứ Boss theo giờ, Tối ưu Mastery 300 & Thu thập 9/9 Trái + 5/5 Kiếm)**.

---

## 3. Onboarding / Tutorial `[ĐỀ XUẤT V4]`

> `[ĐÃ XÁC MINH TRONG CODE v3]`: `grandsea/game.js` và `index.html` **chưa có** màn hình tạo nhân vật lẫn tutorial; vào game là xuất hiện ngay ở tọa độ `(520, 710)` với `Lv.1`, `500 Beli`, trái `flame`, kiếm `fists`.

Luồng tân thủ đề xuất 5 bước:
1. Tạo nhân vật & chọn ngoại hình thuyền trưởng/màu áo choàng (`api.rpc_gs_create_character`).
2. Di chuyển trên Đảo Khởi Đầu, thử đánh M1 (`Q`/Click) và tung chiêu `Z`.
3. Nói chuyện với NPC Thợ Rèn / Giao Nhiệm Vụ đầu tiên (hạ 3 Cướp Biển).
4. Mở bảng Chỉ số cộng 3 điểm đầu tiên + mua `Kiếm Cutlass (450 Beli)` hoặc thử Quay Trái.
5. Xuống biển trải nghiệm chế độ Thuyền (`onWater = true`) hướng tới Cảng Đảo 1 → hoàn thành tutorial.

---

## 4. Số liệu v3 đã xác minh (`grandsea/game.js` L13–62, L138–173, L539–550)

- **5 Hòn đảo:**
  1. `Đảo Khởi Đầu` (`minLv 1`, `r=300`): Mob `Cướp Biển` Lv.2 (110 HP / 9 ATK), Boss `Thuyền Trưởng Sắt` Lv.15 (680 HP / 22 ATK), Quest reward `90 XP / 220 Beli`.
  2. `Rừng Khỉ Cổ Thụ` (`minLv 15`, `r=330`): Mob `Khỉ Chiến` Lv.18 (340 / 19), Boss `Vua Khỉ Gorilla` Lv.35 (1.800 / 42), Quest `280 XP / 650 Beli`.
  3. `Làng Tuyết Băng` (`minLv 35`, `r=330`): Mob `Chiến Binh Băng` Lv.38 (780 / 34), Boss `Đô Đốc Băng` Lv.60 (4.200 / 68), Quest `680 XP / 1.500 Beli`.
  4. `Pháo Đài Hải Quân` (`minLv 60`, `r=350`): Mob `Lính Hải Quân` Lv.64 (1.650 / 56), Boss `Phó Đô Đốc` Lv.90 (9.000 / 105), Quest `1.500 XP / 3.200 Beli`.
  5. `Đảo Núi Lửa` (`minLv 90`, `r=370`): Mob `Hỏa Quỷ` Lv.95 (3.400 / 92), Boss `Tứ Hoàng Dung Nham` Lv.120 (22.000 / 165), Quest `3.800 XP / 7.500 Beli`.
- **Công thức đã xác minh:**
  - `maxHp = 100 + defense * 18 + level * 12`; `maxEn = 100 + melee * 10 + level * 6`.
  - `maxXp = floor(100 + level * 55)`; mỗi cấp `+3 statPoints`.
  - `M1 dmg = 16 + melee * 2.2 + swordBonus + sword * 2.6`.
  - `Fruit base dmg = (24 + fruit * 4.2 + fruitMastery * 0.7) * fr.mult` (Z `1.15x`, X `1.55x`, C `1.05x` 5 tia xuyên, V `2.55x` AoE bán kính 215px).
  - **Chết/Hồi sinh (`game.js` L545–550):** Khi `hp <= 0`, hồi đầy HP/EN và **đưa nhân vật về cảng của đảo gần nhất** (`S.x = isl.x; S.y = isl.y + isl.r * 0.6`).
  - **Lỗi lưu vị trí v3 (`[ĐÃ XÁC MINH]`):** Không có autosave định kỳ trong `loop()`, và nút dịch chuyển đảo (`__gsTp`) không gọi `Kit.save()`. v4 bắt buộc khắc phục bằng checkpoint định kỳ + flush khi đóng cửa sổ.

---

## 5. Economy Balance & Tỉ lệ Gacha `[ĐỀ XUẤT V4]`

- **Vào (Faucets):** Kill mob (`Lv * 14` Beli), Boss (`Lv * 48` Beli), Quest (`220..7.500` Beli x3 cho Boss), Bounty Endgame.
- **Ra (Sinks):**
  - Quay Trái Gacha: `400 Beli/lần` (v4 nâng cấp tỉ lệ theo Rarity công khai thay vì chia đều 1/9 như v3: Phổ thông 35%, Hiếm 40%, Sử Thi 16%, Huyền Thoại 7%, Thần Thoại 2%; **quay trúng trái trùng hoàn 50% Beli hoặc cộng +5 Mastery**).
  - Mua Kiếm (`450`, `1.800`, `6.500`, `18.000` Beli) + Hệ thống Nâng cấp bậc Kiếm (tốn Beli + Huy hiệu Boss).
  - Reset bảng chỉ số (`1.500 Beli` hoặc 1 lần miễn phí ở Quest đảo 2).

---

## 6. Ma trận Truy vết Tính năng End-to-End (Grand Sea)

| ID | Cơ chế | Luật & Công thức | Bảng / Cột Dữ liệu | RPC / Validation Server | UI & Trạng thái lỗi | Asset cần có | Test |
|---|---|---|---|---|---|---|---|
| GS-01 | Tạo nhân vật & Onboarding | Đặt tên + chọn ngoại hình; 5 bước tutorial | `grandsea.characters` (`created`, `tutorial_done`, `char_name`) | `api.rpc_gs_create_character` | Modal tạo nhân vật + hướng dẫn neo cạnh | Avatar sprite + portrait NPC dẫn đường | Unit + E2E tạo mới |
| GS-02 | Di chuyển đất liền & Chèo thuyền | Bộ `190px/s`, Thuyền `250px/s`, va chạm đá/đền cảng | `x`, `y`, `unlocked_island_max` (snapshot) | Check `x,y` trong `0..3000 x 0..2200` + checkpoint autosave | Hiệu ứng bọt nước, đổi sprite sang thuyền | Sprite nhân vật + thuyền buồm + hiệu ứng sóng | Test lưu vị trí liên tục |
| GS-03 | Chiến đấu M1 + 4 Skill Trái | Z/X/C/V cooldown & Energy; miễn nhiễm Logia khi `Lv >= mobLv + 3` | `fruit_id`, `fruit_mastery`, `sword_id` | Reward batch (`api.rpc_gs_claim_rewards`) check đảo & trần | Thanh cooldown skill + chữ nổi `LOGIA NÉ!` | 36 skill VFX sprite sheets + âm thanh riêng | Headless combat + test Logia |
| GS-04 | Tử trận & Hồi sinh | HP ≤ 0 đưa về cảng đảo gần nhất, cooldown hồi sinh 5s | `current_hp`, `current_energy`, `x`, `y` | Validate vị trí cảng đảo hợp lệ | Toast *"Hồi sinh tại cảng đảo!"* | Hiệu ứng ngất + ánh sáng cảng | Test chết ngoài biển về đúng đảo gần nhất |
| GS-05 | Level, XP & Cộng chỉ số | `3 điểm/cấp`, max level v4 `150`, cho phép reset stat | `level`, `xp`, `stat_points`, 4 cột chỉ số | `api.rpc_gs_add_stat`, `api.rpc_gs_reset_stats` | Modal Chỉ số `+1/+5/+20/+Max` + nút Reset | Icon 4 thuộc tính | SQL test không cộng quá `stat_points` |
| GS-06 | Gacha Trái & Trái hoang dã | Quay `400 Beli` server-side RNG theo rarity; Trái hoang spawn theo token server | `character_fruits`, `beli`, `economy_ledger` | `api.rpc_gs_roll_fruit`, `api.rpc_gs_equip_fruit`, `api.rpc_gs_claim_wild_fruit` | Animation vòng quay + tỉ lệ % rõ ràng; chặn khi offline | Icon 9 Trái + animation gacha + hào quang | Test retry không trừ 2 lần 400 Beli |
| GS-07 | Kiếm & Nâng cấp | Mua 5 kiếm từ catalogue; trang bị; nâng cấp bậc kiếm | `character_swords`, `sword_catalog` | `api.rpc_gs_buy_sword`, `api.rpc_gs_equip_sword` | Kho kiếm + so sánh sát thương | Icon & sprite cầm tay 5 vũ khí | Test mua khi thiếu Beli bị từ chối |
| GS-08 | 5 Đảo, 15+ Mob & 5 Boss | Mỗi đảo 3 biến thể mob + 1 Boss có skill AoE riêng | `island_catalog`, `unlocked_island_max` | Khóa dịch chuyển & reward đảo cao nếu chưa đủ cấp/quest | Minimap có chấm Boss & trạng thái khóa đảo | 5 tileset đảo + 15 sprite mob + 5 Boss sheet | E2E vượt từng đảo |
| GS-09 | Chuỗi Quest & NPC Cốt truyện | 15+ quest/step chia 5 đảo nối tuyến chính → Boss Tứ Hoàng | `grandsea.quests` | `api.rpc_gs_quest_accept`, `api.rpc_gs_quest_claim` | Quest banner + NPC tại cảng mỗi đảo + hội thoại | Portrait 5 NPC trưởng đảo | Golden Path quest đảo 0 → đảo 4 |
| GS-10 | AUTO & Cloud Sync | Tự đánh quái theo quest hiện tại + autosave vị trí & batch reward | `core.game_sessions`, `save_version` | Batch reward + batch snapshot + session lock | Nút `AUTO` + icon `SYNCED/OFFLINE/CONFLICT` | Icon trạng thái | Test 30 phút AUTO + ngắt 4G |
| GS-11 | Endgame Bounty & Boss Rotation | Mở sau khi hạ Boss Đảo 5; săn Truy Nã + Boss xoay tua | `bounty_score`, `endgame_trophies` | Server xác minh mỗi kill Boss Endgame | Bảng Truy Nã & cúp Boss | Huy hiệu Bounty + Cúp Boss | Golden Path vào endgame |

---

## 7. Tiêu chí hoàn thành (Golden Path)
Tạo nhân vật → Tutorial ở Đảo Khởi Đầu → Nhận quest đảo 0 → Đánh Cướp Biển lên cấp & cộng chỉ số → Quay Trái ở shop (server RNG trừ 400 Beli) → Mua kiếm → Hạ Boss Đảo 0 → Mở khóa & chèo thuyền tới Đảo 1..4 → Hạ Boss Đảo 4 (Tứ Hoàng Dung Nham) → Mở Endgame Bounty → Đóng & mở lại cửa sổ, vị trí + trái + kiếm + Beli khớp 100%.

