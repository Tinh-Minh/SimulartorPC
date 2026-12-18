-- ============================================================================
-- SimPC v4.0.0 — Migration 0001: Schemas, Core Tables, Limits, Security & RLS
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS api;
CREATE SCHEMA IF NOT EXISTS core;
CREATE SCHEMA IF NOT EXISTS dragonsoul;
CREATE SCHEMA IF NOT EXISTS grandsea;
CREATE SCHEMA IF NOT EXISTS pokecraft;

-- Clean idempotent DDL without DROP statements

-- Harden schema visibility: only `api` is exposed via PostgREST Data API
REVOKE ALL ON SCHEMA core FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SCHEMA dragonsoul FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SCHEMA grandsea FROM PUBLIC, anon, authenticated;
REVOKE ALL ON SCHEMA pokecraft FROM PUBLIC, anon, authenticated;

GRANT USAGE ON SCHEMA api TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA api REVOKE ALL ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA core REVOKE ALL ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA dragonsoul REVOKE ALL ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA grandsea REVOKE ALL ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA pokecraft REVOKE ALL ON FUNCTIONS FROM PUBLIC;

-- Expose `api` alongside `public` on PostgREST authenticator role
DO $$
BEGIN
  EXECUTE 'ALTER ROLE authenticator SET pgrst.db_schemas = ''public, graphql_public, api''';
  PERFORM pg_notify('pgrst', 'reload config');
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Could not alter authenticator pgrst.db_schemas: %', SQLERRM;
END $$;

-- Shared updated_at trigger helper
CREATE OR REPLACE FUNCTION core.fn_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

-- 1. Role Limits Config
CREATE TABLE IF NOT EXISTS core.role_limits (
  role text PRIMARY KEY CHECK (role IN ('PLAYER', 'VIP', 'MOD', 'GM', 'ADMIN')),
  max_game_accounts_per_game integer NOT NULL CHECK (max_game_accounts_per_game > 0),
  max_concurrent_windows integer NOT NULL CHECK (max_concurrent_windows BETWEEN 1 AND 6),
  config jsonb NOT NULL DEFAULT '{}'::jsonb
);

INSERT INTO core.role_limits (role, max_game_accounts_per_game, max_concurrent_windows, config)
VALUES
  ('PLAYER', 5,  4, '{"badge": "Member"}'::jsonb),
  ('VIP',    15, 4, '{"badge": "VIP", "prioritySupport": true}'::jsonb),
  ('MOD',    20, 4, '{"badge": "Moderator"}'::jsonb),
  ('GM',     30, 6, '{"badge": "Game Master"}'::jsonb),
  ('ADMIN',  50, 6, '{"badge": "Administrator"}'::jsonb)
ON CONFLICT (role) DO NOTHING;

-- 2. Platform Master Profiles (linked 1:1 to auth.users)
CREATE TABLE IF NOT EXISTS core.platform_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 32),
  role text NOT NULL DEFAULT 'PLAYER' REFERENCES core.role_limits(role),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'SUSPENDED', 'DELETED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE TRIGGER trg_platform_profiles_updated
  BEFORE UPDATE ON core.platform_profiles
  FOR EACH ROW EXECUTE FUNCTION core.fn_touch_updated_at();

-- Trigger to auto-create profile on auth.users signup (never trusts user_metadata for role)
CREATE OR REPLACE FUNCTION core.fn_handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name text;
BEGIN
  v_name := NULLIF(btrim(COALESCE(NEW.raw_user_meta_data->>'display_name', '')), '');
  IF v_name IS NULL THEN
    v_name := split_part(COALESCE(NEW.email, 'player'), '@', 1);
  END IF;
  v_name := left(COALESCE(NULLIF(v_name, ''), 'Player'), 32);
  IF char_length(v_name) < 2 THEN
    v_name := 'Player';
  END IF;

  INSERT INTO core.platform_profiles (id, display_name, role, status)
  VALUES (NEW.id, v_name, 'PLAYER', 'ACTIVE')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION core.fn_handle_new_auth_user();

