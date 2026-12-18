# Cơ chế Đệ Tử & Hợp Thể (`PROPOSED_DESIGN`)

> Phần khung khái niệm (Broly/Super Broly rơi Đệ tử, Trứng Mabu nở Đệ tử Mabu, Bò Mộng giảm thời gian ấp) dựa trên nguồn `REPORTED` ở `v0.1`. Các chỉ số, AI và công thức hợp thể bên dưới là **`PROPOSED_DESIGN`** để code end-to-end.

---

## 1. Nguồn sở hữu Đệ Tử

1. **Đệ tử thường:** Hạ Boss **Super Broly** (`BOSS-001` tại Rừng Đá) có xác suất rơi trực tiếp nếu người chơi chưa có Đệ tử.
2. **Đệ tử Mabu:** Hạ Boss **Hirudegarn** (`BOSS-005`) nhận **Quả Trứng Mabu** (`IT-EGG-01`). Thời gian ấp mặc định **72 giờ**, mỗi nhiệm vụ Khó/Siêu Khó của **Bò Mộng (`NPC-005`)** giảm trực tiếp **2 giờ** ấp trứng (có thể dùng Ngọc để nở nhanh). Đệ tử Mabu có hệ số cộng chỉ số khi Hợp thể cao hơn Đệ tử thường (`+15%`).

---

## 2. 4 Chế độ AI của Đệ Tử

Người chơi chuyển trạng thái Đệ tử ngay trong bảng Đệ tử hoặc phím tắt nhanh:

| Chế độ | Hành vi AI |
|---|---|
| **Đi theo (`FOLLOW`)** | Luôn bám cách Sư phụ 40–60 px, không tự đánh quái |
| **Bảo vệ (`PROTECT`)** | Tự đánh trả bất kỳ quái/Boss nào tấn công Sư phụ hoặc đứng trong bán kính 180 px |
| **Tấn công (`ATTACK`)** | Chủ động tìm quái gần nhất trong bán kính 450 px để farm liên tục |
| **Về nhà (`HOME`)** | Tạm ẩn về nhà, ngừng tiêu hao thể lực |

---

## 3. Thể lực, Trang bị & Mở khóa Chiêu thức

- **Thể lực (Stamina `0..100`):** Mỗi đòn đánh của Đệ tử trừ `0.5` thể lực. Khi thể lực về `0`, Đệ tử ngừng đánh và báo xin ăn Đậu Thần; Sư phụ dùng Đậu Thần hoặc bật Tự động cho đệ ăn sẽ hồi đầy thể lực.
- **Trang bị riêng:** Đệ tử có 5 ô đồ riêng (`ao, quan, gang, giay, rada`) + `ct` (Cải trang).
- **Mốc mở chiêu thức ngẫu nhiên:**
  - **150,000 SM:** Chiêu 1 (Đấm cơ bản của 1 trong 3 tộc ngẫu nhiên).
  - **1,500,000 SM:** Chiêu 2 (Chưởng Kamejoko / Masenko / Antomic).
  - **150,000,000 SM:** Chiêu 3 (Thái Dương Hạ San / Tái Tạo / Liên Hoàn).
  - **1,500,000,000 SM:** Chiêu 4 (Khiên Năng Lượng / Biến Khỉ / Makankosappo).

---

## 4. Hợp Thể Thường & Bông Tai Porata

| Loại Hợp Thể | Yêu cầu | Công thức cộng chỉ số (`PROPOSED_DESIGN`) | Thời gian / Cooldown |
|---|---|---|---|
| **Hợp thể thường** | Cùng hành tinh hoặc trạng thái cơ bản | `HP = MasterHP + 0.5 × DiscipleHP`<br>`ATK = MasterATK + 0.5 × DiscipleATK` | 10 phút / hồi 15 phút |
| **Bông Tai Porata (`IT-POR-01`)** | Sở hữu Bông Tai Porata (≥ 150K SM) | `HP = MasterHP + 1.0 × DiscipleHP` (+ thêm `15%` nếu là Đệ Mabu)<br>`ATK = MasterATK + 1.0 × DiscipleATK` (+ thêm `15%` nếu là Đệ Mabu) | Bật/tắt tự do (cooldown chuyển trạng thái 10 giây) |

