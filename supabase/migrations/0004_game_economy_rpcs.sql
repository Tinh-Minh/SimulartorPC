-- ============================================================================
-- SimPC v4.0.0 — Migration 0004: Server-Authoritative Economy & Gameplay RPCs
-- ============================================================================

-- Shared Idempotency Engine (`core.game_transactions`)
CREATE OR REPLACE FUNCTION core.fn_idempotent_lookup(
  p_game_account_id uuid,
  p_operation_id uuid,
  p_payload jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_tx core.game_transactions;
  v_hash text;
BEGIN
  IF p_operation_id IS NULL THEN
    RAISE EXCEPTION 'OPERATION_ID_REQUIRED';
  END IF;
  v_hash := core.fn_hash_sha256(COALESCE(p_payload, '{}'::jsonb)::text);

  SELECT * INTO v_tx
  FROM core.game_transactions gt
  WHERE gt.game_account_id = p_game_account_id AND gt.operation_id = p_operation_id;

  IF FOUND THEN
    IF v_tx.request_hash <> v_hash THEN
      RAISE EXCEPTION 'IDEMPOTENCY_PAYLOAD_MISMATCH';
    END IF;
    RETURN jsonb_build_object('hit', true, 'result', v_tx.result);
  END IF;

  RETURN jsonb_build_object('hit', false, 'hash', v_hash);
END;
$$;

CREATE OR REPLACE FUNCTION core.fn_idempotent_save(
  p_game_account_id uuid,
  p_operation_id uuid,
  p_game_id text,
  p_op_type text,
  p_hash text,
  p_result jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO core.game_transactions (game_account_id, operation_id, game_id, operation_type, request_hash, result)
  VALUES (p_game_account_id, p_operation_id, p_game_id, p_op_type, p_hash, COALESCE(p_result, '{}'::jsonb));
END;
$$;

-- ============================ DRAGON SOUL RPCs ==============================

CREATE OR REPLACE FUNCTION api.rpc_ds_create_character(
  p_session_id uuid,
  p_planet text,
  p_char_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_c dragonsoul.characters;
  v_name text := btrim(COALESCE(p_char_name, 'Chiến Binh'));
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  IF p_planet NOT IN ('earth', 'namek', 'saiyan') THEN
    RAISE EXCEPTION 'INVALID_PLANET';
  END IF;
  IF char_length(v_name) < 2 OR char_length(v_name) > 20 THEN
    RAISE EXCEPTION 'INVALID_CHAR_NAME';
  END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  IF v_c.created THEN
    RAISE EXCEPTION 'CHARACTER_ALREADY_CREATED';
  END IF;

  UPDATE dragonsoul.characters
  SET created = true, planet = p_planet, char_name = v_name, save_version = save_version + 1
  WHERE id = v_c.id;

  RETURN jsonb_build_object('ok', true, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_ds_spend_tn(
  p_session_id uuid,
  p_stat text,
  p_count integer,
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
  v_i integer;
  v_cost bigint;
  v_spent bigint := 0;
  v_applied integer := 0;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  IF p_stat NOT IN ('hp', 'ki', 'atk', 'def', 'crit') OR p_count < 1 OR p_count > 100 THEN
    RAISE EXCEPTION 'INVALID_STAT_PARAM';
  END IF;

  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('stat', p_stat, 'count', p_count));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;

  FOR v_i IN 1..p_count LOOP
    IF p_stat = 'hp' THEN v_cost := floor(v_c.base_hp * 1.2);
    ELSIF p_stat = 'ki' THEN v_cost := floor(v_c.base_ki * 1.2);
    ELSIF p_stat = 'atk' THEN v_cost := floor(v_c.base_atk * 18);
    ELSIF p_stat = 'def' THEN v_cost := floor(500 + v_c.base_def * 90);
    ELSE
      IF v_c.crit_chance >= 65 THEN EXIT; END IF;
      v_cost := floor(1500 + v_c.crit_chance * 900);
    END IF;

    IF v_c.tn < v_cost THEN EXIT; END IF;
    v_c.tn := v_c.tn - v_cost;
    v_spent := v_spent + v_cost;
    v_applied := v_applied + 1;

    IF p_stat = 'hp' THEN v_c.base_hp := v_c.base_hp + 40;
    ELSIF p_stat = 'ki' THEN v_c.base_ki := v_c.base_ki + 35;
    ELSIF p_stat = 'atk' THEN v_c.base_atk := v_c.base_atk + 5;
    ELSIF p_stat = 'def' THEN v_c.base_def := v_c.base_def + 3;
    ELSE v_c.crit_chance := v_c.crit_chance + 1;
    END IF;
  END LOOP;

  IF v_applied = 0 THEN
    RAISE EXCEPTION 'INSUFFICIENT_TN_OR_MAXED';
  END IF;

  UPDATE dragonsoul.characters
  SET tn = v_c.tn, base_hp = v_c.base_hp, base_ki = v_c.base_ki, base_atk = v_c.base_atk,
      base_def = v_c.base_def, crit_chance = v_c.crit_chance, save_version = save_version + 1
  WHERE id = v_c.id;

  v_res := jsonb_build_object('applied', v_applied, 'spent_tn', v_spent, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'dragonsoul', 'DS_SPEND_TN', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_ds_buy_item(
  p_session_id uuid,
  p_item_id text,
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
  v_item dragonsoul.equipment_catalog;
  v_bal_after bigint;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('item', p_item_id));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_item FROM dragonsoul.equipment_catalog WHERE id = p_item_id AND is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'ITEM_NOT_FOUND'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;

  IF v_item.currency = 'GEM' THEN
    IF v_c.gem < v_item.price THEN RAISE EXCEPTION 'INSUFFICIENT_GEM'; END IF;
    v_bal_after := v_c.gem - v_item.price;
    UPDATE dragonsoul.characters SET gem = v_bal_after, save_version = save_version + 1 WHERE id = v_c.id;
  ELSE
    IF v_c.gold < v_item.price THEN RAISE EXCEPTION 'INSUFFICIENT_GOLD'; END IF;
    v_bal_after := v_c.gold - v_item.price;
    UPDATE dragonsoul.characters SET gold = v_bal_after, save_version = save_version + 1 WHERE id = v_c.id;
  END IF;

  INSERT INTO dragonsoul.character_inventory (character_id, item_id, quantity)
  VALUES (v_c.id, v_item.id, 1)
  ON CONFLICT (character_id, item_id) DO UPDATE SET quantity = dragonsoul.character_inventory.quantity + 1;

  INSERT INTO dragonsoul.character_equipment (character_id, slot, item_id, equipped_at)
  VALUES (v_c.id, v_item.slot, v_item.id, pg_catalog.now())
  ON CONFLICT (character_id, slot) DO UPDATE SET item_id = EXCLUDED.item_id, equipped_at = pg_catalog.now();

  INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
  VALUES (v_s.game_account_id, 'dragonsoul', v_item.currency, -v_item.price, v_bal_after, 'SHOP_PURCHASE', p_operation_id);

  v_res := jsonb_build_object('item_id', v_item.id, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'dragonsoul', 'DS_BUY_ITEM', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_ds_equip_item(
  p_session_id uuid,
  p_item_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_c dragonsoul.characters;
  v_item dragonsoul.equipment_catalog;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  SELECT * INTO v_item FROM dragonsoul.equipment_catalog WHERE id = p_item_id;

  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM dragonsoul.character_inventory ci WHERE ci.character_id = v_c.id AND ci.item_id = p_item_id AND ci.quantity > 0
  ) THEN
    RAISE EXCEPTION 'ITEM_NOT_OWNED';
  END IF;

  INSERT INTO dragonsoul.character_equipment (character_id, slot, item_id, equipped_at)
  VALUES (v_c.id, v_item.slot, v_item.id, pg_catalog.now())
  ON CONFLICT (character_id, slot) DO UPDATE SET item_id = EXCLUDED.item_id, equipped_at = pg_catalog.now();

  UPDATE dragonsoul.characters SET save_version = save_version + 1 WHERE id = v_c.id;

  RETURN jsonb_build_object('equipped', v_item.id, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_ds_upgrade_star(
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
  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, '{}'::jsonb);
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  IF v_c.stars >= 7 THEN RAISE EXCEPTION 'MAX_STARS_REACHED'; END IF;

  v_cost := (v_c.stars + 1) * 1800;
  IF v_c.gold < v_cost THEN RAISE EXCEPTION 'INSUFFICIENT_GOLD'; END IF;

  UPDATE dragonsoul.characters
  SET gold = gold - v_cost, stars = stars + 1, save_version = save_version + 1
  WHERE id = v_c.id;

  INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
  VALUES (v_s.game_account_id, 'dragonsoul', 'GOLD', -v_cost, v_c.gold - v_cost, 'STAR_UPGRADE', p_operation_id);

  v_res := jsonb_build_object('stars', v_c.stars + 1, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'dragonsoul', 'DS_UPGRADE_STAR', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_ds_unlock_disciple(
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
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, '{}'::jsonb);
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  IF v_c.has_disciple THEN RAISE EXCEPTION 'DISCIPLE_ALREADY_UNLOCKED'; END IF;
  IF v_c.gem < 20 THEN RAISE EXCEPTION 'INSUFFICIENT_GEM'; END IF;

  UPDATE dragonsoul.characters
  SET gem = gem - 20, has_disciple = true, save_version = save_version + 1
  WHERE id = v_c.id;

  INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
  VALUES (v_s.game_account_id, 'dragonsoul', 'GEM', -20, v_c.gem - 20, 'UNLOCK_DISCIPLE', p_operation_id);

  v_res := jsonb_build_object('has_disciple', true, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'dragonsoul', 'DS_UNLOCK_DISCIPLE', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_ds_buy_buff(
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
  v_new_exp timestamptz;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, '{}'::jsonb);
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  IF v_c.gem < 5 THEN RAISE EXCEPTION 'INSUFFICIENT_GEM'; END IF;

  v_new_exp := GREATEST(COALESCE(v_c.buff_expires_at, pg_catalog.now()), pg_catalog.now()) + interval '300 seconds';

  UPDATE dragonsoul.characters
  SET gem = gem - 5, buff_type = 'x2_tnsm', buff_activated_at = COALESCE(buff_activated_at, pg_catalog.now()),
      buff_expires_at = v_new_exp, save_version = save_version + 1
  WHERE id = v_c.id;

  INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
  VALUES (v_s.game_account_id, 'dragonsoul', 'GEM', -5, v_c.gem - 5, 'BUY_X2_BUFF', p_operation_id);

  v_res := jsonb_build_object('buff_expires_at', v_new_exp, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'dragonsoul', 'DS_BUY_BUFF', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_ds_harvest_and_eat_bean(
  p_session_id uuid,
  p_action text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_c dragonsoul.characters;
  v_grown integer;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  IF p_action NOT IN ('HARVEST', 'EAT') THEN RAISE EXCEPTION 'INVALID_BEAN_ACTION'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  v_grown := LEAST(10, floor(EXTRACT(EPOCH FROM (pg_catalog.now() - v_c.last_bean_harvest_at)) / 12)::int);
  v_c.tree_beans := LEAST(10, v_c.tree_beans + GREATEST(0, v_grown));

  IF p_action = 'HARVEST' THEN
    IF v_c.tree_beans > 0 THEN
      v_c.beans := v_c.beans + v_c.tree_beans;
      v_c.tree_beans := 0;
    END IF;
  ELSE
    IF v_c.beans <= 0 THEN
      IF v_c.tree_beans > 0 THEN
        v_c.beans := v_c.beans + v_c.tree_beans;
        v_c.tree_beans := 0;
      ELSE
        RAISE EXCEPTION 'NO_BEANS_AVAILABLE';
      END IF;
    END IF;
    v_c.beans := v_c.beans - 1;
  END IF;

  UPDATE dragonsoul.characters
  SET beans = v_c.beans, tree_beans = v_c.tree_beans,
      last_bean_harvest_at = CASE WHEN v_grown > 0 OR p_action = 'HARVEST' THEN pg_catalog.now() ELSE last_bean_harvest_at END,
      save_version = save_version + 1
  WHERE id = v_c.id;

  RETURN jsonb_build_object('beans', v_c.beans, 'tree_beans', v_c.tree_beans);
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_ds_summon_dragon(
  p_session_id uuid,
  p_wish_code text,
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
  v_min_qty integer;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  IF p_wish_code NOT IN ('tnsm', 'gem', 'disciple', 'atk') THEN
    RAISE EXCEPTION 'INVALID_WISH_CODE';
  END IF;

  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('wish', p_wish_code));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;

  SELECT COALESCE(min(quantity), 0) INTO v_min_qty
  FROM dragonsoul.dragon_ball_inventory WHERE character_id = v_c.id;

  IF v_min_qty < 1 THEN RAISE EXCEPTION 'INSUFFICIENT_DRAGON_BALLS'; END IF;

  UPDATE dragonsoul.dragon_ball_inventory
  SET quantity = quantity - 1
  WHERE character_id = v_c.id;

  IF p_wish_code = 'tnsm' THEN
    UPDATE dragonsoul.characters SET sm = sm + 500000, tn = tn + 500000, save_version = save_version + 1 WHERE id = v_c.id;
  ELSIF p_wish_code = 'gem' THEN
    UPDATE dragonsoul.characters SET gem = gem + 120, save_version = save_version + 1 WHERE id = v_c.id;
    INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
    VALUES (v_s.game_account_id, 'dragonsoul', 'GEM', 120, v_c.gem + 120, 'DRAGON_WISH_GEM', p_operation_id);
  ELSIF p_wish_code = 'disciple' THEN
    UPDATE dragonsoul.characters SET has_disciple = true, disciple_sm = disciple_sm + 150000, save_version = save_version + 1 WHERE id = v_c.id;
  ELSIF p_wish_code = 'atk' THEN
    UPDATE dragonsoul.characters SET base_atk = floor(base_atk * 1.35 + 150)::int, save_version = save_version + 1 WHERE id = v_c.id;
  END IF;

  v_res := jsonb_build_object('wish', p_wish_code, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'dragonsoul', 'DS_SUMMON_DRAGON', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_ds_claim_rewards(
  p_session_id uuid,
  p_map_id smallint,
  p_mob_kills integer,
  p_boss_kills integer,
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
  v_elapsed_sec double precision;
  v_cap_mobs integer;
  v_cap_boss integer;
  v_mob_gold bigint;
  v_mob_sm bigint;
  v_boss_gold bigint := 0;
  v_boss_gem bigint := 0;
  v_boss_sm bigint := 0;
  v_mult numeric := 1.0;
  v_gold_gain bigint;
  v_gem_gain bigint := 0;
  v_sm_gain bigint;
  v_db_star smallint;
  v_next_unlock smallint;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'dragonsoul');
  IF p_map_id < 0 OR p_map_id > 5 THEN RAISE EXCEPTION 'INVALID_MAP_ID'; END IF;

  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('map', p_map_id, 'm', p_mob_kills, 'b', p_boss_kills));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  IF p_map_id > GREATEST(5, v_c.unlocked_map_max) THEN
    RAISE EXCEPTION 'MAP_LOCKED';
  END IF;

  v_elapsed_sec := GREATEST(3.0, EXTRACT(EPOCH FROM (pg_catalog.now() - v_c.last_reward_claim_at)));
  v_cap_mobs := LEAST(GREATEST(0, COALESCE(p_mob_kills, 0)), LEAST(80, ceil(v_elapsed_sec * 1.2)::int));
  v_cap_boss := LEAST(GREATEST(0, COALESCE(p_boss_kills, 0)), LEAST(6, ceil(v_elapsed_sec / 12.0)::int));

  -- Server map table values (verified against dragonsoul/game.js L22-27)
  IF p_map_id = 0 THEN v_mob_gold := 45; v_mob_sm := 95;
  ELSIF p_map_id = 1 THEN v_mob_gold := 120; v_mob_sm := 290;
  ELSIF p_map_id = 2 THEN v_mob_gold := 320; v_mob_sm := 950;
  ELSIF p_map_id = 3 THEN v_mob_gold := 880; v_mob_sm := 3200; v_boss_gold := 4500; v_boss_gem := 8; v_boss_sm := 18000;
  ELSIF p_map_id = 4 THEN v_mob_gold := 2200; v_mob_sm := 9500; v_boss_gold := 12000; v_boss_gem := 18; v_boss_sm := 58000;
  ELSE v_mob_gold := 6500; v_mob_sm := 32000; v_boss_gold := 38000; v_boss_gem := 40; v_boss_sm := 210000;
  END IF;

  IF v_c.buff_expires_at IS NOT NULL AND v_c.buff_expires_at > pg_catalog.now() THEN
    v_mult := v_mult * 2.0;
  END IF;
  IF EXISTS (SELECT 1 FROM dragonsoul.character_equipment ce WHERE ce.character_id = v_c.id AND ce.item_id = 'ct_ssj') THEN
    v_mult := v_mult * 2.5;
  ELSIF EXISTS (SELECT 1 FROM dragonsoul.character_equipment ce WHERE ce.character_id = v_c.id AND ce.item_id = 'ct_goku') THEN
    v_mult := v_mult * 1.5;
  END IF;

  v_gold_gain := v_cap_mobs * v_mob_gold + v_cap_boss * v_boss_gold;
  v_gem_gain  := v_cap_boss * v_boss_gem;
  IF v_cap_mobs > 0 AND random() < 0.25 THEN v_gem_gain := v_gem_gain + 1; END IF;

  v_sm_gain := floor((v_cap_mobs * v_mob_sm * 0.8 + v_cap_boss * v_boss_sm) * v_mult)::bigint;

  -- Server roll for Dragon Ball drop on boss kill or 15% per batch with >=3 mob kills
  IF v_cap_boss > 0 OR (v_cap_mobs >= 3 AND random() < 0.22) THEN
    v_db_star := 1 + floor(random() * CASE WHEN v_cap_boss > 0 THEN 7 ELSE LEAST(7, p_map_id + 3) END)::smallint;
    UPDATE dragonsoul.dragon_ball_inventory
    SET quantity = quantity + 1
    WHERE character_id = v_c.id AND star = v_db_star;
  END IF;

  v_next_unlock := v_c.unlocked_map_max;
  IF v_cap_boss > 0 AND p_map_id >= v_next_unlock AND v_next_unlock < 5 THEN
    v_next_unlock := p_map_id + 1;
  END IF;

  UPDATE dragonsoul.characters
  SET gold = gold + v_gold_gain,
      gem = gem + v_gem_gain,
      sm = sm + v_sm_gain,
      tn = tn + v_sm_gain,
      disciple_sm = CASE WHEN has_disciple THEN disciple_sm + floor(v_sm_gain * 0.35)::bigint ELSE disciple_sm END,
      unlocked_map_max = v_next_unlock,
      endgame_unlocked = endgame_unlocked OR (p_map_id = 5 AND v_cap_boss > 0),
      last_reward_claim_at = pg_catalog.now(),
      save_version = save_version + 1
  WHERE id = v_c.id;

  IF v_gold_gain > 0 THEN
    INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
    VALUES (v_s.game_account_id, 'dragonsoul', 'GOLD', v_gold_gain, v_c.gold + v_gold_gain, 'COMBAT_REWARD_BATCH', p_operation_id);
  END IF;

  v_res := jsonb_build_object(
    'gold_gain', v_gold_gain,
    'gem_gain', v_gem_gain,
    'sm_gain', v_sm_gain,
    'dragon_ball_star', v_db_star,
    'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'dragonsoul')
  );
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'dragonsoul', 'DS_CLAIM_REWARDS', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

-- ============================ GRAND SEA RPCs ================================

CREATE OR REPLACE FUNCTION api.rpc_gs_create_character(
  p_session_id uuid,
  p_char_name text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_name text := btrim(COALESCE(p_char_name, 'Thuyền Trưởng'));
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'grandsea');
  IF char_length(v_name) < 2 OR char_length(v_name) > 20 THEN
    RAISE EXCEPTION 'INVALID_CHAR_NAME';
  END IF;

  UPDATE grandsea.characters
  SET created = true, char_name = v_name, tutorial_done = true, save_version = save_version + 1
  WHERE game_account_id = v_s.game_account_id;

  RETURN jsonb_build_object('ok', true, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'grandsea'));
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_gs_add_stat(
  p_session_id uuid,
  p_stat text,
  p_amount integer,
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
  v_c grandsea.characters;
  v_n integer;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'grandsea');
  IF p_stat NOT IN ('melee', 'defense', 'sword', 'fruit') OR p_amount < 1 THEN
    RAISE EXCEPTION 'INVALID_STAT_PARAM';
  END IF;

  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('stat', p_stat, 'amount', p_amount));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM grandsea.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  v_n := LEAST(p_amount, v_c.stat_points);
  IF v_n <= 0 THEN RAISE EXCEPTION 'INSUFFICIENT_STAT_POINTS'; END IF;

  UPDATE grandsea.characters
  SET stat_points = stat_points - v_n,
      melee   = melee   + CASE WHEN p_stat = 'melee' THEN v_n ELSE 0 END,
      defense = defense + CASE WHEN p_stat = 'defense' THEN v_n ELSE 0 END,
      sword   = sword   + CASE WHEN p_stat = 'sword' THEN v_n ELSE 0 END,
      fruit   = fruit   + CASE WHEN p_stat = 'fruit' THEN v_n ELSE 0 END,
      save_version = save_version + 1
  WHERE id = v_c.id;

  v_res := jsonb_build_object('applied', v_n, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'grandsea'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'grandsea', 'GS_ADD_STAT', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_gs_roll_fruit(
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
  v_c grandsea.characters;
  v_total_w integer;
  v_pick double precision;
  v_acc integer := 0;
  v_fr grandsea.fruit_catalog;
  v_is_dup boolean := false;
  v_new_beli bigint;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'grandsea');
  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, '{}'::jsonb);
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_c FROM grandsea.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  IF v_c.beli < 400 THEN RAISE EXCEPTION 'INSUFFICIENT_BELI'; END IF;

  SELECT sum(drop_weight) INTO v_total_w FROM grandsea.fruit_catalog;
  v_pick := random() * v_total_w;

  FOR v_fr IN SELECT * FROM grandsea.fruit_catalog ORDER BY drop_weight DESC, id LOOP
    v_acc := v_acc + v_fr.drop_weight;
    IF v_pick <= v_acc THEN EXIT; END IF;
  END LOOP;

  v_new_beli := v_c.beli - 400;
  IF EXISTS (SELECT 1 FROM grandsea.character_fruits cf WHERE cf.character_id = v_c.id AND cf.fruit_id = v_fr.id) THEN
    v_is_dup := true;
    v_new_beli := v_new_beli + 200; -- 50% Beli refund on duplicate fruit roll
  ELSE
    INSERT INTO grandsea.character_fruits (character_id, fruit_id) VALUES (v_c.id, v_fr.id);
  END IF;

  UPDATE grandsea.characters
  SET beli = v_new_beli,
      fruit_id = v_fr.id,
      fruit_mastery = CASE WHEN v_is_dup THEN LEAST(300, fruit_mastery + 5) ELSE fruit_mastery END,
      save_version = save_version + 1
  WHERE id = v_c.id;

  INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
  VALUES (v_s.game_account_id, 'grandsea', 'BELI', CASE WHEN v_is_dup THEN -200 ELSE -400 END, v_new_beli, 'GACHA_FRUIT', p_operation_id);

  v_res := jsonb_build_object(
    'fruit', to_jsonb(v_fr.*),
    'duplicate', v_is_dup,
    'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'grandsea')
  );
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'grandsea', 'GS_ROLL_FRUIT', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_gs_equip_fruit(p_session_id uuid, p_fruit_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_c grandsea.characters;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'grandsea');
  SELECT * INTO v_c FROM grandsea.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM grandsea.character_fruits cf WHERE cf.character_id = v_c.id AND cf.fruit_id = p_fruit_id) THEN
    RAISE EXCEPTION 'FRUIT_NOT_OWNED';
  END IF;
  UPDATE grandsea.characters SET fruit_id = p_fruit_id, save_version = save_version + 1 WHERE id = v_c.id;
  RETURN jsonb_build_object('fruit_id', p_fruit_id, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'grandsea'));
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_gs_buy_or_equip_sword(
  p_session_id uuid,
  p_sword_id text,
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
  v_c grandsea.characters;
  v_sw grandsea.sword_catalog;
  v_owned boolean;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'grandsea');
  SELECT * INTO v_sw FROM grandsea.sword_catalog WHERE id = p_sword_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'SWORD_NOT_FOUND'; END IF;

  SELECT * INTO v_c FROM grandsea.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  v_owned := EXISTS (SELECT 1 FROM grandsea.character_swords cs WHERE cs.character_id = v_c.id AND cs.sword_id = p_sword_id);

  IF v_owned THEN
    UPDATE grandsea.characters SET sword_id = p_sword_id, save_version = save_version + 1 WHERE id = v_c.id;
    RETURN jsonb_build_object('sword_id', p_sword_id, 'purchased', false, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'grandsea'));
  END IF;

  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('sword', p_sword_id));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  IF v_c.beli < v_sw.price THEN RAISE EXCEPTION 'INSUFFICIENT_BELI'; END IF;

  INSERT INTO grandsea.character_swords (character_id, sword_id) VALUES (v_c.id, p_sword_id);
  UPDATE grandsea.characters SET beli = beli - v_sw.price, sword_id = p_sword_id, save_version = save_version + 1 WHERE id = v_c.id;

  INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
  VALUES (v_s.game_account_id, 'grandsea', 'BELI', -v_sw.price, v_c.beli - v_sw.price, 'BUY_SWORD', p_operation_id);

  v_res := jsonb_build_object('sword_id', p_sword_id, 'purchased', true, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'grandsea'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'grandsea', 'GS_BUY_SWORD', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_gs_quest_accept(
  p_session_id uuid,
  p_island_id smallint,
  p_target_boss boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_c grandsea.characters;
  v_isl grandsea.island_catalog;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'grandsea');
  SELECT * INTO v_isl FROM grandsea.island_catalog WHERE id = p_island_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'ISLAND_NOT_FOUND'; END IF;

  SELECT * INTO v_c FROM grandsea.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  IF v_c.level < v_isl.min_level THEN RAISE EXCEPTION 'LEVEL_TOO_LOW_FOR_ISLAND'; END IF;

  INSERT INTO grandsea.active_quests (character_id, island_id, target_boss, needed, progress, reward_xp, reward_beli, label, status)
  VALUES (
    v_c.id,
    v_isl.id,
    COALESCE(p_target_boss, false),
    CASE WHEN p_target_boss THEN 1 ELSE 5 END,
    0,
    CASE WHEN p_target_boss THEN v_isl.reward_xp * 3 ELSE v_isl.reward_xp END,
    CASE WHEN p_target_boss THEN v_isl.reward_beli * 3 ELSE v_isl.reward_beli END,
    CASE WHEN p_target_boss THEN 'Hạ Boss ' || v_isl.boss_name ELSE 'Diệt 5 ' || v_isl.mob_name END,
    'ACTIVE'
  )
  ON CONFLICT (character_id) DO UPDATE SET
    island_id = EXCLUDED.island_id, target_boss = EXCLUDED.target_boss,
    needed = EXCLUDED.needed, progress = 0, reward_xp = EXCLUDED.reward_xp,
    reward_beli = EXCLUDED.reward_beli, label = EXCLUDED.label, status = 'ACTIVE',
    updated_at = pg_catalog.now();

  RETURN jsonb_build_object('ok', true, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'grandsea'));
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_gs_claim_rewards(
  p_session_id uuid,
  p_island_id smallint,
  p_mob_kills integer,
  p_boss_kills integer,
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
  v_c grandsea.characters;
  v_isl grandsea.island_catalog;
  v_q grandsea.active_quests;
  v_elapsed double precision;
  v_cap_m integer;
  v_cap_b integer;
  v_xp_gain bigint;
  v_beli_gain bigint;
  v_mastery_gain integer;
  v_q_completed boolean := false;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'grandsea');
  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('isl', p_island_id, 'm', p_mob_kills, 'b', p_boss_kills));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_isl FROM grandsea.island_catalog WHERE id = p_island_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'ISLAND_NOT_FOUND'; END IF;

  SELECT * INTO v_c FROM grandsea.characters WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  IF v_c.level < v_isl.min_level THEN RAISE EXCEPTION 'ISLAND_LEVEL_LOCKED'; END IF;

  v_elapsed := GREATEST(3.0, EXTRACT(EPOCH FROM (pg_catalog.now() - v_c.last_reward_claim_at)));
  v_cap_m := LEAST(GREATEST(0, COALESCE(p_mob_kills, 0)), LEAST(60, ceil(v_elapsed * 1.1)::int));
  v_cap_b := LEAST(GREATEST(0, COALESCE(p_boss_kills, 0)), LEAST(5, ceil(v_elapsed / 12.0)::int));

  v_xp_gain := v_cap_m * (v_isl.mob_level * 9) + v_cap_b * (v_isl.boss_level * 22);
  v_beli_gain := v_cap_m * (v_isl.mob_level * 14) + v_cap_b * (v_isl.boss_level * 48);
  v_mastery_gain := v_cap_m + v_cap_b * 5;

  SELECT * INTO v_q FROM grandsea.active_quests WHERE character_id = v_c.id FOR UPDATE;
  IF FOUND AND v_q.island_id = p_island_id AND v_q.status = 'ACTIVE' THEN
    v_q.progress := v_q.progress + CASE WHEN v_q.target_boss THEN v_cap_b ELSE v_cap_m END;
    IF v_q.progress >= v_q.needed THEN
      v_q_completed := true;
      v_xp_gain := v_xp_gain + v_q.reward_xp;
      v_beli_gain := v_beli_gain + v_q.reward_beli;
      UPDATE grandsea.active_quests SET progress = v_q.needed, status = 'COMPLETED', updated_at = pg_catalog.now() WHERE character_id = v_c.id;
    ELSE
      UPDATE grandsea.active_quests SET progress = v_q.progress, updated_at = pg_catalog.now() WHERE character_id = v_c.id;
    END IF;
  END IF;

  v_c.beli := v_c.beli + v_beli_gain;
  v_c.xp := v_c.xp + v_xp_gain;
  WHILE v_c.xp >= v_c.max_xp AND v_c.level < 200 LOOP
    v_c.xp := v_c.xp - v_c.max_xp;
    v_c.level := v_c.level + 1;
    v_c.max_xp := floor(100 + v_c.level * 55)::bigint;
    v_c.stat_points := v_c.stat_points + 3;
  END LOOP;

  UPDATE grandsea.characters
  SET beli = v_c.beli, xp = v_c.xp, max_xp = v_c.max_xp, level = v_c.level,
      stat_points = v_c.stat_points,
      fruit_mastery = LEAST(300, fruit_mastery + v_mastery_gain),
      bounty = bounty + v_cap_b * 100,
      endgame_unlocked = endgame_unlocked OR (p_island_id = 4 AND v_cap_b > 0),
      last_reward_claim_at = pg_catalog.now(),
      save_version = save_version + 1
  WHERE id = v_c.id;

  IF v_beli_gain > 0 THEN
    INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
    VALUES (v_s.game_account_id, 'grandsea', 'BELI', v_beli_gain, v_c.beli, 'COMBAT_QUEST_BATCH', p_operation_id);
  END IF;

  v_res := jsonb_build_object('xp_gain', v_xp_gain, 'beli_gain', v_beli_gain, 'quest_completed', v_q_completed, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'grandsea'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'grandsea', 'GS_CLAIM_REWARDS', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

-- ============================ POKECRAFT 3D RPCs =============================

CREATE OR REPLACE FUNCTION api.rpc_pc_craft(
  p_session_id uuid,
  p_recipe_id text,
  p_qty integer,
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
  v_p pokecraft.players;
  v_rec pokecraft.crafting_recipes;
  v_k text;
  v_need integer;
  v_have integer;
  v_total_gold bigint;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'pokecraft');
  IF p_qty < 1 OR p_qty > 20 THEN RAISE EXCEPTION 'INVALID_CRAFT_QTY'; END IF;

  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('r', p_recipe_id, 'q', p_qty));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_rec FROM pokecraft.crafting_recipes WHERE id = p_recipe_id AND is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'RECIPE_NOT_FOUND'; END IF;

  SELECT * INTO v_p FROM pokecraft.players WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  v_total_gold := v_rec.gold_cost::bigint * p_qty;
  IF v_p.gold < v_total_gold THEN RAISE EXCEPTION 'INSUFFICIENT_GOLD'; END IF;

  FOR v_k, v_need IN SELECT key, (value::text)::int * p_qty FROM jsonb_each(v_rec.ingredients) LOOP
    SELECT COALESCE(quantity, 0) INTO v_have FROM pokecraft.inventory_items WHERE player_id = v_p.id AND item_code = v_k FOR UPDATE;
    IF COALESCE(v_have, 0) < v_need THEN RAISE EXCEPTION 'INSUFFICIENT_INGREDIENT_%', v_k; END IF;
    UPDATE pokecraft.inventory_items SET quantity = quantity - v_need, updated_at = pg_catalog.now() WHERE player_id = v_p.id AND item_code = v_k;
  END LOOP;

  INSERT INTO pokecraft.inventory_items (player_id, item_code, quantity)
  VALUES (v_p.id, v_rec.output_item, v_rec.output_qty * p_qty)
  ON CONFLICT (player_id, item_code) DO UPDATE SET quantity = pokecraft.inventory_items.quantity + EXCLUDED.quantity, updated_at = pg_catalog.now();

  UPDATE pokecraft.players SET gold = gold - v_total_gold, save_version = save_version + 1 WHERE id = v_p.id;

  IF v_total_gold > 0 THEN
    INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
    VALUES (v_s.game_account_id, 'pokecraft', 'GOLD', -v_total_gold, v_p.gold - v_total_gold, 'CRAFTING', p_operation_id);
  END IF;

  v_res := jsonb_build_object('crafted', v_rec.output_item, 'qty', v_rec.output_qty * p_qty, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'pokecraft'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'pokecraft', 'PC_CRAFT', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_pc_apply_world_edits(
  p_session_id uuid,
  p_edits jsonb,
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
  v_p pokecraft.players;
  v_w pokecraft.worlds;
  v_edit jsonb;
  v_act text;
  v_x integer;
  v_y integer;
  v_z integer;
  v_bid smallint;
  v_bcat pokecraft.block_catalog;
  v_have integer;
  v_stored_cnt integer;
  v_applied integer := 0;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'pokecraft');
  IF p_edits IS NULL OR jsonb_typeof(p_edits) <> 'array' OR jsonb_array_length(p_edits) > 64 THEN
    RAISE EXCEPTION 'INVALID_EDITS_BATCH';
  END IF;

  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, p_edits);
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_p FROM pokecraft.players WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  SELECT * INTO v_w FROM pokecraft.worlds WHERE player_id = v_p.id FOR UPDATE;
  SELECT count(*) INTO v_stored_cnt FROM pokecraft.world_block_changes WHERE world_id = v_w.id;

  FOR v_edit IN SELECT * FROM jsonb_array_elements(p_edits) LOOP
    v_act := upper(COALESCE(v_edit->>'action', ''));
    v_x := (v_edit->>'x')::int;
    v_y := (v_edit->>'y')::int;
    v_z := (v_edit->>'z')::int;
    v_bid := (v_edit->>'blockId')::smallint;

    IF v_y < 1 OR v_y > 62 OR abs(v_x) > 256 OR abs(v_z) > 256 THEN CONTINUE; END IF;
    SELECT * INTO v_bcat FROM pokecraft.block_catalog WHERE id = v_bid;
    IF NOT FOUND THEN CONTINUE; END IF;

    IF v_act = 'MINE' THEN
      IF v_bcat.drop_item IS NOT NULL THEN
        INSERT INTO pokecraft.inventory_items (player_id, item_code, quantity)
        VALUES (v_p.id, v_bcat.drop_item, v_bcat.drop_qty)
        ON CONFLICT (player_id, item_code) DO UPDATE SET quantity = pokecraft.inventory_items.quantity + EXCLUDED.quantity, updated_at = pg_catalog.now();
      END IF;
      IF v_bcat.gold_bonus > 0 THEN
        v_p.gold := v_p.gold + v_bcat.gold_bonus;
      END IF;
      IF v_stored_cnt < v_w.max_stored_edits THEN
        INSERT INTO pokecraft.world_block_changes (world_id, x, y, z, block_id, revision)
        VALUES (v_w.id, v_x, v_y, v_z, 0, 1)
        ON CONFLICT (world_id, x, y, z) DO UPDATE SET block_id = 0, revision = pokecraft.world_block_changes.revision + 1, updated_at = pg_catalog.now();
        v_stored_cnt := v_stored_cnt + 1;
      END IF;
      v_applied := v_applied + 1;

    ELSIF v_act = 'PLACE' AND v_bcat.placeable_from_item IS NOT NULL THEN
      SELECT COALESCE(quantity, 0) INTO v_have FROM pokecraft.inventory_items WHERE player_id = v_p.id AND item_code = v_bcat.placeable_from_item FOR UPDATE;
      IF COALESCE(v_have, 0) > 0 THEN
        UPDATE pokecraft.inventory_items SET quantity = quantity - 1, updated_at = pg_catalog.now() WHERE player_id = v_p.id AND item_code = v_bcat.placeable_from_item;
        IF v_stored_cnt < v_w.max_stored_edits THEN
          INSERT INTO pokecraft.world_block_changes (world_id, x, y, z, block_id, revision)
          VALUES (v_w.id, v_x, v_y, v_z, v_bid, 1)
          ON CONFLICT (world_id, x, y, z) DO UPDATE SET block_id = EXCLUDED.block_id, revision = pokecraft.world_block_changes.revision + 1, updated_at = pg_catalog.now();
          v_stored_cnt := v_stored_cnt + 1;
        END IF;
        v_applied := v_applied + 1;
      END IF;
    END IF;
  END LOOP;

  UPDATE pokecraft.players SET gold = v_p.gold, save_version = save_version + 1 WHERE id = v_p.id;

  v_res := jsonb_build_object('applied', v_applied, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'pokecraft'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'pokecraft', 'PC_WORLD_EDITS', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_pc_capture(
  p_session_id uuid,
  p_species_id smallint,
  p_level integer,
  p_wild_hp_ratio numeric,
  p_ball_type text,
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
  v_p pokecraft.players;
  v_sp pokecraft.species_catalog;
  v_have integer;
  v_base numeric;
  v_chance numeric;
  v_caught boolean;
  v_party_cnt integer;
  v_stor_cnt integer;
  v_loc text;
  v_pos smallint;
  v_max_hp integer;
  v_atk integer;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'pokecraft');
  IF p_ball_type NOT IN ('ball', 'greatBall', 'masterBall') THEN RAISE EXCEPTION 'INVALID_BALL_TYPE'; END IF;
  IF p_level < 1 OR p_level > 60 THEN RAISE EXCEPTION 'INVALID_LEVEL'; END IF;

  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('sp', p_species_id, 'lv', p_level, 'b', p_ball_type));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_sp FROM pokecraft.species_catalog WHERE id = p_species_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'SPECIES_NOT_FOUND'; END IF;

  SELECT * INTO v_p FROM pokecraft.players WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  SELECT COALESCE(quantity, 0) INTO v_have FROM pokecraft.inventory_items WHERE player_id = v_p.id AND item_code = p_ball_type FOR UPDATE;
  IF COALESCE(v_have, 0) <= 0 THEN RAISE EXCEPTION 'NO_BALL_AVAILABLE'; END IF;

  UPDATE pokecraft.inventory_items SET quantity = quantity - 1, updated_at = pg_catalog.now() WHERE player_id = v_p.id AND item_code = p_ball_type;

  v_base := CASE WHEN p_ball_type = 'masterBall' THEN 1.0 WHEN p_ball_type = 'greatBall' THEN 0.65 ELSE 0.40 END;
  v_chance := LEAST(1.0, (v_base + (1.0 - LEAST(1.0, GREATEST(0.0, COALESCE(p_wild_hp_ratio, 0.5)))) * 0.48) * CASE WHEN v_sp.is_legendary AND p_ball_type <> 'masterBall' THEN 0.45 ELSE 1.0 END);
  v_caught := random() <= v_chance;

  IF v_caught THEN
    SELECT count(*) INTO v_party_cnt FROM pokecraft.creatures WHERE player_id = v_p.id AND location = 'PARTY';
    IF v_party_cnt < 6 THEN
      v_loc := 'PARTY'; v_pos := v_party_cnt::smallint;
    ELSE
      SELECT count(*) INTO v_stor_cnt FROM pokecraft.creatures WHERE player_id = v_p.id AND location = 'STORAGE';
      v_loc := 'STORAGE'; v_pos := v_stor_cnt::smallint;
    END IF;

    v_max_hp := floor(v_sp.base_hp + p_level * 9)::int;
    v_atk    := floor(v_sp.base_atk + p_level * 2.6)::int;

    INSERT INTO pokecraft.creatures (player_id, species_id, level, xp, max_xp, hp, max_hp, atk, location, position)
    VALUES (v_p.id, v_sp.id, p_level, 0, p_level * 45, v_max_hp, v_max_hp, v_atk, v_loc, v_pos);

    INSERT INTO pokecraft.pokedex_entries (player_id, species_id) VALUES (v_p.id, v_sp.id) ON CONFLICT DO NOTHING;
  END IF;

  UPDATE pokecraft.players SET save_version = save_version + 1 WHERE id = v_p.id;

  v_res := jsonb_build_object('caught', v_caught, 'location', v_loc, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'pokecraft'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'pokecraft', 'PC_CAPTURE', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_pc_battle_reward(
  p_session_id uuid,
  p_wild_level integer,
  p_lead_creature_id uuid,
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
  v_p pokecraft.players;
  v_cr pokecraft.creatures;
  v_sp pokecraft.species_catalog;
  v_xp_gain integer;
  v_gold_gain integer;
  v_evolved_name text;
  v_res jsonb;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'pokecraft');
  IF p_wild_level < 1 OR p_wild_level > 60 THEN RAISE EXCEPTION 'INVALID_LEVEL'; END IF;

  v_idem := core.fn_idempotent_lookup(v_s.game_account_id, p_operation_id, jsonb_build_object('lv', p_wild_level, 'cid', p_lead_creature_id));
  IF (v_idem->>'hit')::boolean THEN RETURN v_idem->'result'; END IF;

  SELECT * INTO v_p FROM pokecraft.players WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  SELECT * INTO v_cr FROM pokecraft.creatures WHERE id = p_lead_creature_id AND player_id = v_p.id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'CREATURE_NOT_FOUND'; END IF;

  v_xp_gain := 22 + p_wild_level * 14;
  v_gold_gain := 25 + p_wild_level * 8;
  v_cr.xp := v_cr.xp + v_xp_gain;

  WHILE v_cr.xp >= v_cr.max_xp AND v_cr.level < 100 LOOP
    v_cr.xp := v_cr.xp - v_cr.max_xp;
    v_cr.level := v_cr.level + 1;
    v_cr.max_xp := v_cr.level * 45;
    SELECT * INTO v_sp FROM pokecraft.species_catalog WHERE id = v_cr.species_id;
    IF v_sp.evo_at IS NOT NULL AND v_cr.level >= v_sp.evo_at AND v_sp.evo_to IS NOT NULL THEN
      v_cr.species_id := v_sp.evo_to;
      SELECT * INTO v_sp FROM pokecraft.species_catalog WHERE id = v_cr.species_id;
      v_evolved_name := v_sp.name;
      INSERT INTO pokecraft.pokedex_entries (player_id, species_id) VALUES (v_p.id, v_sp.id) ON CONFLICT DO NOTHING;
    END IF;
    v_cr.max_hp := floor(v_sp.base_hp + v_cr.level * 9)::int;
    v_cr.atk    := floor(v_sp.base_atk + v_cr.level * 2.6)::int;
    v_cr.hp     := v_cr.max_hp;
  END LOOP;

  UPDATE pokecraft.creatures
  SET species_id = v_cr.species_id, level = v_cr.level, xp = v_cr.xp, max_xp = v_cr.max_xp,
      hp = v_cr.hp, max_hp = v_cr.max_hp, atk = v_cr.atk, updated_at = pg_catalog.now()
  WHERE id = v_cr.id;

  UPDATE pokecraft.players SET gold = gold + v_gold_gain, save_version = save_version + 1 WHERE id = v_p.id;

  INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
  VALUES (v_s.game_account_id, 'pokecraft', 'GOLD', v_gold_gain, v_p.gold + v_gold_gain, 'BATTLE_VICTORY', p_operation_id);

  v_res := jsonb_build_object('xp_gain', v_xp_gain, 'gold_gain', v_gold_gain, 'evolved_to', v_evolved_name, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'pokecraft'));
  PERFORM core.fn_idempotent_save(v_s.game_account_id, p_operation_id, 'pokecraft', 'PC_BATTLE_REWARD', v_idem->>'hash', v_res);
  RETURN v_res;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_pc_heal_party(p_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_p pokecraft.players;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'pokecraft');
  SELECT * INTO v_p FROM pokecraft.players WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  UPDATE pokecraft.creatures SET hp = max_hp, updated_at = pg_catalog.now() WHERE player_id = v_p.id AND location = 'PARTY';
  UPDATE pokecraft.players SET hp = max_hp, save_version = save_version + 1 WHERE id = v_p.id;
  RETURN jsonb_build_object('healed', true, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'pokecraft'));
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_pc_set_lead(p_session_id uuid, p_creature_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_p pokecraft.players;
  v_target pokecraft.creatures;
  v_old_lead pokecraft.creatures;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, 'pokecraft');
  SELECT * INTO v_p FROM pokecraft.players WHERE game_account_id = v_s.game_account_id FOR UPDATE;
  SELECT * INTO v_target FROM pokecraft.creatures WHERE id = p_creature_id AND player_id = v_p.id AND location = 'PARTY' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'CREATURE_NOT_IN_PARTY'; END IF;

  SELECT * INTO v_old_lead FROM pokecraft.creatures WHERE player_id = v_p.id AND location = 'PARTY' AND position = 0 FOR UPDATE;
  IF FOUND AND v_old_lead.id <> v_target.id THEN
    UPDATE pokecraft.creatures SET position = v_target.position WHERE id = v_old_lead.id;
  END IF;
  UPDATE pokecraft.creatures SET position = 0 WHERE id = v_target.id;
  UPDATE pokecraft.players SET save_version = save_version + 1 WHERE id = v_p.id;

  RETURN jsonb_build_object('lead_id', v_target.id, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, 'pokecraft'));
END;
$$;

-- Restrictive Privileges
REVOKE ALL ON FUNCTION api.rpc_ds_create_character(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_ds_spend_tn(uuid, text, integer, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_ds_buy_item(uuid, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_ds_equip_item(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_ds_upgrade_star(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_ds_unlock_disciple(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_ds_buy_buff(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_ds_harvest_and_eat_bean(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_ds_summon_dragon(uuid, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_ds_claim_rewards(uuid, smallint, integer, integer, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_gs_create_character(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_gs_add_stat(uuid, text, integer, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_gs_roll_fruit(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_gs_equip_fruit(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_gs_buy_or_equip_sword(uuid, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_gs_quest_accept(uuid, smallint, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_gs_claim_rewards(uuid, smallint, integer, integer, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_pc_craft(uuid, text, integer, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_pc_apply_world_edits(uuid, jsonb, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_pc_capture(uuid, smallint, integer, numeric, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_pc_battle_reward(uuid, integer, uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_pc_heal_party(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_pc_set_lead(uuid, uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION api.rpc_ds_create_character(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_ds_spend_tn(uuid, text, integer, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_ds_buy_item(uuid, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_ds_equip_item(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_ds_upgrade_star(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_ds_unlock_disciple(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_ds_buy_buff(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_ds_harvest_and_eat_bean(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_ds_summon_dragon(uuid, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_ds_claim_rewards(uuid, smallint, integer, integer, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_gs_create_character(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_gs_add_stat(uuid, text, integer, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_gs_roll_fruit(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_gs_equip_fruit(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_gs_buy_or_equip_sword(uuid, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_gs_quest_accept(uuid, smallint, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_gs_claim_rewards(uuid, smallint, integer, integer, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_pc_craft(uuid, text, integer, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_pc_apply_world_edits(uuid, jsonb, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_pc_capture(uuid, smallint, integer, numeric, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_pc_battle_reward(uuid, integer, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_pc_heal_party(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_pc_set_lead(uuid, uuid) TO authenticated;

