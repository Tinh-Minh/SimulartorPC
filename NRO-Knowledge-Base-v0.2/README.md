# NRO Knowledge Base — Design & Catalog Pack v0.2

**Mục tiêu bản v0.2:** Mở rộng từ nền tảng nghiên cứu `NRO-Knowledge-Base-v0.1` thành **bộ đặc tả đầy đủ để lập trình game hoàn chỉnh** (dành cho bản game RPG/MMO lấy cảm hứng từ Ngọc Rồng Online trong hệ sinh thái SimPC), đồng thời giữ nguyên kỷ luật tách bạch nguồn chứng cứ của `v0.1`.

## Quy tắc phân loại dữ liệu (Bắt buộc)

Mọi dòng dữ liệu và công thức trong `v0.2` đều phân biệt rõ 2 lớp:

1. **Lớp sự thật / tài liệu tham chiếu (`REPORTED` / `VERIFIED` từ `v0.1`):**
   - Tên hành tinh, tên NPC/Boss/Map/Cơ chế chung lấy từ trang chủ và thông báo chính thức của TeaMobi (đã ghi trong `NRO-Knowledge-Base-v0.1`).
2. **Lớp thiết kế đề xuất cho game tự build (`PROPOSED_DESIGN`):**
   - Toàn bộ ID nội bộ, tọa độ map, bảng chiêu thức 7 cấp, chỉ số trang bị, drop table, chuỗi 20 nhiệm vụ chính tuyến, công thức TNSM/sát thương/đập đồ và schema PostgreSQL.
   - **Lưu ý:** Những con số `PROPOSED_DESIGN` là thông số cân bằng do ta tự thiết kế để code game chạy được end-to-end, **không phải** công thức bí mật hay database nội bộ của TeaMobi.

## Cấu trúc thư mục `v0.2`

- `README.md` & `CHANGELOG.md` — Quy ước và lịch sử thay đổi.
- `02_Entity_Catalog/`
  - `maps-and-portals.csv` — 18 bản đồ & đồ thị cổng dịch chuyển (3 hành tinh + Trung tâm + Namek/Nappa/Fide/Cold/Vũ Trụ).
  - `classes-and-skills.csv` — 3 tộc (Trái Đất, Namếc, Xayda) & 21 kỹ năng (Lv.1 → Lv.7).
  - `items-and-options.csv` — Trang bị 6 slot, Đậu Thần Lv.1–10, Sao Pha Lê, Bùa, Ngọc Rồng 1★–7★, Bông Tai Porata & bảng Option.
  - `mobs-and-bosses.csv` — Quái thường theo map & chuỗi Boss (Broly, Kuku/Mập/Rambo, Tiểu Đội Sát Thủ, Fide, Xên, Boss Vũ Trụ).
  - `npcs-and-services.csv` — 13 NPC cốt lõi, vị trí map & cây menu dịch vụ.
- `03_Mechanics/`
  - `core-formulas.md` — 4 bộ công thức lõi (TNSM mỗi đòn đánh, cộng TN theo bậc, Sát thương/Giáp/Biến hình, Đậu thần & Đập sao).
  - `disciple-and-fusion.md` — Cơ chế Đệ tử, 4 chế độ AI, thể lực, mở chiêu & Hợp thể Porata.
  - `main-quest-chain.csv` — Chuỗi 20 nhiệm vụ chính tuyến từ sơ sinh đến Boss cuối.
- `05_Reference_Architecture/`
  - `postgresql-erd-and-schema.md` — Sơ đồ ERD Mermaid & thiết kế bảng PostgreSQL đầy đủ (Account, Character, Inventory 6 slot + Rương nhà, Đệ tử, Quest, Zone, Giao dịch/Ký gửi, Ledger).

