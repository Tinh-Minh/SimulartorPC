-- ============================================================================
-- SimPC v4.0.0 — Migration 0002: Game Schemas (Dragon Soul, Grand Sea, PokeCraft 3D)
-- ============================================================================

-- ============================ DRAGON SOUL ===================================
CREATE TABLE IF NOT EXISTS dragonsoul.characters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_account_id uuid NOT NULL UNIQUE REFERENCES core.game_accounts(id) ON DELETE CASCADE,
  created boolean NOT NULL DEFAULT false,
  char_name text NOT NULL DEFAULT 'Chiến Binh',
  planet text NOT NULL DEFAULT 'earth' CHECK (planet IN ('earth', 'namek', 'saiyan')),
  map_id smallint NOT NULL DEFAULT 0 CHECK (map_id BETWEEN 0 AND 8),
  unlocked_map_max smallint NOT NULL DEFAULT 0 CHECK (unlocked_map_max BETWEEN 0 AND 8),
  x double precision NOT NULL DEFAULT 240,
  y double precision NOT NULL DEFAULT 330,
  sm bigint NOT NULL DEFAULT 1500 CHECK (sm >= 0),
  tn bigint NOT NULL DEFAULT 800 CHECK (tn >= 0),
  gold bigint NOT NULL DEFAULT 600 CHECK (gold >= 0),
  gem bigint NOT NULL DEFAULT 25 CHECK (gem >= 0),
  base_hp integer NOT NULL DEFAULT 220 CHECK (base_hp > 0),
  base_ki integer NOT NULL DEFAULT 160 CHECK (base_ki > 0),
  base_atk integer NOT NULL DEFAULT 24 CHECK (base_atk > 0),
  base_def integer NOT NULL DEFAULT 5 CHECK (base_def >= 0),
  crit_chance smallint NOT NULL DEFAULT 6 CHECK (crit_chance BETWEEN 0 AND 65),
  beans integer NOT NULL DEFAULT 6 CHECK (beans >= 0),
  tree_beans integer NOT NULL DEFAULT 4 CHECK (tree_beans BETWEEN 0 AND 10),
  last_bean_harvest_at timestamptz NOT NULL DEFAULT now(),
  stars smallint NOT NULL DEFAULT 0 CHECK (stars BETWEEN 0 AND 7),
  has_disciple boolean NOT NULL DEFAULT false,
  disciple_sm bigint NOT NULL DEFAULT 2000 CHECK (disciple_sm >= 0),
  buff_type text CHECK (buff_type IN ('x2_tnsm')),
  buff_activated_at timestamptz,
  buff_expires_at timestamptz,
  current_hp integer NOT NULL DEFAULT 220 CHECK (current_hp >= 0),
  current_ki integer NOT NULL DEFAULT 160 CHECK (current_ki >= 0),
  tutorial_step smallint NOT NULL DEFAULT 0,
  tutorial_done boolean NOT NULL DEFAULT false,
  auto_farm boolean NOT NULL DEFAULT false,
  endgame_unlocked boolean NOT NULL DEFAULT false,
  last_reward_claim_at timestamptz NOT NULL DEFAULT now(),
  save_version bigint NOT NULL DEFAULT 1,
  schema_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE TRIGGER trg_ds_char_updated
  BEFORE UPDATE ON dragonsoul.characters
  FOR EACH ROW EXECUTE FUNCTION core.fn_touch_updated_at();

CREATE TABLE IF NOT EXISTS dragonsoul.equipment_catalog (
  id text PRIMARY KEY,
  slot text NOT NULL CHECK (slot IN ('ao', 'gang', 'rada', 'ct')),
  name text NOT NULL,
  hp integer NOT NULL DEFAULT 0,
  ki integer NOT NULL DEFAULT 0,
  atk integer NOT NULL DEFAULT 0,
  def integer NOT NULL DEFAULT 0,
  tnsm_mult numeric(4,2) NOT NULL DEFAULT 1.00,
  currency text NOT NULL CHECK (currency IN ('GOLD', 'GEM')),
  price integer NOT NULL CHECK (price >= 0),
  is_active boolean NOT NULL DEFAULT true
);

