# Kiến trúc Database Đề xuất — PostgreSQL ERD (`PROPOSED_DESIGN`)

> Đây là mô hình thiết kế tham chiếu cho phiên bản game hoàn chỉnh kiểu NRO (mở rộng từ `dragon_soul` hiện có trên Supabase của SimPC), tuân thủ các bất biến trong `05_Reference_Architecture/reference-design-status.md` của `v0.1`.

## 1. Sơ đồ Thực thể Quan hệ (ERD)

```mermaid
erDiagram
    GAME_ACCOUNTS ||--|| CHARACTERS : owns
    CHARACTERS ||--o| DISCIPLES : has
    CHARACTERS ||--o{ CHARACTER_SKILLS : learns
    CHARACTERS ||--o{ ITEM_INSTANCES : owns
    CHARACTERS ||--o{ QUEST_PROGRESS : tracks
    CHARACTERS ||--o{ CONSIGNMENT_LISTINGS : sells
    CHARACTERS }o--o| CLANS : joins
    CLANS ||--o{ CLAN_MESSAGES : logs
    ITEM_TEMPLATES ||--o{ ITEM_INSTANCES : instantiates
    CHARACTERS ||--o{ ECONOMY_LEDGER : records
```

## 2. Nhóm bảng Thiết kế Cốt lõi

### 2.1. Dữ liệu Tĩnh (Static Catalogs — Read-Only từ Client)
- `nro_maps`: `map_code (PK)`, `name`, `planet_group`, `is_safe_zone`, `max_zones`, `req_sm`, `req_quest_code`, `portals_json`.
- `nro_skills`: `skill_code (PK)`, `planet_class`, `name`, `role_type`, `unlock_sm_req`, `max_level`, `power_curve_json`, `ki_cost_base`, `cooldown_ms`.
- `nro_item_templates`: `item_code (PK)`, `category`, `slot`, `name`, `base_stats_json`, `tradable`, `max_stack`.
- `nro_mob_templates` & `nro_boss_templates`: `entity_code (PK)`, `name`, `hp`, `atk`, `tn_factor`, `respawn_sec`, `drop_table_json`.
- `nro_quests`: `quest_code (PK)`, `step_order`, `npc_code`, `target_type`, `target_code`, `target_qty`, `rewards_json`.

### 2.2. Trạng thái Người chơi & Tài sản (Transactional State)
- `nro_characters`:
  - `id (PK)`, `game_account_id (FK UNIQUE)`, `char_name`, `planet`, `map_code`, `zone_id`, `x`, `y`
  - `sm`, `tn`, `sm_cap_tier`, `gold`, `gem_green`, `gem_pink`, `base_hp`, `base_ki`, `base_atk`, `base_def`, `crit_chance`
  - `bean_tree_level`, `tree_beans`, `last_bean_harvest_at`, `mabu_egg_hatch_at`, `save_version`
- `nro_disciples`:
  - `character_id (PK, FK)`, `disciple_type ('NORMAL'|'MABU')`, `ai_mode ('FOLLOW'|'PROTECT'|'ATTACK'|'HOME')`, `stamina`, `sm`, `tn`, `base_hp`, `base_ki`, `base_atk`, `base_def`, `skills_json`, `is_fused`, `fusion_type`
- `nro_item_instances` (**Mỗi món đồ là 1 instance có chủ sở hữu duy nhất** — chống dup đồ):
  - `id (PK uuid)`, `owner_character_id (FK)`, `item_code (FK)`, `quantity`, `location ('EQUIPPED_CHAR'|'EQUIPPED_DISCIPLE'|'BAG'|'HOME_CHEST'|'CONSIGNMENT')`, `slot_name`, `star_slots`, `max_star_slots`, `options_json`, `is_bound`
- `nro_character_skills`: `(character_id, skill_code) PK`, `current_level`, `learned_at`.
- `nro_quest_progress`: `(character_id, quest_code) PK`, `progress`, `status ('ACTIVE'|'COMPLETED')`.

### 2.3. Kinh tế, Ký gửi & Bang hội (Atomic Transactions)
- `nro_consignment_listings`: `id (PK)`, `seller_id`, `item_instance_id (UNIQUE FK)`, `currency ('GOLD'|'GEM')`, `price`, `status ('OPEN'|'SOLD'|'CANCELLED')`, `expires_at`.
- `nro_clans` & `nro_clan_members`: Tên bang, cấp bang, điểm đậu bang hội, thành viên & vai trò (`LEADER`, `DEPUTY`, `MEMBER`).
- `core.economy_ledger` & `core.game_transactions`: Ghi nhận bất biến mọi biến động Vàng/Ngọc kèm `operation_id` (Idempotency Key).

## 3. Ràng buộc An toàn (Invariants)
1. **Không số dư âm:** `CHECK (gold >= 0 AND gem_green >= 0 AND gem_pink >= 0)`.
2. **Chống nhân bản đồ (`No Item Duplication`):** Mọi thao tác **Cất/Rút Rương nhà (`HOME_CHEST`)**, **Mặc đồ**, **Ký gửi (`CONSIGNMENT`)**, **Giao dịch 2 người** đều dùng `SELECT ... FOR UPDATE` trên `nro_item_instances` trong 1 transaction PostgreSQL duy nhất.
3. **Đồng bộ Realtime Zone (nếu mở MMO nhiều người cùng map):** Sử dụng Supabase Realtime Broadcast / WebSocket Room theo khóa `map_code:zone_id` để đồng bộ tọa độ + chiêu thức, trong khi mọi thay đổi tiền/đồ/TNSM vẫn do Server RPC quyết định.