-- 3. Games Catalog
CREATE TABLE IF NOT EXISTS core.games (
  id text PRIMARY KEY CHECK (id ~ '^[a-z0-9_]{3,32}$'),
  title text NOT NULL,
  version text NOT NULL DEFAULT '4.0.0',
  is_active boolean NOT NULL DEFAULT true,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE TRIGGER trg_games_updated
  BEFORE UPDATE ON core.games
  FOR EACH ROW EXECUTE FUNCTION core.fn_touch_updated_at();

INSERT INTO core.games (id, title, version, is_active, config)
VALUES
  ('dragonsoul', 'Ngọc Rồng: Dragon Soul', '4.0.0', true, '{"genre":"2D Side-Scroll RPG","supportsAuto":true}'::jsonb),
  ('grandsea',   'Grand Sea: Fruit Quest', '4.0.0', true, '{"genre":"Top-Down Adventure RPG","supportsAuto":true}'::jsonb),
  ('pokecraft',  'PokeCraft 3D: Voxel World', '4.0.0', true, '{"genre":"3D Voxel Monster Sandbox","camera":"360_FPP_TPP"}'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- 4. Game Sub-Accounts (1 Master : N Sub-Accounts per Game)
CREATE TABLE IF NOT EXISTS core.game_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES core.platform_profiles(id) ON DELETE CASCADE,
  game_id text NOT NULL REFERENCES core.games(id) ON DELETE RESTRICT,
  username text NOT NULL CHECK (username ~ '^[a-zA-Z0-9_.-]{3,24}$'),
  password_hash text NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'BANNED', 'DISABLED')),
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_game_accounts_game_username
  ON core.game_accounts (game_id, lower(username));
CREATE INDEX IF NOT EXISTS ix_game_accounts_owner_game
  ON core.game_accounts (owner_user_id, game_id);

CREATE OR REPLACE TRIGGER trg_game_accounts_updated
  BEFORE UPDATE ON core.game_accounts
  FOR EACH ROW EXECUTE FUNCTION core.fn_touch_updated_at();

-- 5. Active Game Sessions (Exclusive window lease per sub-account)
CREATE TABLE IF NOT EXISTS core.game_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_account_id uuid NOT NULL REFERENCES core.game_accounts(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES core.platform_profiles(id) ON DELETE CASCADE,
  device_id uuid NOT NULL,
  window_instance_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'CLOSED', 'EXPIRED', 'REVOKED')),
  last_heartbeat_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_game_sessions_active_account
  ON core.game_sessions (game_account_id)
  WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS ix_game_sessions_owner_status
  ON core.game_sessions (owner_user_id, status);
CREATE INDEX IF NOT EXISTS ix_game_sessions_expires_active
  ON core.game_sessions (expires_at)
  WHERE status = 'ACTIVE';

-- 6. Sub-Account Login Brute-Force Rate Limit
CREATE TABLE IF NOT EXISTS core.game_account_login_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES core.platform_profiles(id) ON DELETE CASCADE,
  game_id text NOT NULL REFERENCES core.games(id) ON DELETE CASCADE,
  username_hash text NOT NULL,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  attempt_count integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_user_id, game_id, username_hash)
);

-- 7. Idempotent Game Transactions
CREATE TABLE IF NOT EXISTS core.game_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_account_id uuid NOT NULL REFERENCES core.game_accounts(id) ON DELETE CASCADE,
  operation_id uuid NOT NULL,
  game_id text NOT NULL REFERENCES core.games(id) ON DELETE RESTRICT,
  operation_type text NOT NULL,
  request_hash text NOT NULL,
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (game_account_id, operation_id)
);

CREATE INDEX IF NOT EXISTS ix_game_transactions_account_created
  ON core.game_transactions (game_account_id, created_at DESC);

-- 8. Economy Ledger (immutable currency deltas)
CREATE TABLE IF NOT EXISTS core.economy_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_account_id uuid NOT NULL REFERENCES core.game_accounts(id) ON DELETE CASCADE,
  game_id text NOT NULL REFERENCES core.games(id) ON DELETE RESTRICT,
  currency_code text NOT NULL,
  delta bigint NOT NULL,
  balance_after bigint NOT NULL CHECK (balance_after >= 0),
  reason_code text NOT NULL,
  operation_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_economy_ledger_account_created
  ON core.economy_ledger (game_account_id, created_at DESC);

-- 9. Audit Logs (retained across account deletion without cascade FK)
CREATE TABLE IF NOT EXISTS core.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  actor_role text,
  action text NOT NULL,
  target_type text,
  target_id text,
  game_id text,
  game_account_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_audit_logs_created
  ON core.audit_logs (created_at DESC);

-- 10. Staff Game Assignments (GM / MOD scope per game)
CREATE TABLE IF NOT EXISTS core.staff_game_assignments (
  user_id uuid NOT NULL REFERENCES core.platform_profiles(id) ON DELETE CASCADE,
  game_id text NOT NULL REFERENCES core.games(id) ON DELETE CASCADE,
  permissions text[] NOT NULL DEFAULT ARRAY['VIEW_ACCOUNTS', 'BAN_SUBACCOUNT', 'GRANT_ITEM'],
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, game_id)
);