INSERT INTO dragonsoul.equipment_catalog (id, slot, name, hp, ki, atk, def, tnsm_mult, currency, price)
VALUES
  ('ao_vai',   'ao',   'Áo Vải Thô',               180,   0,     0,    8,   1.00, 'GOLD', 300),
  ('ao_giap',  'ao',   'Áo Giáp Chiến',            1800,  0,     0,    65,  1.00, 'GOLD', 4500),
  ('ao_than',  'ao',   'Áo Thần Linh',             14000, 2000,  0,    320, 1.00, 'GOLD', 45000),
  ('gang_da',  'gang', 'Găng Da',                  0,     0,     32,   0,   1.00, 'GOLD', 400),
  ('gang_vang','gang', 'Găng Hoàng Kim',           0,     0,     320,  0,   1.00, 'GOLD', 6500),
  ('gang_than','gang', 'Găng Hủy Diệt',            0,     0,     2400, 0,   1.00, 'GOLD', 60000),
  ('rada_1',   'rada', 'Rađa Dò Chiến Lực',        250,   250,   45,   15,  1.00, 'GOLD', 1200),
  ('rada_vip', 'rada', 'Rađa Cấp 12 (VIP)',        4500,  4500,  650,  110, 1.00, 'GOLD', 24000),
  ('ct_goku',  'ct',   'Cải Trang Chiến Binh',     1500,  1500,  250,  40,  1.50, 'GEM',  25),
  ('ct_ssj',   'ct',   'Cải Trang Thần Vũ Trụ',    12000, 12000, 1800, 280, 2.50, 'GEM',  90)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS dragonsoul.character_inventory (
  character_id uuid NOT NULL REFERENCES dragonsoul.characters(id) ON DELETE CASCADE,
  item_id text NOT NULL REFERENCES dragonsoul.equipment_catalog(id) ON DELETE RESTRICT,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  acquired_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (character_id, item_id)
);

CREATE TABLE IF NOT EXISTS dragonsoul.character_equipment (
  character_id uuid NOT NULL REFERENCES dragonsoul.characters(id) ON DELETE CASCADE,
  slot text NOT NULL CHECK (slot IN ('ao', 'gang', 'rada', 'ct')),
  item_id text NOT NULL REFERENCES dragonsoul.equipment_catalog(id) ON DELETE RESTRICT,
  equipped_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (character_id, slot)
);

CREATE TABLE IF NOT EXISTS dragonsoul.dragon_ball_inventory (
  character_id uuid NOT NULL REFERENCES dragonsoul.characters(id) ON DELETE CASCADE,
  star smallint NOT NULL CHECK (star BETWEEN 1 AND 7),
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  PRIMARY KEY (character_id, star)
);

CREATE TABLE IF NOT EXISTS dragonsoul.quest_progress (
  character_id uuid NOT NULL REFERENCES dragonsoul.characters(id) ON DELETE CASCADE,
  quest_id text NOT NULL,
  progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0),
  needed integer NOT NULL CHECK (needed > 0),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETED', 'CLAIMED')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (character_id, quest_id)
);

-- ============================ GRAND SEA =====================================
CREATE TABLE IF NOT EXISTS grandsea.characters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_account_id uuid NOT NULL UNIQUE REFERENCES core.game_accounts(id) ON DELETE CASCADE,
  created boolean NOT NULL DEFAULT false,
  char_name text NOT NULL DEFAULT 'Thuyền Trưởng',
  x double precision NOT NULL DEFAULT 520,
  y double precision NOT NULL DEFAULT 710,
  unlocked_island_max smallint NOT NULL DEFAULT 0 CHECK (unlocked_island_max BETWEEN 0 AND 4),
  level integer NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 200),
  xp bigint NOT NULL DEFAULT 0 CHECK (xp >= 0),
  max_xp bigint NOT NULL DEFAULT 100 CHECK (max_xp > 0),
  stat_points integer NOT NULL DEFAULT 3 CHECK (stat_points >= 0),
  beli bigint NOT NULL DEFAULT 500 CHECK (beli >= 0),
  bounty bigint NOT NULL DEFAULT 0 CHECK (bounty >= 0),
  melee integer NOT NULL DEFAULT 5 CHECK (melee >= 1),
  defense integer NOT NULL DEFAULT 5 CHECK (defense >= 1),
  sword integer NOT NULL DEFAULT 3 CHECK (sword >= 1),
  fruit integer NOT NULL DEFAULT 5 CHECK (fruit >= 1),
  fruit_id text,
  fruit_mastery integer NOT NULL DEFAULT 1 CHECK (fruit_mastery BETWEEN 1 AND 300),
  sword_id text NOT NULL DEFAULT 'fists',
  current_hp integer NOT NULL DEFAULT 202 CHECK (current_hp >= 0),
  current_energy integer NOT NULL DEFAULT 156 CHECK (current_energy >= 0),
  tutorial_done boolean NOT NULL DEFAULT false,
  endgame_unlocked boolean NOT NULL DEFAULT false,
  last_reward_claim_at timestamptz NOT NULL DEFAULT now(),
  save_version bigint NOT NULL DEFAULT 1,
  schema_version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE TRIGGER trg_gs_char_updated
  BEFORE UPDATE ON grandsea.characters
  FOR EACH ROW EXECUTE FUNCTION core.fn_touch_updated_at();

