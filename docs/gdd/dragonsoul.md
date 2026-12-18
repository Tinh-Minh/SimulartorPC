# GDD — Ngọc Rồng: Dragon Soul (v4 Vertical Slice → Full Game)

> **Trạng thái:** Phase 0 Draft — Chờ người dùng duyệt cùng Mục 18 của [implementation_plan_revision2_verified.md](../../implementation_plan_revision2_verified.md)  
> **Thể loại:** 2D Side-Scrolling Action RPG (chơi đơn đa cửa sổ, hỗ trợ AUTO treo máy)  
> **Mã nguồn tham chiếu v3:** `app/src/main/assets/games/dragonsoul/game.js` (835 dòng), `index.html` (126 dòng)

---

## 1. Tầm nhìn, Fantasy & Gameplay Pillars `[ĐỀ XUẤT V4]`

- **Fantasy người chơi:** Nhập vai chiến binh hành tinh (3 hệ tộc), bay lượn tự do, luyện Sức Mạnh & Tiềm Năng qua từng đòn đánh, mang Đệ Tử đi cùng, săn 7 Ngọc Rồng gọi Rồng Thần và treo máy cày song song nhiều tài khoản trên một màn hình giả lập PC.
- **4 trụ cột gameplay:**
  1. **Tăng tiến theo từng đòn đánh:** Mọi đòn trúng mục tiêu đều sinh `SM` & `TN` theo hệ số bản đồ và trang bị/bùa (`[ĐÃ XÁC MINH TRONG CODE v3]`, `game.js` L165–168).
  2. **Tùy biến 3 hệ tộc + trang bị + Đệ Tử + Ép sao:** Khác biệt rõ giữa 3 hệ (`earth` khống chế, `namek` hồi phục/đa tia, `saiyan` hóa thân x2 chỉ số).
  3. **Treo máy AUTO thông minh & đa nick:** Hỗ trợ cày cuốc nhiều cửa sổ cùng lúc (phím/chuột/cảm ứng + AUTO ăn đậu, nhặt drop, tung chiêu).
  4. **Săn 7 viên & Rồng Thần + Endgame Boss Rotation:** Có tuyến cốt truyện rõ từ Làng khởi đầu đến Boss cuối và vòng lặp endgame lâu dài.

### Bảng đổi tên tránh rủi ro IP (Rebrand trước Public Release) `[ĐỀ XUẤT V4]`
| Tên v3 hiện có (cần đổi khi phát hành) | Tên đề xuất trung tính (không đụng IP) | Ghi chú |
|---|---|---|
| Trái Đất / Namek / Xayda | Hệ Hào Quang (Solar) / Hệ Mộc Linh (Verdant) / Hệ Cuồng Chiến (Berserk) | Giữ nguyên bản chất 3 bộ kỹ năng |
| Làng Aru / Đồi Hoa Cúc / Rừng Nấm / Thung Lũng Tre / Đảo Kame / Hành Tinh Vegeta | Làng Khởi Nguyên / Đồi Gió Lớn / Rừng Nấm Tím / Hẻm Núi Tre / Đảo Rùa Bạc / Pháo Đài Đỏ | Map ID 0..5 giữ nguyên |
| Kamejoko / Masenko / Galick / Siêu Xayda / Rồng Thần | Long Quang Pháo / Linh Quang Tiễn / Hư Không Pháo / Bộc Phát Huyền Thoại / Thần Long Nguyện Ước | — |
| Broly / Fide / Xên Bọ Hung | Chiến Thần Cuồng Nộ / Bạo Chúa Ngân Hà / Ác Thú Giáp Xanh | Boss map 3, 4, 5 |

---

## 2. Core Loop, Session Loop & Meta Loop `[ĐỀ XUẤT V4]`

