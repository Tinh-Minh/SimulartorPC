-- ============================================================================
-- SimPC v4.2.0 — Migration 0007: NRO Knowledge Base v0.2 Expansion (Dragon Soul)
-- Non-destructive additive migration expanding maps, 3-class skills, 6+1 slots,
-- bean tree Lv.1-10, crystal sockets, home chest, disciple AI + fusion, and
-- 20 mainline quests.
-- ============================================================================

-- 1. Extend dragonsoul.characters with v0.2 progression & state columns
ALTER TABLE dragonsoul.characters
  ADD COLUMN IF NOT EXISTS current_map_code text NOT NULL DEFAULT 'MAP-002',
  ADD COLUMN IF NOT EXISTS unlocked_maps_json jsonb NOT NULL DEFAULT '["MAP-001","MAP-002","MAP-003","MAP-004","MAP-005","MAP-006","MAP-007","MAP-008"]'::jsonb,
  ADD COLUMN IF NOT EXISTS bean_tree_level smallint NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS sm_cap_tier smallint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS disciple_type text NOT NULL DEFAULT 'NORMAL',
  ADD COLUMN IF NOT EXISTS disciple_ai_mode text NOT NULL DEFAULT 'PROTECT',
  ADD COLUMN IF NOT EXISTS disciple_stamina numeric(5,2) NOT NULL DEFAULT 100.0,
  ADD COLUMN IF NOT EXISTS is_fused boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS porata_owned boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS active_quest_code text NOT NULL DEFAULT 'Q-001',
  ADD COLUMN IF NOT EXISTS active_quest_progress integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS completed_quests_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS learned_skills_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS ext_gear_json jsonb NOT NULL DEFAULT '{"quan":null,"giay":null,"bay":null}'::jsonb,
  ADD COLUMN IF NOT EXISTS ext_inventory_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS home_chest_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS item_sockets_json jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 2. Static v0.2 Catalog Tables (Maps, Skills, Extended Items, Quests)
CREATE TABLE IF NOT EXISTS dragonsoul.v2_map_catalog (
  map_code text PRIMARY KEY,
  name text NOT NULL,
  planet_group text NOT NULL,
  is_safe_zone boolean NOT NULL DEFAULT false,
  req_sm bigint NOT NULL DEFAULT 0,
  mob_gold bigint NOT NULL DEFAULT 45,
  mob_tn_factor numeric(5,2) NOT NULL DEFAULT 1.0,
  boss_code text
);

INSERT INTO dragonsoul.v2_map_catalog (map_code, name, planet_group, is_safe_zone, req_sm, mob_gold, mob_tn_factor, boss_code)
VALUES
  ('MAP-001', 'Nhà Ông Gohan',          'Trái Đất',   true,  0,        15,   1.0,  NULL),
  ('MAP-002', 'Làng Aru',               'Trái Đất',   true,  0,        25,   1.0,  NULL),
  ('MAP-003', 'Làng Mori',              'Namếc',      true,  0,        25,   1.0,  NULL),
  ('MAP-004', 'Làng Kakarot',           'Xayda',      true,  0,        25,   1.0,  NULL),
  ('MAP-005', 'Rừng Bamboo',            'Trái Đất',   false, 1500,     60,   1.2,  NULL),
  ('MAP-006', 'Thung Lũng Namếc',       'Namếc',      false, 1500,     65,   1.2,  NULL),
  ('MAP-007', 'Đảo Kame',               'Trung Tâm',  true,  5000,     0,    1.0,  NULL),
  ('MAP-008', 'Núi Appule',             'Xayda',      false, 1500,     70,   1.25, NULL),
  ('MAP-009', 'Đông Karin',             'Trung Tâm',  false, 15000,    160,  1.6,  NULL),
  ('MAP-010', 'Tháp Karin & Thần Điện', 'Trung Tâm',  true,  50000,    0,    1.0,  NULL),
  ('MAP-011', 'Rừng Đá',                'Trung Tâm',  false, 40000,    340,  2.0,  'BOSS-001'),
  ('MAP-012', 'Hành Tinh Kaio',         'Thần Giới',  true,  150000,   0,    1.0,  NULL),
  ('MAP-013', 'Thung Lũng Nappa',       'Hành Tinh Fide', false, 120000, 750, 2.8, 'BOSS-002'),
  ('MAP-014', 'Vực Cấm',                'Hành Tinh Fide', false, 450000, 1400, 3.5,'BOSS-003'),
  ('MAP-015', 'Thành Phố Vegeta',       'Tương Lai',  false, 1500000,  2800, 5.0,  'BOSS-004'),
  ('MAP-016', 'Hành Tinh Cold',         'Tương Lai',  false, 12000000, 5500, 7.5,  NULL),
  ('MAP-017', 'Võ Đài Đại Hội',         'Thần Giới',  true,  50000,    0,    1.0,  NULL),
  ('MAP-018', 'Đấu Trường Vũ Trụ',      'Vũ Trụ',     false, 50000000, 12000,12.0, 'BOSS-006')