CREATE TABLE IF NOT EXISTS grandsea.fruit_catalog (
  id text PRIMARY KEY,
  name text NOT NULL,
  rarity text NOT NULL,
  drop_weight integer NOT NULL CHECK (drop_weight > 0),
  color text NOT NULL,
  is_logia boolean NOT NULL DEFAULT false,
  mult numeric(4,2) NOT NULL DEFAULT 1.20,
  skills jsonb NOT NULL
);

INSERT INTO grandsea.fruit_catalog (id, name, rarity, drop_weight, color, is_logia, mult, skills)
VALUES
  ('rubber', 'Trái Cao Su',     'Phổ Thông',    35, '#f472b6', false, 1.18, '["Đấm Dài","Liên Hoàn","Cú Đập Lớn","Gear Hỏa"]'::jsonb),
  ('flame',  'Trái Lửa',        'Hiếm',         15, '#f97316', true,  1.25, '["Hỏa Quyền","Cột Lửa","Cầu Lửa","Mặt Trời Lửa"]'::jsonb),
  ('ice',    'Trái Băng',       'Hiếm',         15, '#38bdf8', true,  1.28, '["Mũi Băng","Đóng Băng","Chim Băng","Kỷ Băng Hà"]'::jsonb),
  ('dark',   'Trái Bóng Tối',   'Hiếm',         12, '#64748b', true,  1.32, '["Xoáy Đen","Hố Hút","Bóng Trảm","Hắc Ám"]'::jsonb),
  ('light',  'Trái Ánh Sáng',   'Sử Thi',        8, '#facc15', true,  1.42, '["Tia Laser","Mưa Quang","Kiếm Sáng","Quang Tốc"]'::jsonb),
  ('rumble', 'Trái Sấm',        'Sử Thi',        7, '#22d3ee', true,  1.48, '["Tia Sét","Bão Lôi","Sấm Đánh","Lôi Thần"]'::jsonb),
  ('quake',  'Trái Chấn Động',  'Huyền Thoại',   3, '#e2e8f0', false, 1.56, '["Nứt Không","Sóng Chấn","Địa Chấn","Sóng Thần"]'::jsonb),
  ('magma',  'Trái Dung Nham',  'Huyền Thoại',   3, '#ef4444', true,  1.62, '["Đấm Nham","Sông Lửa","Chó Nham","Núi Lửa"]'::jsonb),
  ('dragon', 'Trái Rồng',       'Thần Thoại',    2, '#10b981', false, 1.80, '["Hơi Rồng","Lốc Rồng","Thiên Thạch","Hóa Rồng"]'::jsonb)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS grandsea.sword_catalog (
  id text PRIMARY KEY,
  name text NOT NULL,
  price integer NOT NULL CHECK (price >= 0),
  bonus integer NOT NULL CHECK (bonus >= 0),
  color text NOT NULL
);

INSERT INTO grandsea.sword_catalog (id, name, price, bonus, color)
VALUES
  ('fists',   'Quyền Cước',        0,     0,   '#cbd5e1'),
  ('cutlass', 'Kiếm Cutlass',      450,   14,  '#94a3b8'),
  ('katana',  'Tam Phong Kiếm',    1800,  36,  '#38bdf8'),
  ('bisento', 'Bá Đao Hoàng Kim',  6500,  82,  '#fbbf24'),
  ('yoru',    'Hắc Dạ Kiếm',       18000, 185, '#10b981')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS grandsea.island_catalog (
  id smallint PRIMARY KEY,
  name text NOT NULL,
  min_level integer NOT NULL,
  x double precision NOT NULL,
  y double precision NOT NULL,
  radius double precision NOT NULL,
  mob_name text NOT NULL,
  mob_level integer NOT NULL,
  boss_name text NOT NULL,
  boss_level integer NOT NULL,
  reward_xp integer NOT NULL,
  reward_beli integer NOT NULL
);