- **Core loop (30–90 giây):** Bay/chạy tìm quái → đánh thường + tung 4 kỹ năng → nhận `SM`/`TN` + nhặt Vàng/Ngọc Xanh/Ngọc Rồng → dùng Đậu Thần khi thiếu HP/KI → cộng Tiềm Năng vào `HP`/`KI`/`ATK`/`DEF`/`Crit`.
- **Session loop (5–15 phút):** Nhận nhiệm vụ từ NPC → hoàn thành mốc tiêu diệt quái/Boss → mua & trang bị đồ mới → ép sao Pha Lê → mở Đệ Tử hoặc bật Bùa x2 → mở khóa bản đồ kế tiếp.
- **Meta loop (nhiều ngày/tuần):** Hoàn thành tuyến nhiệm vụ 3 chặng (6 → 9 map) → thu thập đủ 7 viên Ngọc Rồng gọi Rồng Thần → đánh bại Boss cuối tuyến chính → mở **Endgame (Boss Rotation + Sưu tầm Cổ Vật Rồng + Tối ưu Đệ Tử)** → cày song song nhiều nick con (`core.game_accounts`).

---

## 3. Onboarding / Tutorial `[ĐỀ XUẤT V4]`

> `[ĐÃ XÁC MINH TRONG CODE v3]`: Hiện tại `dragonsoul/index.html` (L82–107) và `game.js` (L99–114) **chưa có tutorial**, chỉ có modal chọn 1 trong 3 hành tinh khi `S.created === false`.

Luồng tân thủ 5 bước bắt buộc cho nhân vật mới (`tutorial_step = 0..5`):
1. **Bước 1 — Tạo nhân vật (`DS-01`):** Nhập tên hiển thị nhân vật (3–16 ký tự), chọn 1 trong 3 hệ tộc, xem trước sprite & 4 kỹ năng, bấm xác nhận (`api.rpc_ds_create_character`).
2. **Bước 2 — Làm quen điều khiển (`DS-02`):** Hướng dẫn di chuyển trái/phải và giữ `W`/`Up` hoặc kéo joystick lên để **bay lên không trung** (hiển thị gợi ý tương ứng chuột/phím hoặc cảm ứng tùy cỡ cửa sổ).
3. **Bước 3 — Đánh quái & Đậu Thần (`DS-03`, `DS-07`):** Hạ 2 quái đầu ở Map 0 bằng Đấm (`1`/`J`) + Chưởng (`2`/`K`), thử ăn 1 Đậu Thần (`E`) hoặc thu hoạch tại Cây Đậu.
4. **Bước 4 — Cộng Tiềm Năng & Mua đồ đầu (`DS-05`, `DS-08`):** Mở bảng Chỉ số cộng ít nhất 1 lần, sau đó nhận thưởng nhiệm vụ tân thủ để mua món đồ đầu tiên (`ao_vai` 300 Vàng hoặc `gang_da` 400 Vàng).
5. **Bước 5 — Kích hoạt AUTO (`DS-16`):** Thử bật nút `AUTO (F)` trong 10 giây → đánh dấu `tutorial_done = true` trên server, mở khóa hoàn toàn cổng chuyển Map 1.

---

## 4. Số liệu v3 đã xác minh vs Mục tiêu mở rộng v4

### 4.1. Bản đồ & Progression `[ĐÃ XÁC MINH TRONG CODE v3: game.js L21–28]` + `[ĐỀ XUẤT V4]`
| Map ID | Tên v3 | Cây Đậu | Quái thường (v3: HP / ATK / SM / Vàng) | Boss v3 (HP / ATK / SM / Vàng / Ngọc) | Điều kiện mở khóa đề xuất v4 |
|---:|---|---|---|---|---|
| 0 | Làng Aru | Có | Khủng Long (140 / 8 / 95 / 45) | *Chưa có* | Mặc định (hoàn tất chọn hệ) |
| 1 | Đồi Hoa Cúc | Không | Lợn Lòi (420 / 22 / 290 / 120) | *Chưa có* | `tutorial_done` + SM ≥ 2.500 |
| 2 | Rừng Nấm | Không | Khỉ Đột (1.400 / 58 / 950 / 320) | *Đề xuất v4: King Nấm Độc* | Quest Map 1 + SM ≥ 15.000 |
| 3 | Thung Lũng Tre | Không | Quỷ Đá (4.800 / 145 / 3.200 / 880) | Siêu Broly (28.000 / 340 / 18.000 / 4.500 / 8) | Quest Map 2 + SM ≥ 60.000 |
| 4 | Đảo Kame | Có | Rùa Chiến (14.500 / 320 / 9.500 / 2.200) | Fide Đại Đế (95.000 / 760 / 58.000 / 12.000 / 18) | Hạ Boss Map 3 + SM ≥ 250.000 |
| 5 | Hành Tinh Vegeta | Không | Lính Fide (46.000 / 780 / 32.000 / 6.500) | Xên Bọ Hung (320.000 / 1.850 / 210.000 / 38.000 / 40) | Hạ Boss Map 4 + SM ≥ 1.000.000 |
| 6–8 *(Mở rộng v4 sau Vertical Slice)* | Hang Cổ Đại / Thánh Địa / Hư Không | Tùy map | 6 loại quái mới chia 2 dạng/map | Boss Chặng Cuối Tuyến Chính (Mục 21.2: 12+ mob, 3–6 boss) | Hoàn thành chặng trước + Quest cốt truyện |