ON CONFLICT (map_code) DO UPDATE SET
  name = EXCLUDED.name,
  req_sm = EXCLUDED.req_sm,
  mob_gold = EXCLUDED.mob_gold,
  mob_tn_factor = EXCLUDED.mob_tn_factor;

CREATE TABLE IF NOT EXISTS dragonsoul.v2_skill_catalog (
  skill_code text PRIMARY KEY,
  planet_class text NOT NULL,
  name text NOT NULL,
  unlock_sm_req bigint NOT NULL DEFAULT 0,
  book_cost_gold bigint NOT NULL DEFAULT 0,
  max_level smallint NOT NULL DEFAULT 7
);

INSERT INTO dragonsoul.v2_skill_catalog (skill_code, planet_class, name, unlock_sm_req, book_cost_gold)
VALUES
  ('SK-TD-01', 'earth',  'Dragon',               0,       0),
  ('SK-TD-02', 'earth',  'Kamejoko',             5000,    5000),
  ('SK-TD-03', 'earth',  'Thái Dương Hạ San',    30000,   25000),
  ('SK-TD-04', 'earth',  'Quả Cầu Kênh Khi',     250000,  250000),
  ('SK-TD-05', 'earth',  'Kaioken',              50000,   40000),
  ('SK-TD-06', 'earth',  'Khiên Năng Lượng',     150000,  120000),
  ('SK-NM-01', 'namek',  'Demon',                0,       0),
  ('SK-NM-02', 'namek',  'Masenko',              5000,    5000),
  ('SK-NM-03', 'namek',  'Trị Thương',           25000,   20000),
  ('SK-NM-04', 'namek',  'Makankosappo',         200000,  200000),
  ('SK-NM-05', 'namek',  'Liên Hoàn',            60000,   55000),
  ('SK-NM-06', 'namek',  'Khiên Năng Lượng',     150000,  120000),
  ('SK-XD-01', 'saiyan', 'Galick',               0,       0),
  ('SK-XD-02', 'saiyan', 'Antomic',              5000,    5000),
  ('SK-XD-03', 'saiyan', 'Biến Khỉ',             120000,  120000),
  ('SK-XD-04', 'saiyan', 'Tái Tạo Năng Lượng',   40000,   35000),
  ('SK-XD-05', 'saiyan', 'Tự Phát Nổ',           400000,  300000),
  ('SK-XD-06', 'saiyan', 'Khiên Năng Lượng',     150000,  120000)
ON CONFLICT (skill_code) DO UPDATE SET
  name = EXCLUDED.name,
  unlock_sm_req = EXCLUDED.unlock_sm_req,
  book_cost_gold = EXCLUDED.book_cost_gold;

CREATE TABLE IF NOT EXISTS dragonsoul.v2_ext_item_catalog (
  item_code text PRIMARY KEY,
  slot text NOT NULL CHECK (slot IN ('quan', 'giay', 'bay')),
  name text NOT NULL,
  hp integer NOT NULL DEFAULT 0,
  ki integer NOT NULL DEFAULT 0,
  atk integer NOT NULL DEFAULT 0,
  def integer NOT NULL DEFAULT 0,
  currency text NOT NULL CHECK (currency IN ('GOLD', 'GEM')),
  price integer NOT NULL DEFAULT 0
);