INSERT INTO grandsea.island_catalog (id, name, min_level, x, y, radius, mob_name, mob_level, boss_name, boss_level, reward_xp, reward_beli)
VALUES
  (0, 'Đảo Khởi Đầu',      1,  520,  520,  300, 'Cướp Biển',       2,  'Thuyền Trưởng Sắt', 15,  90,   220),
  (1, 'Rừng Khỉ Cổ Thụ',   15, 1550, 480,  330, 'Khỉ Chiến',       18, 'Vua Khỉ Gorilla',   35,  280,  650),
  (2, 'Làng Tuyết Băng',   35, 2450, 650,  330, 'Chiến Binh Băng', 38, 'Đô Đốc Băng',       60,  680,  1500),
  (3, 'Pháo Đài Thiết Giáp',60,860,  1580, 350, 'Lính Thiết Giáp', 64, 'Phó Đô Đốc',        90,  1500, 3200),
  (4, 'Đảo Núi Lửa',       90, 2200, 1620, 370, 'Hỏa Quỷ',         95, 'Chúa Tể Dung Nham', 120, 3800, 7500)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS grandsea.character_fruits (
  character_id uuid NOT NULL REFERENCES grandsea.characters(id) ON DELETE CASCADE,
  fruit_id text NOT NULL REFERENCES grandsea.fruit_catalog(id) ON DELETE RESTRICT,
  acquired_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (character_id, fruit_id)
);

CREATE TABLE IF NOT EXISTS grandsea.character_swords (
  character_id uuid NOT NULL REFERENCES grandsea.characters(id) ON DELETE CASCADE,
  sword_id text NOT NULL REFERENCES grandsea.sword_catalog(id) ON DELETE RESTRICT,
  upgrade_level smallint NOT NULL DEFAULT 0 CHECK (upgrade_level BETWEEN 0 AND 10),
  acquired_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (character_id, sword_id)
);

CREATE TABLE IF NOT EXISTS grandsea.active_quests (
  character_id uuid PRIMARY KEY REFERENCES grandsea.characters(id) ON DELETE CASCADE,
  island_id smallint NOT NULL REFERENCES grandsea.island_catalog(id),
  target_boss boolean NOT NULL DEFAULT false,
  needed integer NOT NULL CHECK (needed > 0),
  progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0),
  reward_xp integer NOT NULL,
  reward_beli integer NOT NULL,
  label text NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETED')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================ POKECRAFT 3D VOXEL ============================
CREATE TABLE IF NOT EXISTS pokecraft.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_account_id uuid NOT NULL UNIQUE REFERENCES core.game_accounts(id) ON DELETE CASCADE,
  char_name text NOT NULL DEFAULT 'Nhà Huấn Luyện',
  skin text NOT NULL DEFAULT 'explorer_red',
  px double precision NOT NULL DEFAULT 32.5,
  py double precision NOT NULL DEFAULT 18.0,
  pz double precision NOT NULL DEFAULT 32.5,
  yaw double precision NOT NULL DEFAULT 0,
  pitch double precision NOT NULL DEFAULT 0,
  facing_x double precision NOT NULL DEFAULT 1,
  facing_y double precision NOT NULL DEFAULT 0,
  hp integer NOT NULL DEFAULT 100 CHECK (hp BETWEEN 0 AND 100),
  max_hp integer NOT NULL DEFAULT 100,
  hunger integer NOT NULL DEFAULT 100 CHECK (hunger BETWEEN 0 AND 100),
  spawn_x double precision NOT NULL DEFAULT 32.5,
  spawn_y double precision NOT NULL DEFAULT 18.0,
  spawn_z double precision NOT NULL DEFAULT 32.5,
  gold bigint NOT NULL DEFAULT 120 CHECK (gold >= 0),
  selected_slot smallint NOT NULL DEFAULT 0 CHECK (selected_slot BETWEEN 0 AND 8),
  tutorial_done boolean NOT NULL DEFAULT false,
  endgame_unlocked boolean NOT NULL DEFAULT false,
  save_version bigint NOT NULL DEFAULT 1,
  schema_version integer NOT NULL DEFAULT 2,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE TRIGGER trg_pc_players_updated
  BEFORE UPDATE ON pokecraft.players
  FOR EACH ROW EXECUTE FUNCTION core.fn_touch_updated_at();