### 4.2. Công thức & Giới hạn đã xác minh (`game.js` L70–86, L156–210, L294–307, L347–411)
- **Tổng chỉ số:** `starBonus = 1 + stars * 0.14` (stars `0..7`, giá ép `(stars+1)*1800` Vàng); biến hình Super (hệ Xayda) nhân `x2` HP & ATK trong `25s`; bùa x2 nhân `2.0x` TNSM (`Cải trang Chiến Binh x1.5`, `Cải trang Thần Vũ Trụ x2.5`).
- **TNSM mỗi đòn trúng:** `max(8, floor(mob.sm * 0.22 * tnsmMult))`; Đệ Tử đánh thêm `+60%` vào `discipleSm`.
- **Chi phí cộng TN:**
  - `HP (+40)`: `floor(baseHp * 1.2)`
  - `KI (+35)`: `floor(baseKi * 1.2)`
  - `ATK (+5)`: `floor(baseAtk * 18)`
  - `DEF (+3)`: `floor(500 + baseDef * 90)`
  - `Crit (+1%, trần 65%)`: `floor(1500 + critChance * 900)`
- **Chết/Hồi sinh (`game.js` L688–692):** Khi `curHp <= 0`, v3 hồi 100% HP/KI về đầu map (`x = 140`). **Đề xuất v4:** giữ hồi sinh an toàn để treo AUTO không bị kẹt, nhưng áp cooldown hồi sinh 5 giây tại điểm an toàn (tránh spam farm điểm chết) và reset chuỗi combo kill hiện tại.

---

## 5. Economy Balance & Anti-Inflation `[ĐỀ XUẤT V4 — CẦN PLAYTEST]`

| Hạng mục | Nguồn vào (Faucet) / Tiêu ra (Sink) | Tốc độ mục tiêu (playtest) | Kiểm soát phía Server (RPC) |
|---|---|---|---|
| **Vàng (Gold)** | Faucet: drop từ mob/boss (`reward batch` mỗi 30–60s), thưởng Quest | Tân thủ đạt 300–500V trong 5 phút đầu; map cuối ~30k–80k V/phút | Server tính từ số kill hợp lệ theo thời gian thực giữa 2 lần claim; có trần phút/giờ |
| **Tiêu Vàng (Sink)** | Mua 8 trang bị vàng (`300..60.000V`), ép sao Pha Lê `1..7★` tổng `50.400V`, sửa/mua thêm Đậu | Chi hết ~50–65% lượng Vàng farm trong giai đoạn cày chính | `api.rpc_ds_buy_item`, `api.rpc_ds_upgrade_star` |
| **Ngọc Xanh (Gem)** | Faucet: Boss, Quest chặng, 14% rơi từ mob, Điều ước Rồng Thần (`+120`) | 20–50 Ngọc/giờ chơi tích cực | Không cho client tự cộng Ngọc; mọi drop Ngọc do server roll theo reward batch |
| **Tiêu Ngọc (Sink)** | Mở Đệ Tử (`20`), Bùa x2 5 phút (`5`), Cải trang (`25`, `90`), Reset chỉ số (`15` - mới) | Tích ~15–20 phút đủ 1 lần Bùa hoặc Cải trang đầu sau 1–2 ngày | `api.rpc_ds_unlock_disciple`, `api.rpc_ds_buy_buff` (lưu `expires_at` giờ DB) |

