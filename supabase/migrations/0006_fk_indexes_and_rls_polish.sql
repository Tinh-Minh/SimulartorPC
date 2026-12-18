-- ============================================================================
-- SimPC v4.0.0 — Migration 0006: Covering FK Indexes & Explicit Child RLS Policies
-- ============================================================================

-- Covering indexes for foreign keys (`unindexed_foreign_keys` advisor)
CREATE INDEX IF NOT EXISTS ix_acc_del_user          ON core.account_deletion_requests(user_id);
CREATE INDEX IF NOT EXISTS ix_ann_game              ON core.announcements(target_game_id);
CREATE INDEX IF NOT EXISTS ix_data_exp_user         ON core.data_export_requests(user_id);
CREATE INDEX IF NOT EXISTS ix_ledger_game           ON core.economy_ledger(game_id);
CREATE INDEX IF NOT EXISTS ix_login_att_game        ON core.game_account_login_attempts(game_id);
CREATE INDEX IF NOT EXISTS ix_tx_game               ON core.game_transactions(game_id);
CREATE INDEX IF NOT EXISTS ix_lb_entries_acc        ON core.leaderboard_entries(game_account_id);
CREATE INDEX IF NOT EXISTS ix_lb_seasons_game       ON core.leaderboard_seasons(game_id);
CREATE INDEX IF NOT EXISTS ix_legacy_game           ON core.legacy_import_receipts(game_id);
CREATE INDEX IF NOT EXISTS ix_legacy_owner          ON core.legacy_import_receipts(owner_user_id);
CREATE INDEX IF NOT EXISTS ix_profiles_role         ON core.platform_profiles(role);
CREATE INDEX IF NOT EXISTS ix_staff_game            ON core.staff_game_assignments(game_id);
CREATE INDEX IF NOT EXISTS ix_ds_eq_item            ON dragonsoul.character_equipment(item_id);
CREATE INDEX IF NOT EXISTS ix_ds_inv_item           ON dragonsoul.character_inventory(item_id);
CREATE INDEX IF NOT EXISTS ix_gs_quest_isl          ON grandsea.active_quests(island_id);
CREATE INDEX IF NOT EXISTS ix_gs_fruits_fid         ON grandsea.character_fruits(fruit_id);
CREATE INDEX IF NOT EXISTS ix_gs_swords_sid         ON grandsea.character_swords(sword_id);
CREATE INDEX IF NOT EXISTS ix_pc_creatures_sp       ON pokecraft.creatures(species_id);
CREATE INDEX IF NOT EXISTS ix_pc_dex_sp             ON pokecraft.pokedex_entries(species_id);
CREATE INDEX IF NOT EXISTS ix_pc_sp_type            ON pokecraft.species_catalog(type_id);

-- Explicit owner SELECT policies (defense-in-depth on child/operational tables)
CREATE POLICY "releases_public_select" ON core.app_releases
  FOR SELECT TO anon, authenticated USING (status = 'PUBLISHED');

CREATE POLICY "announcements_public_select" ON core.announcements
  FOR SELECT TO anon, authenticated USING (status = 'PUBLISHED');

CREATE POLICY "acc_del_owner_select" ON core.account_deletion_requests
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "data_exp_owner_select" ON core.data_export_requests
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "ledger_owner_select" ON core.economy_ledger
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM core.game_accounts ga WHERE ga.id = game_account_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "tx_owner_select" ON core.game_transactions
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM core.game_accounts ga WHERE ga.id = game_account_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "legacy_owner_select" ON core.legacy_import_receipts
  FOR SELECT TO authenticated USING ((select auth.uid()) = owner_user_id);

CREATE POLICY "staff_self_select" ON core.staff_game_assignments
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

CREATE POLICY "ds_eq_owner_select" ON dragonsoul.character_equipment
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM dragonsoul.characters c JOIN core.game_accounts ga ON ga.id = c.game_account_id WHERE c.id = character_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "ds_inv_owner_select" ON dragonsoul.character_inventory
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM dragonsoul.characters c JOIN core.game_accounts ga ON ga.id = c.game_account_id WHERE c.id = character_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "ds_db_owner_select" ON dragonsoul.dragon_ball_inventory
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM dragonsoul.characters c JOIN core.game_accounts ga ON ga.id = c.game_account_id WHERE c.id = character_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "ds_q_owner_select" ON dragonsoul.quest_progress
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM dragonsoul.characters c JOIN core.game_accounts ga ON ga.id = c.game_account_id WHERE c.id = character_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "gs_aq_owner_select" ON grandsea.active_quests
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM grandsea.characters c JOIN core.game_accounts ga ON ga.id = c.game_account_id WHERE c.id = character_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "gs_fr_owner_select" ON grandsea.character_fruits
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM grandsea.characters c JOIN core.game_accounts ga ON ga.id = c.game_account_id WHERE c.id = character_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "gs_sw_owner_select" ON grandsea.character_swords
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM grandsea.characters c JOIN core.game_accounts ga ON ga.id = c.game_account_id WHERE c.id = character_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "pc_cr_owner_select" ON pokecraft.creatures
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM pokecraft.players p JOIN core.game_accounts ga ON ga.id = p.game_account_id WHERE p.id = player_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "pc_inv_owner_select" ON pokecraft.inventory_items
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM pokecraft.players p JOIN core.game_accounts ga ON ga.id = p.game_account_id WHERE p.id = player_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "pc_dex_owner_select" ON pokecraft.pokedex_entries
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM pokecraft.players p JOIN core.game_accounts ga ON ga.id = p.game_account_id WHERE p.id = player_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "pc_q_owner_select" ON pokecraft.quest_progress
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM pokecraft.players p JOIN core.game_accounts ga ON ga.id = p.game_account_id WHERE p.id = player_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "pc_w_owner_select" ON pokecraft.worlds
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM pokecraft.players p JOIN core.game_accounts ga ON ga.id = p.game_account_id WHERE p.id = player_id AND ga.owner_user_id = (select auth.uid())));

CREATE POLICY "pc_wb_owner_select" ON pokecraft.world_block_changes
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM pokecraft.worlds w JOIN pokecraft.players p ON p.id = w.player_id JOIN core.game_accounts ga ON ga.id = p.game_account_id WHERE w.id = world_id AND ga.owner_user_id = (select auth.uid())));