CREATE TABLE IF NOT EXISTS pokecraft.worlds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL UNIQUE REFERENCES pokecraft.players(id) ON DELETE CASCADE,
  world_seed bigint NOT NULL DEFAULT 20261218,
  generator_version integer NOT NULL DEFAULT 2,
  chunk_width smallint NOT NULL DEFAULT 16,
  chunk_height smallint NOT NULL DEFAULT 64,
  world_chunks_radius smallint NOT NULL DEFAULT 4,
  max_stored_edits integer NOT NULL DEFAULT 5000,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pokecraft.world_block_changes (
  world_id uuid NOT NULL REFERENCES pokecraft.worlds(id) ON DELETE CASCADE,
  x integer NOT NULL,
  y integer NOT NULL CHECK (y BETWEEN 0 AND 63),
  z integer NOT NULL,
  chunk_x integer GENERATED ALWAYS AS (floor(x::numeric / 16)::integer) STORED,
  chunk_z integer GENERATED ALWAYS AS (floor(z::numeric / 16)::integer) STORED,
  block_id smallint NOT NULL CHECK (block_id >= 0),
  revision bigint NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (world_id, x, y, z)
);

CREATE INDEX IF NOT EXISTS ix_pc_world_blocks_chunk
  ON pokecraft.world_block_changes (world_id, chunk_x, chunk_z);

CREATE TABLE IF NOT EXISTS pokecraft.inventory_items (
  player_id uuid NOT NULL REFERENCES pokecraft.players(id) ON DELETE CASCADE,
  item_code text NOT NULL,
  quantity integer NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, item_code)
);

CREATE TABLE IF NOT EXISTS pokecraft.type_catalog (
  id text PRIMARY KEY,
  name text NOT NULL,
  color text NOT NULL,
  strong_against text[] NOT NULL
);

INSERT INTO pokecraft.type_catalog (id, name, color, strong_against)
VALUES
  ('FIRE',   'Lửa',       '#f97316', ARRAY['GRASS', 'ICE']),
  ('WATER',  'Nước',      '#38bdf8', ARRAY['FIRE']),
  ('GRASS',  'Cỏ',        '#22c55e', ARRAY['WATER']),
  ('ELEC',   'Điện',      '#facc15', ARRAY['WATER']),
  ('ICE',    'Băng',      '#67e8f9', ARRAY['DRAGON', 'GRASS']),
  ('DRAGON', 'Rồng',      '#a78bfa', ARRAY['DRAGON', 'DARK']),
  ('DARK',   'Bóng Tối',  '#94a3b8', ARRAY['ELEC', 'ICE'])
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS pokecraft.species_catalog (
  id smallint PRIMARY KEY,
  name text NOT NULL,
  type_id text NOT NULL REFERENCES pokecraft.type_catalog(id),
  base_hp integer NOT NULL,
  base_atk integer NOT NULL,
  color text NOT NULL,
  accent text NOT NULL,
  shape text NOT NULL,
  biome text NOT NULL,
  evo_at smallint,
  evo_to smallint,
  is_legendary boolean NOT NULL DEFAULT false,
  skills jsonb NOT NULL
);

