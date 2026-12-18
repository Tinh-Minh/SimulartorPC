-- ============================================================================
-- SimPC v4.0.0 — Migration 0005: Admin/GM/Mod RBAC RPCs & Security Hardening
-- ============================================================================

CREATE OR REPLACE FUNCTION core.fn_assert_staff_role(
  p_allowed_roles text[],
  p_game_id text DEFAULT NULL
)
RETURNS core.platform_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
BEGIN
  v_prof := core.fn_assert_active_master();
  IF NOT (v_prof.role = ANY(p_allowed_roles)) THEN
    RAISE EXCEPTION 'FORBIDDEN_INSUFFICIENT_ROLE';
  END IF;

  IF v_prof.role IN ('MOD', 'GM') AND p_game_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM core.staff_game_assignments sga
      WHERE sga.user_id = v_prof.id AND sga.game_id = p_game_id
    ) THEN
      RAISE EXCEPTION 'FORBIDDEN_GAME_SCOPE';
    END IF;
  END IF;

  RETURN v_prof;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_admin_dashboard_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_users integer;
  v_accounts integer;
  v_active_sessions integer;
  v_tx_24h integer;
BEGIN
  v_prof := core.fn_assert_staff_role(ARRAY['ADMIN', 'GM', 'MOD'], NULL);

  SELECT count(*) INTO v_users FROM core.platform_profiles;
  SELECT count(*) INTO v_accounts FROM core.game_accounts;
  SELECT count(*) INTO v_active_sessions FROM core.game_sessions WHERE status = 'ACTIVE' AND expires_at > pg_catalog.now();
  SELECT count(*) INTO v_tx_24h FROM core.game_transactions WHERE created_at >= pg_catalog.now() - interval '24 hours';

  RETURN jsonb_build_object(
    'caller_role', v_prof.role,
    'total_users', v_users,
    'total_game_accounts', v_accounts,
    'active_sessions', v_active_sessions,
    'transactions_24h', v_tx_24h,
    'serverNow', pg_catalog.now()
  );
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_admin_list_users(
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT 50
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_q text := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_rows jsonb;
BEGIN
  v_prof := core.fn_assert_staff_role(ARRAY['ADMIN', 'MOD'], NULL);

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'display_name', p.display_name,
      'role', p.role,
      'status', p.status,
      'created_at', p.created_at,
      'subaccount_count', (SELECT count(*) FROM core.game_accounts ga WHERE ga.owner_user_id = p.id)
    ) ORDER BY p.created_at DESC
  ), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT * FROM core.platform_profiles p
    WHERE v_q IS NULL OR p.display_name ILIKE '%' || v_q || '%' OR p.id::text = v_q
    ORDER BY p.created_at DESC
    LIMIT LEAST(100, GREATEST(1, COALESCE(p_limit, 50)))
  ) p;

  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_admin_list_game_accounts(
  p_game_id text DEFAULT NULL,
  p_search text DEFAULT NULL,
  p_limit integer DEFAULT 50
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_q text := NULLIF(btrim(COALESCE(p_search, '')), '');
  v_rows jsonb;
BEGIN
  v_prof := core.fn_assert_staff_role(ARRAY['ADMIN', 'GM', 'MOD'], p_game_id);

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', ga.id,
      'game_id', ga.game_id,
      'username', ga.username,
      'status', ga.status,
      'owner_user_id', ga.owner_user_id,
      'owner_name', p.display_name,
      'last_login_at', ga.last_login_at,
      'created_at', ga.created_at
    ) ORDER BY ga.created_at DESC
  ), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT ga.*
    FROM core.game_accounts ga
    WHERE (p_game_id IS NULL OR ga.game_id = p_game_id)
      AND (v_prof.role = 'ADMIN' OR EXISTS (
        SELECT 1 FROM core.staff_game_assignments sga WHERE sga.user_id = v_prof.id AND sga.game_id = ga.game_id
      ))
      AND (v_q IS NULL OR ga.username ILIKE '%' || v_q || '%' OR ga.id::text = v_q)
    ORDER BY ga.created_at DESC
    LIMIT LEAST(100, GREATEST(1, COALESCE(p_limit, 50)))
  ) ga
  JOIN core.platform_profiles p ON p.id = ga.owner_user_id;

  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_admin_set_subaccount_status(
  p_game_account_id uuid,
  p_status text,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_acc core.game_accounts;
  v_prof core.platform_profiles;
BEGIN
  IF p_status NOT IN ('ACTIVE', 'BANNED', 'DISABLED') THEN
    RAISE EXCEPTION 'INVALID_STATUS';
  END IF;

  SELECT * INTO v_acc FROM core.game_accounts WHERE id = p_game_account_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SUBACCOUNT_NOT_FOUND'; END IF;

  v_prof := core.fn_assert_staff_role(ARRAY['ADMIN', 'GM', 'MOD'], v_acc.game_id);

  UPDATE core.game_accounts SET status = p_status WHERE id = v_acc.id;
  IF p_status <> 'ACTIVE' THEN
    UPDATE core.game_sessions SET status = 'REVOKED', closed_at = pg_catalog.now()
    WHERE game_account_id = v_acc.id AND status = 'ACTIVE';
  END IF;

  INSERT INTO core.audit_logs (actor_id, actor_role, action, target_type, target_id, game_id, game_account_id, details)
  VALUES (v_prof.id, v_prof.role, 'ADMIN_SET_SUBACCOUNT_STATUS', 'game_account', v_acc.id::text, v_acc.game_id, v_acc.id, jsonb_build_object('status', p_status, 'reason', p_reason));

  RETURN jsonb_build_object('ok', true, 'status', p_status);
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_admin_change_user_role(
  p_target_user_id uuid,
  p_new_role text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
BEGIN
  v_prof := core.fn_assert_staff_role(ARRAY['ADMIN'], NULL);
  IF p_new_role NOT IN ('PLAYER', 'VIP', 'MOD', 'GM', 'ADMIN') THEN
    RAISE EXCEPTION 'INVALID_ROLE';
  END IF;

  UPDATE core.platform_profiles SET role = p_new_role WHERE id = p_target_user_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'USER_NOT_FOUND'; END IF;

  INSERT INTO core.audit_logs (actor_id, actor_role, action, target_type, target_id, details)
  VALUES (v_prof.id, v_prof.role, 'ADMIN_CHANGE_ROLE', 'platform_profile', p_target_user_id::text, jsonb_build_object('new_role', p_new_role));

  RETURN jsonb_build_object('ok', true, 'role', p_new_role);
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_admin_grant_currency(
  p_game_account_id uuid,
  p_currency text,
  p_amount bigint,
  p_reason text DEFAULT 'GM_SUPPORT'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_acc core.game_accounts;
  v_prof core.platform_profiles;
  v_cur text := upper(COALESCE(p_currency, ''));
  v_after bigint;
BEGIN
  IF p_amount IS NULL OR p_amount = 0 OR abs(p_amount) > 10000000 THEN
    RAISE EXCEPTION 'INVALID_GRANT_AMOUNT';
  END IF;

  SELECT * INTO v_acc FROM core.game_accounts WHERE id = p_game_account_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SUBACCOUNT_NOT_FOUND'; END IF;

  v_prof := core.fn_assert_staff_role(ARRAY['ADMIN', 'GM'], v_acc.game_id);

  IF v_acc.game_id = 'dragonsoul' THEN
    IF v_cur = 'GOLD' THEN
      UPDATE dragonsoul.characters SET gold = GREATEST(0, gold + p_amount), save_version = save_version + 1
      WHERE game_account_id = v_acc.id RETURNING gold INTO v_after;
    ELSIF v_cur = 'GEM' THEN
      UPDATE dragonsoul.characters SET gem = GREATEST(0, gem + p_amount), save_version = save_version + 1
      WHERE game_account_id = v_acc.id RETURNING gem INTO v_after;
    ELSE
      RAISE EXCEPTION 'UNSUPPORTED_CURRENCY';
    END IF;
  ELSIF v_acc.game_id = 'grandsea' THEN
    IF v_cur = 'BELI' THEN
      UPDATE grandsea.characters SET beli = GREATEST(0, beli + p_amount), save_version = save_version + 1
      WHERE game_account_id = v_acc.id RETURNING beli INTO v_after;
    ELSE
      RAISE EXCEPTION 'UNSUPPORTED_CURRENCY';
    END IF;
  ELSIF v_acc.game_id = 'pokecraft' THEN
    IF v_cur = 'GOLD' THEN
      UPDATE pokecraft.players SET gold = GREATEST(0, gold + p_amount), save_version = save_version + 1
      WHERE game_account_id = v_acc.id RETURNING gold INTO v_after;
    ELSE
      RAISE EXCEPTION 'UNSUPPORTED_CURRENCY';
    END IF;
  END IF;

  INSERT INTO core.economy_ledger (game_account_id, game_id, currency_code, delta, balance_after, reason_code)
  VALUES (v_acc.id, v_acc.game_id, v_cur, p_amount, v_after, left(COALESCE(p_reason, 'GM_SUPPORT'), 40));

  INSERT INTO core.audit_logs (actor_id, actor_role, action, target_type, target_id, game_id, game_account_id, details)
  VALUES (v_prof.id, v_prof.role, 'ADMIN_GRANT_CURRENCY', 'game_account', v_acc.id::text, v_acc.game_id, v_acc.id, jsonb_build_object('currency', v_cur, 'amount', p_amount, 'after', v_after, 'reason', p_reason));

  RETURN jsonb_build_object('ok', true, 'balance_after', v_after);
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_admin_list_audit_logs(p_limit integer DEFAULT 50)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_rows jsonb;
BEGIN
  v_prof := core.fn_assert_staff_role(ARRAY['ADMIN', 'GM', 'MOD'], NULL);
  SELECT COALESCE(jsonb_agg(to_jsonb(a.*) ORDER BY a.created_at DESC), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT * FROM core.audit_logs
    ORDER BY created_at DESC
    LIMIT LEAST(100, GREATEST(1, COALESCE(p_limit, 50)))
  ) a;
  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION api.rpc_admin_upsert_announcement(
  p_title text,
  p_body text,
  p_target_game_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_prof core.platform_profiles;
  v_id uuid;
BEGIN
  v_prof := core.fn_assert_staff_role(ARRAY['ADMIN', 'GM'], p_target_game_id);
  INSERT INTO core.announcements (title, body, target_game_id, status, created_by)
  VALUES (p_title, p_body, p_target_game_id, 'PUBLISHED', v_prof.id)
  RETURNING id INTO v_id;

  INSERT INTO core.audit_logs (actor_id, actor_role, action, target_type, target_id, game_id)
  VALUES (v_prof.id, v_prof.role, 'PUBLISH_ANNOUNCEMENT', 'announcement', v_id::text, p_target_game_id);

  RETURN jsonb_build_object('id', v_id);
END;
$$;

-- Hardening internal functions in `core` & `pokecraft`
REVOKE ALL ON FUNCTION core.fn_touch_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION core.fn_handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION core.fn_assert_active_master() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION core.fn_hash_sha256(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION core.fn_assert_active_session(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION core.fn_load_game_state_by_account(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION core.fn_idempotent_lookup(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION core.fn_idempotent_save(uuid, uuid, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION core.fn_assert_staff_role(text[], text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION pokecraft.fn_enforce_party_cap() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION api.rpc_admin_dashboard_stats() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_admin_list_users(text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_admin_list_game_accounts(text, text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_admin_set_subaccount_status(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_admin_change_user_role(uuid, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_admin_grant_currency(uuid, text, bigint, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_admin_list_audit_logs(integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION api.rpc_admin_upsert_announcement(text, text, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION api.rpc_admin_dashboard_stats() TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_admin_list_users(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_admin_list_game_accounts(text, text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_admin_set_subaccount_status(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_admin_change_user_role(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_admin_grant_currency(uuid, text, bigint, text) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_admin_list_audit_logs(integer) TO authenticated;
GRANT EXECUTE ON FUNCTION api.rpc_admin_upsert_announcement(text, text, text) TO authenticated;