---

## 6. Tuyến Nhiệm vụ Chính & Endgame Loop `[ĐỀ XUẤT V4]`

1. **Nhiệm vụ Tân thủ (Map 0):** 5 bước onboarding → thưởng `400 Vàng + 5 Ngọc Xanh`.
2. **Chặng 1 — Thử thách Thung Lũng (Map 1 → Map 3):** Diệt Lợn Lòi (15), Khỉ Đột (20), Quỷ Đá (25) → hạ **Boss Map 3** → mở Đảo Kame & danh hiệu Tân Binh.
3. **Chặng 2 — Cơn bão Đại Dương & Cuộc xâm lăng (Map 4 → Map 5):** Diệt Rùa Chiến (30), hạ **Boss Map 4**, thu thập ít nhất 3 viên Ngọc Rồng khác nhau → tiến vào Map 5 đánh bại **Boss Map 5**.
4. **Chặng 3 — Lời nguyền Hư Không (Map 6–8, post-VS):** Hoàn tất thu thập **7 viên Ngọc Rồng & Gọi Rồng Thần lần 1**, hạ Boss cuối tuyến chính → mở khóa **Endgame**.
5. **Endgame Loop:**
   - **Boss Rotation theo giờ server:** Mỗi 2 giờ xoay tua 1 Siêu Boss mang tỷ lệ rơi mảnh Cổ Vật Rồng cao và rương trang bị hiếm.
   - **Bộ sưu tập Cổ Vật & Ép Sao/Phẩm chất cao cấp** (mở rộng bảng sở hữu tách khỏi slot đang mặc `character_equipment`).
   - **Đào tạo Đệ Tử nâng cao** (mở khóa kỹ năng riêng cho Đệ Tử khi đạt mốc SM).

---

## 7. Ma trận Truy vết Tính năng End-to-End (9 Cột — Bắt buộc đủ 100%)

> Quy tắc Mục 29.2: Mọi tính năng chỉ được coi là hoàn thành khi đủ cả 9 cột và Pass test. Số liệu phần v4 là `[ĐỀ XUẤT V4]`.