INSERT INTO pokecraft.species_catalog (id, name, type_id, base_hp, base_atk, color, accent, shape, biome, evo_at, evo_to, is_legendary, skills)
VALUES
  (1,  'Pyrokit',     'FIRE',   58,  17, '#f97316', '#fde047', 'fox',     'meadow',   8,  2,  false, '["Cào Lửa","Cầu Lửa","Hỏa Bạo","Gầm Lửa"]'::jsonb),
  (2,  'Blazefang',   'FIRE',   96,  29, '#ea580c', '#fef08a', 'dragon',  'volcano',  NULL,NULL,false,'["Nanh Lửa","Bão Hỏa","Núi Lửa Phun","Cháy Rực"]'::jsonb),
  (3,  'Aquafin',     'WATER',  64,  15, '#0ea5e9', '#bae6fd', 'fin',     'beach',    8,  4,  false, '["Phun Nước","Sóng Xoáy","Thủy Long","Hồi Thủy"]'::jsonb),
  (4,  'Tidalord',    'WATER',  108, 27, '#0284c7', '#67e8f9', 'serpent', 'beach',    NULL,NULL,false,'["Sóng Thần","Đại Hồng Thủy","Vòi Rồng","Hồi Phục"]'::jsonb),
  (5,  'Leafling',    'GRASS',  62,  15, '#22c55e', '#bef264', 'sprout',  'meadow',   8,  6,  false, '["Lá Dao","Dây Leo","Bão Lá","Quang Hợp"]'::jsonb),
  (6,  'Sylvanox',    'GRASS',  104, 28, '#15803d', '#86efac', 'golem',   'forest',   NULL,NULL,false,'["Mộc Kiếm","Rừng Già","Năng Lượng Xanh","Hồi Sinh"]'::jsonb),
  (7,  'Voltpup',     'ELEC',   54,  19, '#eab308', '#fef9c3', 'fox',     'meadow',   9,  8,  false, '["Tia Sét","Điện Giật","Lôi Đình","Tăng Tốc"]'::jsonb),
  (8,  'Stormfang',   'ELEC',   92,  32, '#ca8a04', '#38bdf8', 'bird',    'mountain', NULL,NULL,false,'["Sấm Sét","Bão Điện","Thiên Lôi","Xung Điện"]'::jsonb),
  (9,  'Frostcub',    'ICE',    66,  16, '#38bdf8', '#ecfeff', 'bear',    'snow',     9,  10, false, '["Hơi Băng","Mảnh Tuyết","Đóng Băng","Giáp Băng"]'::jsonb),
  (10, 'Glacieron',   'ICE',    115, 30, '#06b6d4', '#cffafe', 'golem',   'snow',     NULL,NULL,false,'["Băng Cực","Bão Tuyết","Ngọn Giáo Băng","Tường Băng"]'::jsonb),
  (11, 'Umbrakit',    'DARK',   60,  18, '#475569', '#f43f5e', 'cat',     'forest',   10, 12, false, '["Bóng Đêm","Móng Vuốt Ám","Hố Đen","Hút Hồn"]'::jsonb),
  (12, 'Nightveil',   'DARK',   100, 33, '#1e293b', '#fb7185', 'bird',    'mountain', NULL,NULL,false,'["Trảm Bóng","Ác Mộng","Nguyệt Thực","Hấp Thụ"]'::jsonb),
  (13, 'Drakeling',   'DRAGON', 70,  21, '#8b5cf6', '#fde047', 'dragon',  'mountain', 12, 14, false, '["Vuốt Rồng","Hơi Thở Rồng","Long Nộ","Uy Áp"]'::jsonb),
  (14, 'Astradrake',  'DRAGON', 130, 38, '#6d28d9', '#38bdf8', 'dragon',  'volcano',  NULL,NULL,false,'["Thiên Thạch","Long Quyền","Bão Vũ Trụ","Thần Long"]'::jsonb),
  (15, 'Pebbleon',    'GRASS',  78,  14, '#78716c', '#4ade80', 'golem',   'mountain', NULL,NULL,false,'["Ném Đá","Động Đất","Khiên Đá","Cường Hóa"]'::jsonb),
  (16, 'Coralix',     'WATER',  74,  20, '#fb7185', '#38bdf8', 'fin',     'beach',    NULL,NULL,false,'["San Hô","Sóng Hồng","Thủy Pháo","Hồi Phục"]'::jsonb),
  (17, 'Emberwing',   'FIRE',   72,  23, '#ef4444', '#fbbf24', 'bird',    'volcano',  NULL,NULL,false,'["Cánh Lửa","Lông Vũ Cháy","Phượng Hoàng","Bùng Cháy"]'::jsonb),
  (18, 'Sparkbug',    'ELEC',   56,  20, '#a3e635', '#facc15', 'sprout',  'forest',   NULL,NULL,false,'["Chích Điện","Tia Chớp","Lưới Điện","Tia Sáng"]'::jsonb),
  (19, 'Solardragon', 'DRAGON', 165, 45, '#f59e0b', '#fef08a', 'dragon',  'volcano',  NULL,NULL,true, '["Nhật Thực","Thái Dương Pháo","Hỏa Long Thần","Bất Diệt"]'::jsonb),
  (20, 'Cryophoenix', 'ICE',    155, 44, '#22d3ee', '#f8fafc', 'bird',    'snow',     NULL,NULL,true, '["Cánh Tuyết Thần","Kỷ Băng Hà","Bão Tinh Thể","Tái Sinh"]'::jsonb)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS pokecraft.creatures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES pokecraft.players(id) ON DELETE CASCADE,
  species_id smallint NOT NULL REFERENCES pokecraft.species_catalog(id),
  level integer NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 100),
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  max_xp integer NOT NULL DEFAULT 45 CHECK (max_xp > 0),
  hp integer NOT NULL CHECK (hp >= 0),
  max_hp integer NOT NULL CHECK (max_hp > 0),
  atk integer NOT NULL CHECK (atk > 0),
  location text NOT NULL CHECK (location IN ('PARTY', 'STORAGE')),
  position smallint NOT NULL CHECK (position >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_pc_creatures_player_loc
  ON pokecraft.creatures (player_id, location, position);

-- Enforce max 6 creatures in PARTY
CREATE OR REPLACE FUNCTION pokecraft.fn_enforce_party_cap()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_count integer;
BEGIN
  IF NEW.location = 'PARTY' THEN
    SELECT count(*) INTO v_count
    FROM pokecraft.creatures
    WHERE player_id = NEW.player_id AND location = 'PARTY' AND id <> NEW.id;
    IF v_count >= 6 THEN
      RAISE EXCEPTION 'PARTY_LIMIT_REACHED: max 6 creatures allowed in PARTY';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER trg_pc_party_cap
  BEFORE INSERT OR UPDATE ON pokecraft.creatures
  FOR EACH ROW EXECUTE FUNCTION pokecraft.fn_enforce_party_cap();

CREATE TABLE IF NOT EXISTS pokecraft.block_catalog (
  id smallint PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  is_solid boolean NOT NULL DEFAULT true,
  hardness numeric(4,2) NOT NULL DEFAULT 1.0,
  drop_item text,
  drop_qty integer NOT NULL DEFAULT 1,
  gold_bonus integer NOT NULL DEFAULT 0,
  placeable_from_item text
);

INSERT INTO pokecraft.block_catalog (id, code, name, is_solid, hardness, drop_item, drop_qty, gold_bonus, placeable_from_item)
VALUES
  (0,  'AIR',         'Không Khí',   false, 0.0, NULL,      0, 0,  NULL),
  (1,  'GRASS',       'Cỏ',          true,  0.6, 'dirt',    1, 0,  'dirt'),
  (2,  'DIRT',        'Đất',         true,  0.5, 'dirt',    1, 0,  'dirt'),
  (3,  'WATER',       'Nước',        false, 9.9, NULL,      0, 0,  NULL),
  (4,  'SAND',        'Cát',         true,  0.5, 'sand',    1, 0,  'sand'),
  (5,  'TREE_LOG',    'Thân Gỗ',     true,  1.2, 'wood',    2, 0,  'wood'),
  (6,  'LEAVES',      'Lá Cây',      true,  0.3, NULL,      0, 2,  NULL),
  (7,  'STONE',       'Đá',          true,  1.8, 'stone',   2, 0,  'stone'),
  (8,  'ORE_GOLD',    'Quặng Vàng',  true,  2.4, 'goldOre', 1, 35, NULL),
  (9,  'ORE_DIAMOND', 'Kim Cương',   true,  3.2, 'diamond', 1, 90, NULL),
  (10, 'WOOD_PLANK',  'Ván Gỗ',      true,  1.0, 'plank',   1, 0,  'plank'),
  (11, 'COBBLE',      'Đá Cuội',     true,  1.6, 'cobble',  1, 0,  'cobble'),
  (12, 'SNOW',        'Tuyết',       true,  0.4, NULL,      0, 0,  NULL),
  (13, 'LAVA',        'Dung Nham',   false, 9.9, NULL,      0, 0,  NULL),
  (14, 'CAMPFIRE',    'Trại Lửa',    true,  1.0, NULL,      0, 0,  NULL)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS pokecraft.crafting_recipes (
  id text PRIMARY KEY,
  name text NOT NULL,
  output_item text NOT NULL,
  output_qty integer NOT NULL CHECK (output_qty > 0),
  gold_cost integer NOT NULL DEFAULT 0 CHECK (gold_cost >= 0),
  ingredients jsonb NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);

INSERT INTO pokecraft.crafting_recipes (id, name, output_item, output_qty, gold_cost, ingredients)
VALUES
  ('ball',      '3× Cầu Thường',        'ball',       3, 30,  '{"stone": 2}'::jsonb),
  ('great',     '2× Siêu Cầu',          'greatBall',  2, 60,  '{"goldOre": 1}'::jsonb),
  ('master',    '1× Cầu Thần Ấn',       'masterBall', 1, 200, '{"diamond": 2}'::jsonb),
  ('potion',    '3× Bình Sinh Lực',     'potion',     3, 30,  '{"wood": 2}'::jsonb),
  ('plank',     '4× Ván Gỗ',            'plank',      4, 0,   '{"wood": 1}'::jsonb),
  ('cobble',    '2× Đá Cuội Xây Dựng',  'cobble',     2, 0,   '{"stone": 2}'::jsonb)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS pokecraft.pokedex_entries (
  player_id uuid NOT NULL REFERENCES pokecraft.players(id) ON DELETE CASCADE,
  species_id smallint NOT NULL REFERENCES pokecraft.species_catalog(id),
  caught_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, species_id)
);

