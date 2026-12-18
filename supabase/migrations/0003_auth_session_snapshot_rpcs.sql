-- ============================================================================
-- SimPC v4.0.0 — Migration 0003: Auth, Session Lease, Snapshot & Privacy RPCs
-- ============================================================================

-- Internal Security Helpers (private schema `core`)
CREATE OR REPLACE FUNCTION core.fn_assert_active_master()
RETURNS core.platform_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_prof core.platform_profiles;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  SELECT * INTO v_prof
  FROM core.platform_profiles
  WHERE id = v_uid;

  IF NOT FOUND THEN
    INSERT INTO core.platform_profiles (id, display_name, role, status)
    SELECT u.id, left(COALESCE(NULLIF(btrim(split_part(u.email, '@', 1)), ''), 'Player'), 32), 'PLAYER', 'ACTIVE'
    FROM auth.users u WHERE u.id = v_uid
    ON CONFLICT (id) DO NOTHING;

    SELECT * INTO v_prof FROM core.platform_profiles WHERE id = v_uid;
  END IF;

  IF NOT FOUND OR v_prof.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'MASTER_ACCOUNT_SUSPENDED';
  END IF;

  RETURN v_prof;
END;
$$;

CREATE OR REPLACE FUNCTION core.fn_hash_sha256(p_input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT pg_catalog.encode(extensions.digest(pg_catalog.convert_to(COALESCE(p_input, ''), 'UTF8'), 'sha256'), 'hex');
$$;

CREATE OR REPLACE FUNCTION core.fn_assert_active_session(
  p_session_id uuid,
  p_expected_game_id text DEFAULT NULL
)
RETURNS TABLE (
  session_id uuid,
  game_account_id uuid,
  owner_user_id uuid,
  game_id text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_sess core.game_sessions;
  v_acc core.game_accounts;
  v_game core.games;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  IF p_session_id IS NULL THEN
    RAISE EXCEPTION 'SESSION_REQUIRED';
  END IF;

  SELECT * INTO v_sess
  FROM core.game_sessions gs
  WHERE gs.id = p_session_id
  FOR UPDATE;

  IF NOT FOUND OR v_sess.owner_user_id <> v_uid THEN
    RAISE EXCEPTION 'SESSION_NOT_FOUND';
  END IF;

  IF v_sess.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'SESSION_NOT_ACTIVE';
  END IF;

  IF v_sess.expires_at <= pg_catalog.now() THEN
    UPDATE core.game_sessions
    SET status = 'EXPIRED', closed_at = pg_catalog.now()
    WHERE id = v_sess.id;
    RAISE EXCEPTION 'SESSION_EXPIRED';
  END IF;

  SELECT * INTO v_acc FROM core.game_accounts ga WHERE ga.id = v_sess.game_account_id;
  IF NOT FOUND OR v_acc.owner_user_id <> v_uid OR v_acc.status <> 'ACTIVE' THEN
    RAISE EXCEPTION 'SUBACCOUNT_UNAVAILABLE';
  END IF;

  SELECT * INTO v_game FROM core.games g WHERE g.id = v_acc.game_id;
  IF NOT FOUND OR NOT v_game.is_active THEN
    RAISE EXCEPTION 'GAME_DISABLED';
  END IF;

  IF p_expected_game_id IS NOT NULL AND v_acc.game_id <> p_expected_game_id THEN
    RAISE EXCEPTION 'GAME_MISMATCH';
  END IF;

  RETURN QUERY SELECT v_sess.id, v_acc.id, v_acc.owner_user_id, v_acc.game_id;
END;
$$;

-- Load structured game state for a sub-account
CREATE OR REPLACE FUNCTION core.fn_load_game_state_by_account(
  p_game_account_id uuid,
  p_game_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF p_game_id = 'dragonsoul' THEN
    SELECT jsonb_build_object(
      'character', to_jsonb(c.*),
      'gear', COALESCE((
        SELECT jsonb_object_agg(ce.slot, ce.item_id)
        FROM dragonsoul.character_equipment ce WHERE ce.character_id = c.id
      ), '{}'::jsonb),
      'inventory', COALESCE((
        SELECT jsonb_agg(jsonb_build_object('item_id', ci.item_id, 'quantity', ci.quantity) ORDER BY ci.acquired_at)
        FROM dragonsoul.character_inventory ci WHERE ci.character_id = c.id
      ), '[]'::jsonb),
      'dragonBalls', COALESCE((
        SELECT jsonb_agg(db.quantity ORDER BY db.star)
        FROM dragonsoul.dragon_ball_inventory db WHERE db.character_id = c.id
      ), '[0,0,0,0,0,0,0]'::jsonb),
      'quests', COALESCE((
        SELECT jsonb_agg(to_jsonb(q.*))
        FROM dragonsoul.quest_progress q WHERE q.character_id = c.id
      ), '[]'::jsonb),
      'serverNow', pg_catalog.now()
    ) INTO v_result
    FROM dragonsoul.characters c
    WHERE c.game_account_id = p_game_account_id;

  ELSIF p_game_id = 'grandsea' THEN
    SELECT jsonb_build_object(
      'character', to_jsonb(c.*),
      'ownedFruits', COALESCE((
        SELECT jsonb_agg(cf.fruit_id ORDER BY cf.acquired_at)
        FROM grandsea.character_fruits cf WHERE cf.character_id = c.id
      ), '["flame"]'::jsonb),
      'ownedSwords', COALESCE((
        SELECT jsonb_agg(jsonb_build_object('sword_id', cs.sword_id, 'upgrade_level', cs.upgrade_level) ORDER BY cs.acquired_at)
        FROM grandsea.character_swords cs WHERE cs.character_id = c.id
      ), '[]'::jsonb),
      'quest', (
        SELECT to_jsonb(aq.*) FROM grandsea.active_quests aq WHERE aq.character_id = c.id
      ),
      'serverNow', pg_catalog.now()
    ) INTO v_result
    FROM grandsea.characters c
    WHERE c.game_account_id = p_game_account_id;

  ELSIF p_game_id = 'pokecraft' THEN
    SELECT jsonb_build_object(
      'player', to_jsonb(p.*),
      'world', (SELECT to_jsonb(w.*) FROM pokecraft.worlds w WHERE w.player_id = p.id),
      'worldBlockChanges', COALESCE((
        SELECT jsonb_agg(jsonb_build_object('x', wb.x, 'y', wb.y, 'z', wb.z, 'blockId', wb.block_id, 'revision', wb.revision))
        FROM pokecraft.world_block_changes wb
        JOIN pokecraft.worlds w ON w.id = wb.world_id
        WHERE w.player_id = p.id
      ), '[]'::jsonb),
      'inv', COALESCE((
        SELECT jsonb_object_agg(ii.item_code, ii.quantity)
        FROM pokecraft.inventory_items ii WHERE ii.player_id = p.id
      ), '{}'::jsonb),
      'party', COALESCE((
        SELECT jsonb_agg(to_jsonb(cr.*) ORDER BY cr.position)
        FROM pokecraft.creatures cr WHERE cr.player_id = p.id AND cr.location = 'PARTY'
      ), '[]'::jsonb),
      'storage', COALESCE((
        SELECT jsonb_agg(to_jsonb(cr.*) ORDER BY cr.position)
        FROM pokecraft.creatures cr WHERE cr.player_id = p.id AND cr.location = 'STORAGE'
      ), '[]'::jsonb),
      'caughtSpecies', COALESCE((
        SELECT jsonb_agg(pe.species_id ORDER BY pe.species_id)
        FROM pokecraft.pokedex_entries pe WHERE pe.player_id = p.id
      ), '[]'::jsonb),
      'quests', COALESCE((
        SELECT jsonb_agg(to_jsonb(q.*))
        FROM pokecraft.quest_progress q WHERE q.player_id = p.id
      ), '[]'::jsonb),
      'serverNow', pg_catalog.now()
    ) INTO v_result
    FROM pokecraft.players p
    WHERE p.game_account_id = p_game_account_id;
  END IF;

  RETURN COALESCE(v_result, '{}'::jsonb);
END;
$$;

-- ==================== CLIENT-FACING RPCs IN `api` ===========================

CREATE OR REPLACE FUNCTION api.rpc_get_my_profile()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_lim core.role_limits;
  v_assigns jsonb;
BEGIN
  v_prof := core.fn_assert_active_master();
  SELECT * INTO v_lim FROM core.role_limits rl WHERE rl.role = v_prof.role;
  SELECT COALESCE(jsonb_agg(jsonb_build_object('game_id', sga.game_id, 'permissions', sga.permissions)), '[]'::jsonb)
    INTO v_assigns
  FROM core.staff_game_assignments sga WHERE sga.user_id = v_prof.id;

  RETURN jsonb_build_object(
    'id', v_prof.id,
    'display_name', v_prof.display_name,
    'role', v_prof.role,
    'status', v_prof.status,
    'limits', to_jsonb(v_lim.*),
    'staff_assignments', v_assigns,
    'created_at', v_prof.created_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_list_my_game_accounts(p_game_id text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_rows jsonb;
BEGIN
  v_prof := core.fn_assert_active_master();

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', ga.id,
      'game_id', ga.game_id,
      'username', ga.username,
      'status', ga.status,
      'last_login_at', ga.last_login_at,
      'created_at', ga.created_at,
      'has_active_session', EXISTS (
        SELECT 1 FROM core.game_sessions gs
        WHERE gs.game_account_id = ga.id AND gs.status = 'ACTIVE' AND gs.expires_at > pg_catalog.now()
      )
    ) ORDER BY ga.created_at ASC
  ), '[]'::jsonb)
  INTO v_rows
  FROM core.game_accounts ga
  WHERE ga.owner_user_id = v_prof.id
    AND (p_game_id IS NULL OR ga.game_id = p_game_id);

  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_register_game_account(
  p_game_id text,
  p_username text,
  p_password text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_lim core.role_limits;
  v_game core.games;
  v_clean_user text := btrim(COALESCE(p_username, ''));
  v_existing_count integer;
  v_acc_id uuid;
  v_char_id uuid;
  v_world_id uuid;
  v_star integer;
BEGIN
  v_prof := core.fn_assert_active_master();

  SELECT * INTO v_game FROM core.games g WHERE g.id = p_game_id;
  IF NOT FOUND OR NOT v_game.is_active THEN
    RAISE EXCEPTION 'GAME_NOT_AVAILABLE';
  END IF;

  IF v_clean_user !~ '^[a-zA-Z0-9_.-]{3,24}$' THEN
    RAISE EXCEPTION 'INVALID_USERNAME_FORMAT';
  END IF;
  IF char_length(COALESCE(p_password, '')) < 4 OR char_length(p_password) > 72 THEN
    RAISE EXCEPTION 'INVALID_PASSWORD_LENGTH';
  END IF;

  SELECT * INTO v_lim FROM core.role_limits rl WHERE rl.role = v_prof.role;

  SELECT count(*) INTO v_existing_count
  FROM core.game_accounts ga
  WHERE ga.owner_user_id = v_prof.id AND ga.game_id = p_game_id;

  IF v_existing_count >= v_lim.max_game_accounts_per_game THEN
    RAISE EXCEPTION 'SUBACCOUNT_QUOTA_REACHED';
  END IF;

  BEGIN
    INSERT INTO core.game_accounts (owner_user_id, game_id, username, password_hash, status)
    VALUES (
      v_prof.id,
      p_game_id,
      v_clean_user,
      extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
      'ACTIVE'
    )
    RETURNING id INTO v_acc_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'USERNAME_UNAVAILABLE';
  END;

  -- Initialize starter game rows in the same transaction
  IF p_game_id = 'dragonsoul' THEN
    INSERT INTO dragonsoul.characters (game_account_id, created, char_name)
    VALUES (v_acc_id, false, v_clean_user)
    RETURNING id INTO v_char_id;

    FOR v_star IN 1..7 LOOP
      INSERT INTO dragonsoul.dragon_ball_inventory (character_id, star, quantity)
      VALUES (v_char_id, v_star, 0);
    END LOOP;

  ELSIF p_game_id = 'grandsea' THEN
    INSERT INTO grandsea.characters (game_account_id, created, char_name, fruit_id, sword_id)
    VALUES (v_acc_id, false, v_clean_user, 'flame', 'fists')
    RETURNING id INTO v_char_id;

    INSERT INTO grandsea.character_fruits (character_id, fruit_id) VALUES (v_char_id, 'flame');
    INSERT INTO grandsea.character_swords (character_id, sword_id) VALUES (v_char_id, 'fists');

  ELSIF p_game_id = 'pokecraft' THEN
    INSERT INTO pokecraft.players (game_account_id, char_name)
    VALUES (v_acc_id, v_clean_user)
    RETURNING id INTO v_char_id;

    INSERT INTO pokecraft.worlds (player_id, world_seed)
    VALUES (v_char_id, ((('x' || left(replace(v_acc_id::text, '-', ''), 8))::bit(32)::bigint) # 20261218))
    RETURNING id INTO v_world_id;

    INSERT INTO pokecraft.inventory_items (player_id, item_code, quantity)
    VALUES
      (v_char_id, 'wood', 10), (v_char_id, 'stone', 8), (v_char_id, 'goldOre', 2),
      (v_char_id, 'diamond', 0), (v_char_id, 'ball', 8), (v_char_id, 'greatBall', 2),
      (v_char_id, 'masterBall', 1), (v_char_id, 'potion', 4), (v_char_id, 'plank', 12),
      (v_char_id, 'cobble', 8), (v_char_id, 'dirt', 4), (v_char_id, 'sand', 0);

    INSERT INTO pokecraft.creatures (player_id, species_id, level, xp, max_xp, hp, max_hp, atk, location, position)
    VALUES
      (v_char_id, 1, 5, 0, 225, 58 + 5*9, 58 + 5*9, floor(17 + 5*2.6)::int, 'PARTY', 0),
      (v_char_id, 3, 4, 0, 180, 64 + 4*9, 64 + 4*9, floor(15 + 4*2.6)::int, 'PARTY', 1);

    INSERT INTO pokecraft.pokedex_entries (player_id, species_id) VALUES (v_char_id, 1), (v_char_id, 3);
  END IF;

  INSERT INTO core.audit_logs (actor_id, actor_role, action, target_type, target_id, game_id, game_account_id, details)
  VALUES (v_prof.id, v_prof.role, 'REGISTER_SUBACCOUNT', 'game_account', v_acc_id::text, p_game_id, v_acc_id, jsonb_build_object('username', v_clean_user));

  RETURN jsonb_build_object('game_account_id', v_acc_id, 'game_id', p_game_id, 'username', v_clean_user);
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_login_game_account(
  p_game_id text,
  p_username text,
  p_password text,
  p_device_id uuid,
  p_window_instance_id uuid,
  p_force_takeover boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_game core.games;
  v_clean_user text := lower(btrim(COALESCE(p_username, '')));
  v_user_hash text;
  v_attempt core.game_account_login_attempts;
  v_acc core.game_accounts;
  v_active_sess core.game_sessions;
  v_new_sess_id uuid;
  v_active_count integer;
  v_lim core.role_limits;
BEGIN
  v_prof := core.fn_assert_active_master();

  SELECT * INTO v_game FROM core.games g WHERE g.id = p_game_id;
  IF NOT FOUND OR NOT v_game.is_active THEN
    RAISE EXCEPTION 'GAME_NOT_AVAILABLE';
  END IF;

  v_user_hash := core.fn_hash_sha256(v_clean_user);

  -- Check brute-force lockout
  SELECT * INTO v_attempt
  FROM core.game_account_login_attempts la
  WHERE la.owner_user_id = v_prof.id AND la.game_id = p_game_id AND la.username_hash = v_user_hash
  FOR UPDATE;

  IF FOUND AND v_attempt.locked_until IS NOT NULL AND v_attempt.locked_until > pg_catalog.now() THEN
    RAISE EXCEPTION 'TOO_MANY_ATTEMPTS';
  END IF;

  -- Lookup account (never reveal whether username exists outside owner scope)
  SELECT * INTO v_acc
  FROM core.game_accounts ga
  WHERE ga.game_id = p_game_id AND lower(ga.username) = v_clean_user
  FOR UPDATE;

  IF NOT FOUND
     OR v_acc.owner_user_id <> v_prof.id
     OR v_acc.status <> 'ACTIVE'
     OR v_acc.password_hash <> extensions.crypt(COALESCE(p_password, ''), v_acc.password_hash)
  THEN
    IF NOT FOUND OR v_attempt.id IS NULL THEN
      INSERT INTO core.game_account_login_attempts (owner_user_id, game_id, username_hash, window_started_at, attempt_count, locked_until)
      VALUES (v_prof.id, p_game_id, v_user_hash, pg_catalog.now(), 1, NULL)
      ON CONFLICT (owner_user_id, game_id, username_hash)
      DO UPDATE SET attempt_count = 1, window_started_at = pg_catalog.now(), locked_until = NULL, updated_at = pg_catalog.now();
    ELSE
      IF v_attempt.window_started_at < pg_catalog.now() - interval '15 minutes' THEN
        UPDATE core.game_account_login_attempts
        SET attempt_count = 1, window_started_at = pg_catalog.now(), locked_until = NULL, updated_at = pg_catalog.now()
        WHERE id = v_attempt.id;
      ELSE
        UPDATE core.game_account_login_attempts
        SET attempt_count = attempt_count + 1,
            locked_until = CASE WHEN attempt_count + 1 >= 5 THEN pg_catalog.now() + interval '5 minutes' ELSE NULL END,
            updated_at = pg_catalog.now()
        WHERE id = v_attempt.id;
      END IF;
    END IF;
    RAISE EXCEPTION 'INVALID_GAME_CREDENTIALS';
  END IF;

  -- Clear login attempt counter upon valid credentials (update instead of delete)
  UPDATE core.game_account_login_attempts
  SET attempt_count = 0, locked_until = NULL, updated_at = pg_catalog.now()
  WHERE owner_user_id = v_prof.id AND game_id = p_game_id AND username_hash = v_user_hash;

  -- Expire any stale ACTIVE sessions for this sub-account
  UPDATE core.game_sessions
  SET status = 'EXPIRED', closed_at = pg_catalog.now()
  WHERE game_account_id = v_acc.id AND status = 'ACTIVE' AND expires_at <= pg_catalog.now();

  -- Check remaining ACTIVE session
  SELECT * INTO v_active_sess
  FROM core.game_sessions gs
  WHERE gs.game_account_id = v_acc.id AND gs.status = 'ACTIVE';

  IF FOUND THEN
    IF NOT p_force_takeover THEN
      RAISE EXCEPTION 'ACCOUNT_IN_USE';
    END IF;
    UPDATE core.game_sessions
    SET status = 'REVOKED', closed_at = pg_catalog.now()
    WHERE id = v_active_sess.id;
  END IF;

  -- Check max concurrent windows for master role
  SELECT * INTO v_lim FROM core.role_limits rl WHERE rl.role = v_prof.role;
  UPDATE core.game_sessions
  SET status = 'EXPIRED', closed_at = pg_catalog.now()
  WHERE owner_user_id = v_prof.id AND status = 'ACTIVE' AND expires_at <= pg_catalog.now();

  SELECT count(*) INTO v_active_count
  FROM core.game_sessions gs
  WHERE gs.owner_user_id = v_prof.id AND gs.status = 'ACTIVE';

  IF v_active_count >= v_lim.max_concurrent_windows THEN
    RAISE EXCEPTION 'CONCURRENT_WINDOW_LIMIT_REACHED';
  END IF;

  INSERT INTO core.game_sessions (game_account_id, owner_user_id, device_id, window_instance_id, status, last_heartbeat_at, expires_at)
  VALUES (v_acc.id, v_prof.id, p_device_id, p_window_instance_id, 'ACTIVE', pg_catalog.now(), pg_catalog.now() + interval '180 seconds')
  RETURNING id INTO v_new_sess_id;

  UPDATE core.game_accounts SET last_login_at = pg_catalog.now() WHERE id = v_acc.id;

  RETURN jsonb_build_object(
    'session_id', v_new_sess_id,
    'game_account_id', v_acc.id,
    'game_id', v_acc.game_id,
    'username', v_acc.username,
    'lease_seconds', 180,
    'state', core.fn_load_game_state_by_account(v_acc.id, v_acc.game_id)
  );
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_reset_my_game_account_password(
  p_game_account_id uuid,
  p_new_password text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_acc core.game_accounts;
BEGIN
  v_prof := core.fn_assert_active_master();
  IF char_length(COALESCE(p_new_password, '')) < 4 OR char_length(p_new_password) > 72 THEN
    RAISE EXCEPTION 'INVALID_PASSWORD_LENGTH';
  END IF;

  SELECT * INTO v_acc FROM core.game_accounts ga WHERE ga.id = p_game_account_id FOR UPDATE;
  IF NOT FOUND OR v_acc.owner_user_id <> v_prof.id THEN
    RAISE EXCEPTION 'SUBACCOUNT_NOT_FOUND';
  END IF;

  UPDATE core.game_accounts
  SET password_hash = extensions.crypt(p_new_password, extensions.gen_salt('bf', 10))
  WHERE id = v_acc.id;

  UPDATE core.game_sessions
  SET status = 'REVOKED', closed_at = pg_catalog.now()
  WHERE game_account_id = v_acc.id AND status = 'ACTIVE';

  INSERT INTO core.audit_logs (actor_id, actor_role, action, target_type, target_id, game_id, game_account_id, details)
  VALUES (v_prof.id, v_prof.role, 'RESET_SUBACCOUNT_PASSWORD', 'game_account', v_acc.id::text, v_acc.game_id, v_acc.id, '{}'::jsonb);

  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_heartbeat_game_sessions(p_session_ids uuid[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_sid uuid;
  v_results jsonb := '[]'::jsonb;
  v_row core.game_sessions;
BEGIN
  v_prof := core.fn_assert_active_master();

  FOREACH v_sid IN ARRAY COALESCE(p_session_ids, ARRAY[]::uuid[]) LOOP
    SELECT * INTO v_row FROM core.game_sessions gs WHERE gs.id = v_sid FOR UPDATE;
    IF NOT FOUND OR v_row.owner_user_id <> v_prof.id THEN
      v_results := v_results || jsonb_build_object('session_id', v_sid, 'status', 'NOT_FOUND');
    ELSIF v_row.status <> 'ACTIVE' OR v_row.expires_at <= pg_catalog.now() THEN
      IF v_row.status = 'ACTIVE' THEN
        UPDATE core.game_sessions SET status = 'EXPIRED', closed_at = pg_catalog.now() WHERE id = v_sid;
      END IF;
      v_results := v_results || jsonb_build_object('session_id', v_sid, 'status', 'EXPIRED');
    ELSE
      UPDATE core.game_sessions
      SET last_heartbeat_at = pg_catalog.now(), expires_at = pg_catalog.now() + interval '180 seconds'
      WHERE id = v_sid;
      v_results := v_results || jsonb_build_object('session_id', v_sid, 'status', 'ACTIVE', 'lease_seconds', 180);
    END IF;
  END LOOP;

  RETURN jsonb_build_object('results', v_results, 'serverNow', pg_catalog.now());
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_close_game_session(p_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
BEGIN
  v_prof := core.fn_assert_active_master();
  UPDATE core.game_sessions
  SET status = 'CLOSED', closed_at = pg_catalog.now()
  WHERE id = p_session_id AND owner_user_id = v_prof.id AND status = 'ACTIVE';

  RETURN jsonb_build_object('closed', true);
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_load_game_state(p_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, NULL);
  RETURN core.fn_load_game_state_by_account(v_s.game_account_id, v_s.game_id);
END;
$$;

-- Batch CAS snapshot save ONLY for safe client-owned position/UI preference fields
CREATE OR REPLACE FUNCTION api.rpc_save_game_states(p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_item jsonb;
  v_sid uuid;
  v_expected_ver bigint;
  v_snap jsonb;
  v_s record;
  v_new_ver bigint;
  v_results jsonb := '[]'::jsonb;
  v_map_id smallint;
  v_max_map smallint;
BEGIN
  v_prof := core.fn_assert_active_master();
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' THEN
    RAISE EXCEPTION 'INVALID_BATCH_PAYLOAD';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_sid := (v_item->>'session_id')::uuid;
    v_expected_ver := (v_item->>'expected_save_version')::bigint;
    v_snap := COALESCE(v_item->'snapshot', '{}'::jsonb);

    BEGIN
      SELECT * INTO v_s FROM core.fn_assert_active_session(v_sid, NULL);
    EXCEPTION WHEN OTHERS THEN
      v_results := v_results || jsonb_build_object('session_id', v_sid, 'status', 'SESSION_EXPIRED', 'error', SQLERRM);
      CONTINUE;
    END;

    IF v_s.game_id = 'dragonsoul' THEN
      SELECT unlocked_map_max INTO v_max_map FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id;
      v_map_id := COALESCE((v_snap->>'map_id')::smallint, 0);
      IF v_map_id < 0 OR v_map_id > GREATEST(5, v_max_map) THEN
        v_results := v_results || jsonb_build_object('session_id', v_sid, 'status', 'VALIDATION_ERROR');
        CONTINUE;
      END IF;

      UPDATE dragonsoul.characters
      SET map_id = v_map_id,
          x = LEAST(1460, GREATEST(20, COALESCE((v_snap->>'x')::double precision, x))),
          y = LEAST(350, GREATEST(60, COALESCE((v_snap->>'y')::double precision, y))),
          auto_farm = COALESCE((v_snap->>'auto_farm')::boolean, auto_farm),
          save_version = save_version + 1
      WHERE game_account_id = v_s.game_account_id AND save_version = v_expected_ver
      RETURNING save_version INTO v_new_ver;

      IF NOT FOUND THEN
        SELECT save_version INTO v_new_ver FROM dragonsoul.characters WHERE game_account_id = v_s.game_account_id;
        v_results := v_results || jsonb_build_object('session_id', v_sid, 'status', 'SAVE_CONFLICT', 'current_version', v_new_ver);
      ELSE
        v_results := v_results || jsonb_build_object('session_id', v_sid, 'status', 'SAVED', 'save_version', v_new_ver);
      END IF;

    ELSIF v_s.game_id = 'grandsea' THEN
      UPDATE grandsea.characters
      SET x = LEAST(2960, GREATEST(40, COALESCE((v_snap->>'x')::double precision, x))),
          y = LEAST(2160, GREATEST(40, COALESCE((v_snap->>'y')::double precision, y))),
          save_version = save_version + 1
      WHERE game_account_id = v_s.game_account_id AND save_version = v_expected_ver
      RETURNING save_version INTO v_new_ver;

      IF NOT FOUND THEN
        SELECT save_version INTO v_new_ver FROM grandsea.characters WHERE game_account_id = v_s.game_account_id;
        v_results := v_results || jsonb_build_object('session_id', v_sid, 'status', 'SAVE_CONFLICT', 'current_version', v_new_ver);
      ELSE
        v_results := v_results || jsonb_build_object('session_id', v_sid, 'status', 'SAVED', 'save_version', v_new_ver);
      END IF;

    ELSIF v_s.game_id = 'pokecraft' THEN
      UPDATE pokecraft.players
      SET px = LEAST(256, GREATEST(-256, COALESCE((v_snap->>'px')::double precision, px))),
          py = LEAST(63, GREATEST(1, COALESCE((v_snap->>'py')::double precision, py))),
          pz = LEAST(256, GREATEST(-256, COALESCE((v_snap->>'pz')::double precision, pz))),
          yaw = COALESCE((v_snap->>'yaw')::double precision, yaw),
          pitch = LEAST(89, GREATEST(-89, COALESCE((v_snap->>'pitch')::double precision, pitch))),
          facing_x = COALESCE((v_snap->>'facing_x')::double precision, facing_x),
          facing_y = COALESCE((v_snap->>'facing_y')::double precision, facing_y),
          selected_slot = LEAST(8, GREATEST(0, COALESCE((v_snap->>'selected_slot')::smallint, selected_slot))),
          save_version = save_version + 1
      WHERE game_account_id = v_s.game_account_id AND save_version = v_expected_ver
      RETURNING save_version INTO v_new_ver;

      IF NOT FOUND THEN
        SELECT save_version INTO v_new_ver FROM pokecraft.players WHERE game_account_id = v_s.game_account_id;
        v_results := v_results || jsonb_build_object('session_id', v_sid, 'status', 'SAVE_CONFLICT', 'current_version', v_new_ver);
      ELSE
        v_results := v_results || jsonb_build_object('session_id', v_sid, 'status', 'SAVED', 'save_version', v_new_ver);
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('results', v_results, 'serverNow', pg_catalog.now());
END;
$$;

-- One-time legacy v3 localStorage import with safety caps (`LEGACY_UNVERIFIED`)
CREATE OR REPLACE FUNCTION api.rpc_import_legacy_save(
  p_session_id uuid,
  p_legacy_slot integer,
  p_payload jsonb,
  p_operation_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_s record;
  v_hash text;
  v_cap_gold bigint;
  v_cap_gem bigint;
BEGIN
  SELECT * INTO v_s FROM core.fn_assert_active_session(p_session_id, NULL);

  IF EXISTS (SELECT 1 FROM core.legacy_import_receipts r WHERE r.game_account_id = v_s.game_account_id) THEN
    RAISE EXCEPTION 'LEGACY_ALREADY_IMPORTED';
  END IF;

  v_hash := core.fn_hash_sha256(p_payload::text);

  IF v_s.game_id = 'dragonsoul' THEN
    v_cap_gold := LEAST(100000, GREATEST(0, COALESCE((p_payload->>'gold')::bigint, 600)));
    v_cap_gem  := LEAST(150, GREATEST(0, COALESCE((p_payload->>'gem')::bigint, 25)));

    UPDATE dragonsoul.characters
    SET created = true,
        planet = CASE WHEN (p_payload->>'planet') IN ('earth','namek','saiyan') THEN p_payload->>'planet' ELSE planet END,
        map_id = LEAST(5, GREATEST(0, COALESCE((p_payload->>'mapId')::smallint, 0))),
        unlocked_map_max = LEAST(5, GREATEST(0, COALESCE((p_payload->>'mapId')::smallint, 0))),
        sm = LEAST(5000000, GREATEST(1500, COALESCE((p_payload->>'sm')::bigint, 1500))),
        tn = LEAST(2000000, GREATEST(0, COALESCE((p_payload->>'tn')::bigint, 800))),
        gold = v_cap_gold,
        gem = v_cap_gem,
        stars = LEAST(7, GREATEST(0, COALESCE((p_payload->>'stars')::smallint, 0))),
        save_version = save_version + 1
    WHERE game_account_id = v_s.game_account_id;

    INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
    VALUES (v_s.game_account_id, 'dragonsoul', 'GOLD', v_cap_gold, v_cap_gold, 'LEGACY_IMPORT', p_operation_id);

  ELSIF v_s.game_id = 'grandsea' THEN
    v_cap_gold := LEAST(100000, GREATEST(0, COALESCE((p_payload->>'beli')::bigint, 500)));
    UPDATE grandsea.characters
    SET created = true,
        level = LEAST(120, GREATEST(1, COALESCE((p_payload->>'level')::int, 1))),
        beli = v_cap_gold,
        stat_points = LEAST(360, GREATEST(0, COALESCE((p_payload->>'statPoints')::int, 3))),
        save_version = save_version + 1
    WHERE game_account_id = v_s.game_account_id;

    INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code, operation_id)
    VALUES (v_s.game_account_id, 'grandsea', 'BELI', v_cap_gold, v_cap_gold, 'LEGACY_IMPORT', p_operation_id);

  ELSIF v_s.game_id = 'pokecraft' THEN
    v_cap_gold := LEAST(10000, GREATEST(0, COALESCE((p_payload->>'gold')::bigint, 120)));
    UPDATE pokecraft.players
    SET gold = v_cap_gold,
        save_version = save_version + 1
    WHERE game_account_id = v_s.game_account_id;
  END IF;

  INSERT INTO core.legacy_import_receipts (game_account_id, owner_user_id, game_id, legacy_slot, payload_hash, trust_level, cap_policy)
  VALUES (v_s.game_account_id, v_s.owner_user_id, v_s.game_id, GREATEST(1, p_legacy_slot), v_hash, 'LEGACY_UNVERIFIED', '{"maxGold":100000}'::jsonb);

  RETURN jsonb_build_object('imported', true, 'state', core.fn_load_game_state_by_account(v_s.game_account_id, v_s.game_id));
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_get_latest_release(p_platform text DEFAULT 'android')
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT to_jsonb(r.*)
  FROM core.app_releases r
  WHERE r.platform = COALESCE(p_platform, 'android') AND r.status = 'PUBLISHED'
  ORDER BY r.version_code DESC
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION api.rpc_list_announcements(p_game_id text DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object('id', a.id, 'title', a.title, 'body', a.body, 'target_game_id', a.target_game_id, 'starts_at', a.starts_at, 'ends_at', a.ends_at)
    ORDER BY a.starts_at DESC
  ), '[]'::jsonb)
  FROM core.announcements a
  WHERE a.status = 'PUBLISHED'
    AND a.starts_at <= pg_catalog.now()
    AND (a.ends_at IS NULL OR a.ends_at >= pg_catalog.now())
    AND (p_game_id IS NULL OR a.target_game_id IS NULL OR a.target_game_id = p_game_id);
$$;

CREATE OR REPLACE FUNCTION api.rpc_export_my_data()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_accounts jsonb;
BEGIN
  v_prof := core.fn_assert_active_master();

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'account', jsonb_build_object('id', ga.id, 'game_id', ga.game_id, 'username', ga.username, 'status', ga.status, 'created_at', ga.created_at),
      'state', core.fn_load_game_state_by_account(ga.id, ga.game_id)
    )
  ), '[]'::jsonb)
  INTO v_accounts
  FROM core.game_accounts ga WHERE ga.owner_user_id = v_prof.id;

  INSERT INTO core.data_export_requests (user_id, completed_at, status)
  VALUES (v_prof.id, pg_catalog.now(), 'COMPLETED');

  RETURN jsonb_build_object(
    'exported_at', pg_catalog.now(),
    'profile', to_jsonb(v_prof.*),
    'game_accounts', v_accounts
  );
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_request_account_deletion()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_req_id uuid;
BEGIN
  v_prof := core.fn_assert_active_master();

  INSERT INTO core.account_deletion_requests (user_id, execute_after, status)
  VALUES (v_prof.id, pg_catalog.now() + interval '14 days', 'PENDING')
  RETURNING id INTO v_req_id;

  INSERT INTO core.audit_logs (actor_id, actor_role, action, target_type, target_id)
  VALUES (v_prof.id, v_prof.role, 'REQUEST_ACCOUNT_DELETION', 'platform_profile', v_prof.id::text);

  RETURN jsonb_build_object('request_id', v_req_id, 'grace_days', 14);
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_report_client_error(
  p_app_version text,
  p_game_id text,
  p_error_code text,
  p_correlation_id text,
  p_details jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO core.client_error_reports (user_id, app_version, game_id, error_code, correlation_id, details)
  VALUES (auth.uid(), left(COALESCE(p_app_version, 'unknown'), 32), p_game_id, left(COALESCE(p_error_code, 'ERR'), 64), left(COALESCE(p_correlation_id, ''), 64), COALESCE(p_details, '{}'::jsonb));

  RETURN jsonb_build_object('recorded', true);
END;
$$;

-- Strict RPC Privileges
REVOKE EXECUTE ON FUNCTION api.rpc_get_my_profile() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION api.rpc_list_my_game_accounts(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION api.rpc_register_game_account(text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION api.rpc_login_game_account(text, text, text, uuid, uuid, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION api.rpc_reset_my_game_account_password(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION api.rpc_heartbeat_game_sessions(uuid[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION api.rpc_close_game_session(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION api.rpc_load_game_state(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION api.rpc_save_game_states(jsonb) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION api.rpc_import_legacy_save(uuid, integer, jsonb, uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION api.rpc_export_my_data() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION api.rpc_request_account_deletion() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION api.rpc_report_client_error(text, text, text, text, jsonb) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION api.rpc_get_my_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_list_my_game_accounts(text) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_register_game_account(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_login_game_account(text, text, text, uuid, uuid, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_reset_my_game_account_password(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_heartbeat_game_sessions(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_close_game_session(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_load_game_state(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_save_game_states(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_import_legacy_save(uuid, integer, jsonb, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_export_my_data() TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_request_account_deletion() TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_report_client_error(text, text, text, text, jsonb) TO authenticated;

GRANT EXECUTE ON FUNCTION api.rpc_get_latest_release(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_list_announcements(text) TO anon, authenticated;