INSERT INTO dragonsoul.v2_ext_item_catalog (item_code, slot, name, hp, ki, atk, def, currency, price)
VALUES
  ('IT-QN-01', 'quan', 'Quần Vải Thô',        220,   0,     0,   4,   'GOLD', 300),
  ('IT-QN-02', 'quan', 'Quần Giáp Chiến',     2400,  0,     0,   35,  'GOLD', 4500),
  ('IT-QN-03', 'quan', 'Quần Thần Linh',      28000, 0,     0,   180, 'GOLD', 48000),
  ('IT-GI-01', 'giay', 'Giày Nhựa',           0,     180,   0,   3,   'GOLD', 300),
  ('IT-GI-02', 'giay', 'Giày Chiến Binh',     0,     1800,  0,   28,  'GOLD', 4200),
  ('IT-GI-03', 'giay', 'Giày Thần Linh',      0,     22000, 0,   140, 'GOLD', 44000),
  ('IT-FLY-01','bay',  'Cân Đẩu Vân',         500,   500,   0,   0,   'GEM',  15)
ON CONFLICT (item_code) DO NOTHING;

CREATE TABLE IF NOT EXISTS dragonsoul.v2_quest_catalog (
  quest_code text PRIMARY KEY,
  step_order integer NOT NULL,
  title text NOT NULL,
  target_qty integer NOT NULL DEFAULT 1,
  min_sm_req bigint NOT NULL DEFAULT 0,
  reward_gold bigint NOT NULL DEFAULT 0,
  reward_gem bigint NOT NULL DEFAULT 0,
  reward_sm_tn bigint NOT NULL DEFAULT 0,
  unlocks_map_code text,
  next_quest_code text
);

INSERT INTO dragonsoul.v2_quest_catalog (quest_code, step_order, title, target_qty, min_sm_req, reward_gold, reward_gem, reward_sm_tn, unlocks_map_code, next_quest_code)
VALUES
  ('Q-001', 1,  'Làm quen thế giới',            5,  0,        500,      2,   500,       NULL,      'Q-002'),
  ('Q-002', 2,  'Hái Đậu Thần tại nhà',         1,  0,        600,      2,   800,       'MAP-005', 'Q-003'),
  ('Q-003', 3,  'Săn quái sơ cấp',              10, 1500,     1500,     3,   2500,      NULL,      'Q-004'),
  ('Q-004', 4,  'Trang bị hành trang đầu tiên', 1,  3000,     2000,     5,   4000,      'MAP-009', 'Q-005'),
  ('Q-005', 5,  'Gặp Quy Lão tại Đảo Kame',     1,  5000,     3000,     5,   6000,      'MAP-011', 'Q-006'),
  ('Q-006', 6,  'Thử thách Đông Karin',         20, 15000,    8000,     8,   18000,     'MAP-010', 'Q-007'),
  ('Q-007', 7,  'Lĩnh ngộ Chiêu thức Chưởng',   1,  20000,    10000,    10,  25000,     NULL,      'Q-008'),
  ('Q-008', 8,  'Vượt Rừng Đá',                 30, 40000,    22000,    12,  60000,     'MAP-013', 'Q-009'),
  ('Q-009', 9,  'Bái kiến Thượng Đế',           1,  50000,    30000,    15,  80000,     'MAP-012', 'Q-010'),
  ('Q-010', 10, 'Chạm trán Super Broly',        1,  80000,    50000,    20,  150000,    NULL,      'Q-011'),
  ('Q-011', 11, 'Tiến quân Thung Lũng Nappa',   50, 120000,   80000,    20,  250000,    'MAP-014', 'Q-012'),
  ('Q-012', 12, 'Hạ Kuku / Mập / Rambo',        3,  200000,   150000,   25,  500000,    NULL,      'Q-013'),
  ('Q-013', 13, 'Đối đầu Tiểu Đội Sát Thủ',     1,  450000,   350000,   35,  1200000,   'MAP-015', 'Q-014'),
  ('Q-014', 14, 'Thỉnh giáo Thần Vũ Trụ',       1,  600000,   400000,   40,  1800000,   NULL,      'Q-015'),
  ('Q-015', 15, 'Đánh bại Fide Đại Ca',         1,  1500000,  800000,   50,  4500000,   NULL,      'Q-016'),
  ('Q-016', 16, 'Bí mật Thành Phố Vegeta',      1,  3500000,  1500000,  60,  9000000,   'MAP-016', 'Q-017'),
  ('Q-017', 17, 'Chinh phục Hành Tinh Cold',    80, 12000000, 3500000,  80,  25000000,  NULL,      'Q-018'),
  ('Q-018', 18, 'Đập Sao Pha Lê đầu tiên',      1,  15000000, 5000000,  80,  30000000,  'MAP-018', 'Q-019'),
  ('Q-019', 19, 'Thu thập 7 Ngọc Rồng',         1,  25000000, 10000000, 120, 60000000,  NULL,      'Q-020'),
  ('Q-020', 20, 'Chiến Binh Vũ Trụ Tối Thượng', 1,  50000000, 25000000, 200, 150000000, NULL,      'DONE')