CREATE TABLE IF NOT EXISTS pokecraft.quest_progress (
  player_id uuid NOT NULL REFERENCES pokecraft.players(id) ON DELETE CASCADE,
  quest_id text NOT NULL,
  progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0),
  needed integer NOT NULL CHECK (needed > 0),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETED', 'CLAIMED')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, quest_id)
);

-- ============================================================================
-- Enable Row Level Security & Owner Policies on 100% Game Tables
-- ============================================================================
ALTER TABLE dragonsoul.characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE dragonsoul.equipment_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE dragonsoul.character_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE dragonsoul.character_equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE dragonsoul.dragon_ball_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE dragonsoul.quest_progress ENABLE ROW LEVEL SECURITY;

ALTER TABLE grandsea.characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE grandsea.fruit_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE grandsea.sword_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE grandsea.island_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE grandsea.character_fruits ENABLE ROW LEVEL SECURITY;
ALTER TABLE grandsea.character_swords ENABLE ROW LEVEL SECURITY;
ALTER TABLE grandsea.active_quests ENABLE ROW LEVEL SECURITY;

ALTER TABLE pokecraft.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE pokecraft.worlds ENABLE ROW LEVEL SECURITY;
ALTER TABLE pokecraft.world_block_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE pokecraft.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE pokecraft.type_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE pokecraft.species_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE pokecraft.creatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE pokecraft.block_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE pokecraft.crafting_recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE pokecraft.pokedex_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE pokecraft.quest_progress ENABLE ROW LEVEL SECURITY;

