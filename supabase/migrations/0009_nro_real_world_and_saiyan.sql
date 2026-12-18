-- SimPC Dragon Soul — 9 Saiyan Skills + Fixed Bag/Chest/Unequip RPC
INSERT INTO dragonsoul.v2_skill_catalog (skill_code, planet_class, name, unlock_sm_req, book_cost_gold)
VALUES
  ('SK-XD-01', 'saiyan', 'Đấm Galick',              0,       0),
  ('SK-XD-02', 'saiyan', 'Antomic',                 5000,    5000),
  ('SK-XD-03', 'saiyan', 'Tái Tạo Năng Lượng',      25000,   20000),
  ('SK-XD-04', 'saiyan', 'Biến Khỉ',                120000,  120000),
  ('SK-XD-05', 'saiyan', 'Tự Phát Nổ',              400000,  300000),
  ('SK-XD-06', 'saiyan', 'Huýt Sáo',                80000,   60000),
  ('SK-XD-07', 'saiyan', 'Trói',                    200000,  160000),
  ('SK-XD-08', 'saiyan', 'Khiên Năng Lượng',        150000,  120000),
  ('SK-XD-09', 'saiyan', 'Cađíc Liên Hoàn Chưởng',  800000,  650000)
ON CONFLICT (skill_code) DO UPDATE SET
  name = EXCLUDED.name,
  unlock_sm_req = EXCLUDED.unlock_sm_req,
  book_cost_gold = EXCLUDED.book_cost_gold;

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
    IF NOT (v_inv @> to_jsonb(p_item_code)) THEN
      v_inv := v_inv || to_jsonb(p_item_code);
    END IF;
    v_gear := jsonb_set(v_gear, ARRAY[v_it.slot], to_jsonb(p_item_code), true);

  ELSIF v_act = 'UNEQUIP_EXT' THEN
    IF p_item_code IN ('quan', 'giay', 'bay') THEN
      v_gear := jsonb_set(v_gear, ARRAY[p_item_code], 'null'::jsonb, true);
    ELSE
      SELECT * INTO v_it FROM dragonsoul.v2_ext_item_catalog WHERE item_code = p_item_code;
      IF FOUND THEN
        v_gear := jsonb_set(v_gear, ARRAY[v_it.slot], 'null'::jsonb, true);
      END IF;
    END IF;

  ELSIF v_act = 'STORE_CHEST' THEN
    IF NOT (v_chest @> to_jsonb(p_item_code)) THEN
      v_chest := v_chest || to_jsonb(p_item_code);
    END IF;
    SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb) INTO v_inv
    FROM jsonb_array_elements_text(v_inv) AS elem
    WHERE elem <> p_item_code;
    SELECT * INTO v_it FROM dragonsoul.v2_ext_item_catalog WHERE item_code = p_item_code;
    IF FOUND AND (v_gear->>v_it.slot) = p_item_code THEN
      v_gear := jsonb_set(v_gear, ARRAY[v_it.slot], 'null'::jsonb, true);
    END IF;

  ELSIF v_act = 'WITHDRAW_CHEST' THEN
    SELECT COALESCE(jsonb_agg(elem), '[]'::jsonb) INTO v_chest
    FROM jsonb_array_elements_text(v_chest) AS elem
    WHERE elem <> p_item_code;
    SELECT * INTO v_it FROM dragonsoul.v2_ext_item_catalog WHERE item_code = p_item_code;
    IF FOUND AND NOT (v_inv @> to_jsonb(p_item_code)) THEN
      v_inv := v_inv || to_jsonb(p_item_code);
    END IF;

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
  PERFORM core.fn_idempotent_store(v_s.game_account_id, p_operation_id, jsonb_build_object('act', v_act, 'item', p_item_code), v_res);
  RETURN v_res;
END;
$$;