| ID | Cơ chế | Luật & Công thức | Bảng / Cột Dữ liệu | RPC / Validation Server | UI & Trạng thái lỗi | Asset cần có | Test (Unit / E2E) | Phạm vi mốc |
|---|---|---|---|---|---|---|---|---|
| DS-01 | Tạo nhân vật | Chọn 1 trong 3 hệ (`earth`/`namek`/`saiyan`), tên 3–16 ký tự | `dragonsoul.characters` (`created`, `planet`, `char_name`) | `api.rpc_ds_create_character` — chỉ chạy 1 lần khi `created=false` | Modal 3 hệ + ô tên + preview sprite; lỗi trùng/cấm từ | 3 portrait + 3 sprite đứng | Unit validation + E2E tạo mới | **Vertical Slice** |
| DS-02 | Di chuyển & Bay | Tốc độ ngang 225px/s; bay tốn `6 KI/s` khi `mv.y < -0.25` | `x`, `y`, `map_id` (snapshot) | `api.rpc_save_game_states` check `map_id` đã unlock & bounds `0..MAP_W` | Joystick / `WASD` + mũi tên; hết KI không bay cao được | Sprite run, fly, dust VFX | Unit physics bounds | **Vertical Slice** |
| DS-03 | Chiến đấu & 4 Skill | Đánh thường + Skill 2/3/4 theo hệ tộc, cooldown & tiêu KI | `current_hp`, `current_ki`, `sm`, `tn` | Kill/TNSM gửi qua `api.rpc_ds_claim_rewards` (reward batch) | Cụm 5 nút skill hiển thị cooldown; toast *"Hết KI"* | Sprite attack/cast + VFX 4 chiêu/hệ + SFX | Headless combat + E2E hit/skill | **Vertical Slice** |
| DS-04 | Tử trận & Hồi sinh | HP ≤ 0 → về điểm an toàn đầu map (`x=140`), cooldown 5s | `current_hp`, `current_ki`, `x`, `y` | Server reset HP/KI hoặc validate checkpoint | Banner *"Đã hồi sinh tại đầu bản đồ"* | Sprite hurt/death + flash hồi sinh | Unit death reset | **Vertical Slice** |
| DS-05 | Cộng Tiềm Năng | 5 dòng công thức v3, Crit trần `65%`; cho phép reset bằng Ngọc | `base_hp/ki/atk/def`, `crit_chance`, `tn`, `gem` | `api.rpc_ds_spend_tn`, `api.rpc_ds_reset_stats` (trừ TN/Gem atomic) | Modal Chỉ số `+1/+10/+50` + nút Reset; báo *"Thiếu TN"* | Icon 5 chỉ số | SQL test âm TN/vượt trần 65% | **Vertical Slice** |
| DS-06 | Quái & Boss | HP/ATK/SM/Drop table từng map; hồi sinh 4.2s (mob) / 14s (boss) | Catalogue server (map/mob/boss) | Server xác nhận tỷ lệ drop vàng/ngọc/Ngọc Rồng trong batch | Thanh HP mob/boss, chữ nổi sát thương, rung màn hình | ≥12 sprite mob, 3–6 boss (VS: 3 mob, 1 boss) | E2E hạ boss nhận thưởng | **Vertical Slice (3 mob, 1 boss)** → Full |
| DS-07 | Cây Đậu Thần | Cây mọc tối đa 10 hạt theo mốc thời gian server; ăn hồi 100% HP/KI | `beans`, `tree_beans`, `last_bean_harvest_at` | `api.rpc_ds_harvest_beans`, `api.rpc_ds_eat_bean` (dùng `now()`) | Icon hạt đậu + số lượng trên nút `E`; báo *"Hết Đậu"* | Sprite cây đậu 2 giai đoạn + icon đậu + SFX heal | Test chỉnh giờ điện thoại không sinh thêm đậu | **Vertical Slice** |
| DS-08 | Hành trang & Shop | Phân biệt **túi đồ sở hữu** (`character_inventory`) ≠ **đang mặc** (`character_equipment`) | `character_inventory`, `character_equipment`, `equipment_catalog` | `api.rpc_ds_buy_item`, `api.rpc_ds_equip_item` (trừ tiền server, idempotency) | Tabs Cửa hàng / Hành trang; so sánh chỉ số; báo *"Không đủ tiền"* | Icon 10+ trang bị & cải trang | Test retry mua 2 lần cùng `operation_id` | **Vertical Slice (3+ món)** → Full |
| DS-09 | Ép Sao Pha Lê | Tối đa `7★`, giá `(stars+1)*1800` Vàng, `+14%` HP & SĐ mỗi sao | `stars`, `gold` | `api.rpc_ds_upgrade_star` (lock row + ledger) | Thanh tiến độ `★` + hiệu ứng ép sao | Icon sao pha lê + VFX lóe sáng | Test biên `stars=7` không cho ép thêm | **Vertical Slice** |
| DS-10 | Đệ Tử | Mở bằng `20 Ngọc Xanh` hoặc Rồng Thần; đánh phụ nhận `+60%` TNSM | `has_disciple`, `disciple_sm` | `api.rpc_ds_unlock_disciple` + cộng `disciple_sm` trong reward batch | Toggle hiện/theo sau, chỉ số Đệ Tử | Sprite Đệ Tử riêng (idle/fly/attack) | E2E mở Đệ Tử & lưu cloud | **Full Dragon Soul** |
| DS-11 | Bùa Trí Tuệ x2 | Tốn `5 Ngọc Xanh`, cộng `300s` vào `buff_expires_at` (theo DB clock) | `buff_type`, `buff_expires_at` (`timestamptz`) | `api.rpc_ds_buy_buff` (tính `GREATEST(buff_expires_at, now()) + 300s`) | Đồng hồ đếm ngược trên HUD từ timestamp server | Icon bùa + aura xanh | Test đổi giờ điện thoại không kéo dài bùa | **Full Dragon Soul** |
| DS-12 | 7 Ngọc Rồng & Rồng Thần | Đủ `1★..7★ >= 1` → trừ mỗi loại 1 viên → chọn 1 trong 4 điều ước | `dragon_ball_inventory` (`character_id`, `star`, `quantity`) | `api.rpc_ds_summon_dragon(wish_code, operation_id)` | Dãy 7 viên phát sáng + modal chọn ước + cảnh Rồng Thần | Icon 7 viên + sprite/animation Rồng Thần + bầu trời tối | SQL test thiếu 1 viên bị từ chối | **Full Dragon Soul** |
| DS-13 | Cổng Map & Dịch chuyển | Đi bộ qua cổng hoặc Dịch chuyển nhanh tới map đã mở khóa | `unlocked_map_max`, `map_id` | Validate `map_id <= unlocked_map_max` khi save & claim reward | Bản đồ các khu vực hiển thị khóa/mở + điều kiện | Tileset + nền parallax 6–9 map + cổng ánh sáng | Test cố hack nhảy map chưa mở bị từ chối | **Vertical Slice (2 map)** → Full |
| DS-14 | Tuyến Nhiệm vụ & NPC | Chuỗi Quest chính + Quest lặp từng map, NPC giao/trả | `dragonsoul.quests`, `npc_dialogs` (client asset) | `api.rpc_ds_quest_accept`, `api.rpc_ds_quest_claim` | Khung thoại NPC, Quest Tracker gọn ở góc HUD | Portrait NPC + dấu `!`/`?` | Golden Path quest 1 → boss cuối | **Vertical Slice (3–5 bước)** → Full |
| DS-15 | AUTO Treo Máy | Tự ăn đậu (<35% HP / <20% KI), nhặt drop, đánh skill; cài đặt phạm vi | `auto_farm` (preference), session active | Reward batch có trần kill/phút & kiểm tra session lease | Nút `AUTO` + tùy chọn bộ lọc nhặt/ăn đậu; cảnh báo offline | Icon trạng thái AUTO | E2E treo 4 cửa sổ song song 30 phút | **Vertical Slice** → Full |
| DS-16 | Endgame Boss Rotation | Mở sau Boss cuối tuyến chính; xoay tua Siêu Boss theo giờ server + Cổ Vật | `endgame_unlocked`, `endgame_relics` | `api.rpc_ds_endgame_claim` | Bảng đếm ngược Boss Rotation + bộ sưu tập Cổ Vật | Sprite Siêu Boss + icon Cổ Vật | E2E hoàn thành tuyến chính → vào endgame | **Full Dragon Soul** |
| DS-17 | Cài đặt & Điều khiển | Chỉnh âm lượng, phím tắt `1-4/J-L-U-E-F`, scale HUD cho cửa sổ nhỏ | `ui_prefs` (local + snapshot) | Chỉ validate kích thước JSON snapshot | Modal Cài đặt responsive | Icon bánh răng/loa | Kiểm tra cửa sổ nhỏ `240x170dp` không vỡ UI | **Vertical Slice** |
| DS-18 | Tài khoản Con, Cloud Sync & Legacy Import | `bootstrap` async, session lock, offline fallback, conflict UI, import v3 1 lần | `core.game_accounts`, `core.game_sessions`, `core.legacy_import_receipts` | `api.rpc_login_game_account`, `api.rpc_save_game_states`, `api.rpc_import_legacy_save` | Login/Register overlay + huy hiệu `SYNCED/OFFLINE/CONFLICT` | Logo + icon trạng thái sync | Security/RLS tests + 4 cửa sổ đồng thời | **Phase 3 + Vertical Slice** |

---

## 8. Tiêu chí hoàn thành (Golden Path & Acceptance)

- **Vertical Slice (v4.0.0):** 1 hệ thống nhân vật hoàn chỉnh ở 1 hành tinh, 2 map liền nhau, 3 loại quái, 1 Boss, quest tân thủ 5 bước, 1 shop với ≥3 món mua/mặc + ép sao, artwork sprite/tileset/VFX/audio thật (không dùng hình chữ nhật placeholder), full cloud save/load + 4 cửa sổ 4 nick không lỗi hiệu năng.
- **Full Dragon Soul (v4.x):** Toàn bộ DS-01 → DS-18 chạy xanh kịch bản Golden Path tự động từ Tạo nhân vật → Hạ Boss cuối → Mở Endgame → Đóng/mở app dữ liệu khớp 100%.