-- Catalog read policies
CREATE POLICY "ds_eq_cat_read" ON dragonsoul.equipment_catalog FOR SELECT TO authenticated USING (true);
CREATE POLICY "gs_fr_cat_read" ON grandsea.fruit_catalog FOR SELECT TO authenticated USING (true);
CREATE POLICY "gs_sw_cat_read" ON grandsea.sword_catalog FOR SELECT TO authenticated USING (true);
CREATE POLICY "gs_is_cat_read" ON grandsea.island_catalog FOR SELECT TO authenticated USING (true);
CREATE POLICY "pc_tp_cat_read" ON pokecraft.type_catalog FOR SELECT TO authenticated USING (true);
CREATE POLICY "pc_sp_cat_read" ON pokecraft.species_catalog FOR SELECT TO authenticated USING (true);
CREATE POLICY "pc_bl_cat_read" ON pokecraft.block_catalog FOR SELECT TO authenticated USING (true);
CREATE POLICY "pc_rc_cat_read" ON pokecraft.crafting_recipes FOR SELECT TO authenticated USING (true);

-- Owner root row SELECT policies (all mutations strictly via SECURITY DEFINER RPCs in `api`)
CREATE POLICY "ds_char_owner_select" ON dragonsoul.characters FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM core.game_accounts ga WHERE ga.id = game_account_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "gs_char_owner_select" ON grandsea.characters FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM core.game_accounts ga WHERE ga.id = game_account_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "pc_player_owner_select" ON pokecraft.players FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM core.game_accounts ga WHERE ga.id = game_account_id AND ga.owner_user_id = (select auth.uid())));
