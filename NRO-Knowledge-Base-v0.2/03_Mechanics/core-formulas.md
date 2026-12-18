# Công thức Cân bằng Cốt lõi (`PROPOSED_DESIGN`)

> [!IMPORTANT]
> Toàn bộ công thức và bảng số dưới đây mang nhãn **`PROPOSED_DESIGN`** — là hệ thống toán cân bằng do ta tự thiết kế để lập trình game hoàn chỉnh dựa trên các mô tả định tính từ `NRO-Knowledge-Base-v0.1`, **không phải** công thức nội bộ của TeaMobi.

---

## 1. Công thức Tiềm Năng Sức Mạnh (TNSM) mỗi đòn đánh

Đặc trưng cốt lõi của dòng game NRO là **đánh trúng đòn nào nhận TNSM ngay đòn đó**, tỷ lệ thuận với sát thương gây ra và giảm dần nếu SM người chơi quá chênh lệch với mục tiêu:

$$\text{TNSM}_{\text{đòn}} = \text{round}\Big(\min(\text{Dmg}_{\text{thực}}, \text{MobHP}_{\text{còn lại}}) \times \text{MobFactor} \times \text{LevelGapFactor} \times \text{BuffMult}\Big)$$

- **$\text{MobFactor}$:** Hệ số quái trong `mobs-and-bosses.csv` (1.0 cho Mộc Nhân → 12.0 cho Boss Vũ Trụ).
- **$\text{LevelGapFactor}$:**
  - Nếu `PlayerSM <= MobHP * 25`: `1.0` (tối ưu).
  - Nếu `MobHP * 25 < PlayerSM <= MobHP * 120`: `0.55`.
  - Nếu `PlayerSM > MobHP * 120`: `0.15` (chống farm quái yếu mãi ở map đầu).
- **$\text{BuffMult}$:** Tích của `(Cải trang TNSM) × (Bùa x2 TNSM) × (Sự kiện nếu có)`.
- **Phân bổ:** Nhân vật nhận `+100%` vào `SM` và `+100%` vào `TN`. Khi `Đệ tử` đánh trúng, Sư phụ nhận thêm `+50%` lượng TNSM đó.

---

## 2. Tiêu tốn Tiềm Năng (TN) khi cộng chỉ số & Mốc Giới Hạn SM

### 2.1. Chi phí cộng chỉ số gốc
| Chỉ số | Mức tăng mỗi lần (`+1`) | Giá TN mỗi lần (`PROPOSED_DESIGN`) | Giới hạn cơ bản |
|---|---|---|---|
| **HP Gốc** | `+20 HP` | `base_hp + 1000` | Theo trần giới hạn SM |
| **KI Gốc** | `+20 KI` | `base_ki + 1000` | Theo trần giới hạn SM |
| **Sức Đánh (ATK)** | `+1 ATK` | `base_atk × 100` | Theo trần giới hạn SM |
| **Giáp (DEF)** | `+1 DEF` | `20,000 + base_def × 500` | Theo trần giới hạn SM |
| **Chí mạng (CRIT)** | `+1%` | `5,000,000 × (crit + 1)` | Tối đa `10%` gốc (+ thêm từ Rađa/Đồ) |

> **Hỗ trợ cộng nhanh:** Cho phép bấm `+1`, `+10`, `+100` trong 1 RPC server có transaction để không spam request.

### 2.2. Mốc Giới Hạn Sức Mạnh (Mở tại Thần Vũ Trụ / Whis)
| Bậc Giới Hạn | Trần Sức Mạnh | Điều kiện mở khóa |
|---|---|---|
| Bậc 0 (Khởi đầu) | `1,500,000,000` (1.5 tỷ) | Mặc định khi tạo nhân vật |
| Bậc 1 | `15,000,000,000` (15 tỷ) | Gặp Thần Vũ Trụ + hoàn thành `Q-014` |
| Bậc 2 | `40,000,000,000` (40 tỷ) | Gặp Whis tại Hành Tinh Kaio + 100M Vàng |
| Bậc 3 | `80,000,000,000` (80 tỷ) | Hạ Boss Fide + 500M Vàng |
| Bậc 4 (Endgame) | `150,000,000,000` (150 tỷ) | Hoàn thành `Q-020` |

---

## 3. Công thức Sát thương, Phòng thủ & Hiệu ứng

$$\text{RawDmg} = \text{TotalATK} \times \frac{\text{SkillPowerPct}}{100} \times \text{TransformMult}$$

$$\text{FinalDmg} = \max\Big(1,\; \big(\text{RawDmg} - \text{TargetDEF} \times 0.85\big) \times \text{CritMult} \times \text{Random}(0.95, 1.05)\Big)$$

- **$\text{TotalATK}$:** `(base_atk + item_atk_sum + disciple_fusion_atk) × (1 + sum_option_atk_pct / 100)`.
- **$\text{CritMult}$:** Nếu `rand(0..100) < TotalCrit` → `2.0` (chí mạng x2), ngược lại `1.0`.
- **Hút HP / KI:** `HealHP = floor(FinalDmg × sum_option_hut_hp_pct / 100)` sau mỗi đòn trúng đích.
- **Biến Khỉ (Xayda) / Siêu Cấp:** Nhân `TransformMult = 1.5 → 2.2` và tăng `MaxHP × 1.5` trong thời gian duy trì.

---

## 4. Cây Đậu Thần (Lv.1 → Lv.10) & Đập Sao Pha Lê

### 4.1. Bảng cấp độ Cây Đậu Thần (`NPC-001`)
| Cấp | Sản lượng tối đa | Thời gian mọc 1 hạt | Lượng hồi HP/KI | Giá nâng cấp lên cấp kế tiếp |
|---|---|---|---|---|
| Lv.1 | 5 hạt | 20 giây | 500 | 5,000 Vàng |
| Lv.2 | 6 hạt | 18 giây | 1,200 | 15,000 Vàng |
| Lv.3 | 7 hạt | 16 giây | 3,000 | 45,000 Vàng |
| Lv.4 | 8 hạt | 15 giây | 7,500 | 120,000 Vàng |
| Lv.5 | 10 hạt | 12 giây | 18,000 | 350,000 Vàng |
| Lv.6 | 12 hạt | 10 giây | 40,000 | 900,000 Vàng |
| Lv.7 | 14 hạt | 9 giây | 85,000 | 2,500,000 Vàng |
| Lv.8 | 16 hạt | 8 giây | 160,000 | 7,000,000 Vàng |
| Lv.9 | 18 hạt | 7 giây | 320,000 | 18,000,000 Vàng |
| Lv.10 | 20 hạt | 6 giây | 650,000 (Full) | Tối đa |

### 4.2. Đập lỗ Sao Pha Lê tại Bà Hạt Mít (`NPC-006`)
- Mỗi món đồ (Áo, Quần, Găng, Giày, Rađa) có thể đục tối đa **7 lỗ Sao Pha Lê** (hoặc 8 lỗ cho đồ đặc biệt).
- Xác suất thành công giảm dần theo số lỗ hiện có (`Lỗ 1: 75% → Lỗ 2: 50% → Lỗ 3: 30% → Lỗ 4: 18% → Lỗ 5: 10% → Lỗ 6: 5% → Lỗ 7: 2%`).
- Đập thất bại **không mất trang bị**, chỉ tốn Vàng + Ngọc/Đá theo công thức server.