ON CONFLICT (quest_code) DO UPDATE SET
  title = EXCLUDED.title,
  target_qty = EXCLUDED.target_qty,
  reward_gold = EXCLUDED.reward_gold,
  reward_gem = EXCLUDED.reward_gem,
  reward_sm_tn = EXCLUDED.reward_sm_tn;

ALTER TABLE dragonsoul.v2_map_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE dragonsoul.v2_skill_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE dragonsoul.v2_ext_item_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE dragonsoul.v2_quest_catalog ENABLE ROW LEVEL SECURITY;

-- 3. New Server-Authoritative v0.2 Dragon Soul RPCs

-- 3A. Upgrade Bean Tree (Lv.1 -> Lv.10)
CREATE OR REPLACE FUNCTION api.rpc_ds_upgrade_bean_tree(
  p_session_id uuid,
  p_operation_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_idem jsonb;
  v_c dragonsoul.characters;
  v_cost bigint;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, '{"action":"UPGRADE_BEAN_TREE"}'::jsonb);
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  IF v_c.bean_tree_level >= 10 THEN RAISE EXCEPTION 'BEAN_TREE_MAX_LEVEL'; END IF;

  v_cost := CASE v_c.bean_tree_level
    WHEN 1 THEN 5000
    WHEN 2 THEN 15000
    WHEN 3 THEN 45000
    WHEN 4 THEN 120000
    WHEN 5 THEN 350000
    WHEN 6 THEN 900000
    WHEN 7 THEN 2500000
    WHEN 8 THEN 7000000
    ELSE 18000000
  END;

  IF v_c.gold < v_cost THEN RAISE EXCEPTION 'INSUFFICIENT_GOLD'; END IF;

  UPDATE dragonsoul.characters
  SET gold = gold - v_cost,
      bean_tree_level = bean_tree_level + 1,
      save_version = save_version + 1
  WHERE id = v_c.id;

  INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
  VALUES (v_s.game_account_id, 'dragonsoul', 'GOLD', -v_cost, v_c.gold - v_cost, 'DS_UPGRADE_BEAN_TREE', p_operation_id);

  v_res := jsonb_build_object('bean_tree_level', v_c.bean_tree_level + 1, 'cost', v_cost, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'dragonsoul', 'DS_UPGRADE_BEAN_TREE', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

-- 3B. Learn or Upgrade Class Skill (Lv.1 -> Lv.7)
CREATE OR REPLACE FUNCTION api.rpc_ds_learn_or_upgrade_skill(
  p_session_id uuid,
  p_skill_code text,
  p_operation_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_idem jsonb;
  v_c dragonsoul.characters;
  v_sk dragonsoul.v2_skill_catalog;
  v_cur_lv integer;
  v_cost bigint;
  v_new_skills jsonb;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('skill', p_skill_code));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  SELECT * INTO v_sk FROM dragonsoul.v2_skill_catalog WHERE skill_code = p_skill_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'SKILL_NOT_FOUND'; END IF;
  IF v_sk.planet_class <> v_c.planet THEN RAISE EXCEPTION 'PLANET_MISMATCH'; END IF;
  IF v_c.sm < v_sk.unlock_sm_req THEN RAISE EXCEPTION 'INSUFFICIENT_SM'; END IF;

  v_cur_lv := COALESCE((v_c.learned_skills_json->>p_skill_code)::int, 0);
  IF v_cur_lv >= v_sk.max_level THEN RAISE EXCEPTION 'SKILL_MAX_LEVEL'; END IF;

  v_cost := GREATEST(1000, v_sk.book_cost_gold * (v_cur_lv + 1));
  IF v_cur_lv = 0 AND v_sk.book_cost_gold = 0 THEN v_cost := 0; END IF;
  IF v_c.gold < v_cost THEN RAISE EXCEPTION 'INSUFFICIENT_GOLD'; END IF;

  v_new_skills := jsonb_set(COALESCE(v_c.learned_skills_json, '{}'::jsonb), ARRAY[p_skill_code], to_jsonb(v_cur_lv + 1), true);

  UPDATE dragonsoul.characters
  SET gold = gold - v_cost,
      learned_skills_json = v_new_skills,
      save_version = save_version + 1
  WHERE id = v_c.id;

  IF v_cost > 0 THEN
    INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
    VALUES (v_s.game_account_id, 'dragonsoul', 'GOLD', -v_cost, v_c.gold - v_cost, 'DS_UPGRADE_SKILL', p_operation_id);
  END IF;

  v_res := jsonb_build_object('skill_code', p_skill_code, 'level', v_cur_lv + 1, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'dragonsoul', 'DS_UPGRADE_SKILL', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

-- 3C. Disciple AI Mode, Stamina Heal, Porata Purchase & Fusion Toggle
CREATE OR REPLACE FUNCTION api.rpc_ds_disciple_action(
  p_session_id uuid,
  p_action text,
  p_ai_mode text DEFAULT 'PROTECT'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_c dragonsoul.characters;
  v_act text := upper(COALESCE(p_action, ''));
  v_mode text := upper(COALESCE(p_ai_mode, 'PROTECT'));
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;

  IF v_act = 'SET_AI' THEN
    IF NOT v_c.has_disciple THEN RAISE EXCEPTION 'NO_DISCIPLE'; END IF;
    IF v_mode NOT IN ('FOLLOW', 'PROTECT', 'ATTACK', 'HOME') THEN RAISE EXCEPTION 'INVALID_AI_MODE'; END IF;
    UPDATE dragonsoul.characters SET disciple_ai_mode = v_mode, save_version = save_version + 1 WHERE id = v_c.id;

  ELSIF v_act = 'BUY_PORATA' THEN
    IF v_c.porata_owned THEN RAISE EXCEPTION 'ALREADY_OWNED'; END IF;
    IF v_c.gem < 50 THEN RAISE EXCEPTION 'INSUFFICIENT_GEM'; END IF;
    UPDATE dragonsoul.characters SET gem = gem - 50, porata_owned = true, save_version = save_version + 1 WHERE id = v_c.id;

  ELSIF v_act = 'TOGGLE_FUSION' THEN
    IF NOT v_c.has_disciple THEN RAISE EXCEPTION 'NO_DISCIPLE'; END IF;
    IF NOT v_c.porata_owned THEN RAISE EXCEPTION 'PORATA_REQUIRED'; END IF;
    UPDATE dragonsoul.characters SET is_fused = NOT is_fused, save_version = save_version + 1 WHERE id = v_c.id;

  ELSIF v_act = 'FEED_STAMINA' THEN
    IF NOT v_c.has_disciple THEN RAISE EXCEPTION 'NO_DISCIPLE'; END IF;
    IF v_c.beans <= 0 THEN RAISE EXCEPTION 'NO_BEANS_AVAILABLE'; END IF;
    UPDATE dragonsoul.characters SET beans = beans - 1, disciple_stamina = 100.0, save_version = save_version + 1 WHERE id = v_c.id;

  ELSE
    RAISE EXCEPTION 'INVALID_DISCIPLE_ACTION';
  END IF;

  RETURN jsonb_build_object('ok', true, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
END;
$$;

-- 3D. Socket Crystal Star (Đập lỗ Sao Pha Lê tại Bà Hạt Mít)
CREATE OR REPLACE FUNCTION api.rpc_ds_socket_star(
  p_session_id uuid,
  p_slot text,
  p_operation_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_idem jsonb;
  v_c dragonsoul.characters;
  v_cur integer;
  v_cost bigint;
  v_rate numeric;
  v_success boolean;
  v_sockets jsonb;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  IF p_slot NOT IN ('ao', 'quan', 'gang', 'giay', 'rada') THEN RAISE EXCEPTION 'INVALID_SLOT'; END IF;

  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('slot', p_slot));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  v_cur := COALESCE((v_c.item_sockets_json->>p_slot)::int, 0);
  IF v_cur >= 7 THEN RAISE EXCEPTION 'MAX_SOCKETS_REACHED'; END IF;

  v_cost := 5000 * (v_cur + 1) * (v_cur + 1);
  IF v_c.gold < v_cost THEN RAISE EXCEPTION 'INSUFFICIENT_GOLD'; END IF;

  v_rate := CASE v_cur
    WHEN 0 THEN 0.75
    WHEN 1 THEN 0.50
    WHEN 2 THEN 0.30
    WHEN 3 THEN 0.18
    WHEN 4 THEN 0.10
    WHEN 5 THEN 0.05
    ELSE 0.02
  END;
  v_success := random() <= v_rate;

  v_sockets := COALESCE(v_c.item_sockets_json, '{}'::jsonb);
  IF v_success THEN
    v_sockets := jsonb_set(v_sockets, ARRAY[p_slot], to_jsonb(v_cur + 1), true);
  END IF;

  UPDATE dragonsoul.characters
  SET gold = gold - v_cost,
      item_sockets_json = v_sockets,
      save_version = save_version + 1
  WHERE id = v_c.id;

  INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
  VALUES (v_s.game_account_id, 'dragonsoul', 'GOLD', -v_cost, v_c.gold - v_cost, 'DS_SOCKET_STAR', p_operation_id);

  v_res := jsonb_build_object('success', v_success, 'sockets', COALESCE((v_sockets->>p_slot)::int, v_cur), 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'dragonsoul', 'DS_SOCKET_STAR', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

-- 3E. Buy/Equip Extended Gear (Quần, Giày, Cân Đẩu Vân) + Home Chest Transfer
CREATE OR REPLACE FUNCTION api.rpc_ds_ext_gear_action(
  p_session_id uuid,
  p_action text,
  p_item_code text,
  p_operation_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_idem jsonb;
  v_c dragonsoul.characters;
  v_it dragonsoul.v2_ext_item_catalog;
  v_act text := upper(COALESCE(p_action, ''));
  v_inv jsonb;
  v_gear jsonb;
  v_chest jsonb;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('act', v_act, 'item', p_item_code));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  v_inv := COALESCE(v_c.ext_inventory_json, '[]'::jsonb);
  v_gear := COALESCE(v_c.ext_gear_json, '{"quan":null,"giay":null,"bay":null}'::jsonb);
  v_chest := COALESCE(v_c.home_chest_json, '[]'::jsonb);

  IF v_act = 'BUY_EXT' THEN
    SELECT * INTO v_it FROM dragonsoul.v2_ext_item_catalog WHERE item_code = p_item_code;
    IF NOT FOUND THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
    IF v_it.currency = 'GEM' THEN
      IF v_c.gem < v_it.price THEN RAISE EXCEPTION 'INSUFFICIENT_GEM'; END IF;
      v_c.gem := v_c.gem - v_it.price;
    ELSE
      IF v_c.gold < v_it.price THEN RAISE EXCEPTION 'INSUFFICIENT_GOLD'; END IF;
      v_c.gold := v_c.gold - v_it.price;
    END IF;
    IF NOT (v_inv @> to_jsonb(p_item_code)) THEN
      v_inv := v_inv || to_jsonb(p_item_code);
    END IF;
    v_gear := jsonb_set(v_gear, ARRAY[v_it.slot], to_jsonb(p_item_code), true);

  ELSIF v_act = 'EQUIP_EXT' THEN
    SELECT * INTO v_it FROM dragonsoul.v2_ext_item_catalog WHERE item_code = p_item_code;
    IF NOT FOUND THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;
    IF NOT (v_inv @> to_jsonb(p_item_code)) THEN RAISE EXCEPTION 'ITEM_NOT_OWNED'; END IF;
    v_gear := jsonb_set(v_gear, ARRAY[v_it.slot], to_jsonb(p_item_code), true);

  ELSIF v_act = 'STORE_CHEST' THEN
    IF NOT (v_chest @> to_jsonb(p_item_code)) THEN
      v_chest := v_chest || to_jsonb(p_item_code);
    END IF;

  ELSIF v_act = 'WITHDRAW_CHEST' THEN
    SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb) INTO v_chest
    FROM jsonb_array_elements_text(v_chest) AS elem
    WHERE elem <> p_item_code;

  ELSE
    RAISE EXCEPTION 'INVALID_EXT_ACTION';
  END IF;

  UPDATE dragonsoul.characters
  SET gold = v_c.gold,
      gem = v_c.gem,
      ext_inventory_json = v_inv,
      ext_gear_json = v_gear,
      home_chest_json = v_chest,
      save_version = save_version + 1
  WHERE id = v_c.id;

  v_res := jsonb_build_object('ok', true, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'dragonsoul', 'DS_EXT_GEAR', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

-- 3F. Advance & Claim Mainline Quest Chain (Q-001 -> Q-020)
CREATE OR REPLACE FUNCTION api.rpc_ds_advance_quest(
  p_session_id uuid,
  p_quest_code text,
  p_progress integer,
  p_claim boolean,
  p_operation_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_idem jsonb;
  v_c dragonsoul.characters;
  v_q dragonsoul.v2_quest_catalog;
  v_prog integer;
  v_maps jsonb;
  v_done jsonb;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('q', p_quest_code, 'p', p_progress, 'c', p_claim));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  SELECT * INTO v_q FROM dragonsoul.v2_quest_catalog WHERE quest_code = p_quest_code;
  IF NOT FOUND THEN RAISE EXCEPTION 'QUEST_NOT_FOUND'; END IF;

  v_prog := LEAST(v_q.target_qty, GREATEST(v_c.active_quest_progress, COALESCE(p_progress, 0)));
  v_maps := COALESCE(v_c.unlocked_maps_json, '["MAP-001","MAP-002","MAP-003","MAP-004"]'::jsonb);
  v_done := COALESCE(v_c.completed_quests_json, '[]'::jsonb);

  IF p_claim AND v_prog >= v_q.target_qty AND v_c.active_quest_code = p_quest_code THEN
    IF v_q.unlocks_map_code IS NOT NULL AND NOT (v_maps @> to_jsonb(v_q.unlocks_map_code)) THEN
      v_maps := v_maps || to_jsonb(v_q.unlocks_map_code);
    END IF;
    IF NOT (v_done @> to_jsonb(p_quest_code)) THEN
      v_done := v_done || to_jsonb(p_quest_code);
    END IF;

    UPDATE dragonsoul.characters
    SET gold = gold + v_q.reward_gold,
        gem = gem + v_q.reward_gem,
        sm = sm + v_q.reward_sm_tn,
        tn = tn + v_q.reward_sm_tn,
        active_quest_code = COALESCE(v_q.next_quest_code, 'DONE'),
        active_quest_progress = 0,
        unlocked_maps_json = v_maps,
        completed_quests_json = v_done,
        save_version = save_version + 1
    WHERE id = v_c.id;

    INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
    VALUES (v_s.game_account_id, 'dragonsoul', 'GOLD', v_q.reward_gold, v_c.gold + v_q.reward_gold, 'DS_QUEST_REWARD', p_operation_id);
  ELSE
    UPDATE dragonsoul.characters
    SET active_quest_progress = v_prog,
        save_version = save_version + 1
    WHERE id = v_c.id;
  END IF;

  v_res := jsonb_build_object('ok', true, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'dragonsoul', 'DS_ADVANCE_QUEST', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

-- 4. Grant EXECUTE on new v0.2 RPCs to authenticated
GRANT EXECUTE ON FUNCTION
  api.rpc_ds_upgrade_bean_tree(uuid, uuid),
  api.rpc_ds_learn_or_upgrade_skill(uuid, text, uuid),
  api.rpc_ds_disciple_action(uuid, text, text),
  api.rpc_ds_socket_star(uuid, text, uuid),
  api.rpc_ds_ext_gear_action(uuid, text, text, uuid),
  api.rpc_ds_advance_quest(uuid, text, integer, boolean, uuid)
TO authenticated;