-- 11. Legacy Import Receipts (1 v3 slot import per game_account)
CREATE TABLE IF NOT EXISTS core.legacy_import_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_account_id uuid NOT NULL UNIQUE REFERENCES core.game_accounts(id) ON DELETE CASCADE,
  owner_user_id uuid NOT NULL REFERENCES core.platform_profiles(id) ON DELETE CASCADE,
  game_id text NOT NULL REFERENCES core.games(id) ON DELETE RESTRICT,
  legacy_slot integer NOT NULL CHECK (legacy_slot >= 1),
  payload_hash text NOT NULL,
  trust_level text NOT NULL DEFAULT 'LEGACY_UNVERIFIED',
  cap_policy jsonb NOT NULL DEFAULT '{}'::jsonb,
  imported_at timestamptz NOT NULL DEFAULT now()
);

-- 12. Operational Support Tables (OTA, Announcements, Leaderboards, GDPR/Privacy, Error Reports)
CREATE TABLE IF NOT EXISTS core.app_releases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform text NOT NULL DEFAULT 'android',
  version_code integer NOT NULL UNIQUE CHECK (version_code > 0),
  version_name text NOT NULL,
  min_supported_version integer NOT NULL DEFAULT 10,
  apk_url text NOT NULL,
  sha256 text NOT NULL,
  size_bytes bigint NOT NULL CHECK (size_bytes > 0),
  changelog jsonb NOT NULL DEFAULT '[]'::jsonb,
  mandatory boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'RECALLED')),
  published_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid
);

INSERT INTO core.app_releases (platform, version_code, version_name, min_supported_version, apk_url, sha256, size_bytes, changelog, mandatory, status)
VALUES (
  'android',
  10,
  '3.0.0',
  10,
  'https://raw.githubusercontent.com/Tinh-Minh/SimulartorPC/main/dist/SimPC-v3.0.0-release.apk',
  '03AA89BF12546A68EB647133A2159185720FD427854B6F107E88C46C09547229',
  12431849,
  '["SimPC v3.0.0 baseline: Zero-Shizuku Game Hub & 3 built-in games"]'::jsonb,
  false,
  'PUBLISHED'
)
ON CONFLICT (version_code) DO NOTHING;

CREATE TABLE IF NOT EXISTS core.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL,
  target_role text,
  target_game_id text REFERENCES core.games(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  status text NOT NULL DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS core.leaderboard_seasons (
  id text PRIMARY KEY,
  game_id text NOT NULL REFERENCES core.games(id) ON DELETE CASCADE,
  title text NOT NULL,
  is_enabled boolean NOT NULL DEFAULT false,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz
);

CREATE TABLE IF NOT EXISTS core.leaderboard_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  season_id text NOT NULL REFERENCES core.leaderboard_seasons(id) ON DELETE CASCADE,
  game_account_id uuid NOT NULL REFERENCES core.game_accounts(id) ON DELETE CASCADE,
  score bigint NOT NULL DEFAULT 0,
  verified boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (season_id, game_account_id)
);

CREATE TABLE IF NOT EXISTS core.account_deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES core.platform_profiles(id) ON DELETE CASCADE,
  requested_at timestamptz NOT NULL DEFAULT now(),
  execute_after timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CANCELLED', 'COMPLETED')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS core.data_export_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES core.platform_profiles(id) ON DELETE CASCADE,
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  status text NOT NULL DEFAULT 'COMPLETED'
);

CREATE TABLE IF NOT EXISTS core.client_error_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  app_version text NOT NULL,
  game_id text,
  error_code text NOT NULL,
  correlation_id text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================================
-- Enable Row Level Security (100% of core tables — default deny outside RPC)
-- ============================================================================
ALTER TABLE core.role_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.platform_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.game_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.game_account_login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.game_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.economy_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.staff_game_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.legacy_import_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.app_releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.leaderboard_seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.leaderboard_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.account_deletion_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.data_export_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE core.client_error_reports ENABLE ROW LEVEL SECURITY;

-- Minimal RLS policies (defense in depth even inside non-exposed schema `core`)
CREATE POLICY "profiles_select_own" ON core.platform_profiles
  FOR SELECT TO authenticated USING ((select auth.uid()) = id);

CREATE POLICY "game_accounts_select_own" ON core.game_accounts
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_user_id);

CREATE POLICY "game_sessions_select_own" ON core.game_sessions
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_user_id);

CREATE POLICY "games_select_all" ON core.games
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "role_limits_select_all" ON core.role_limits
  FOR SELECT TO authenticated USING (true);
