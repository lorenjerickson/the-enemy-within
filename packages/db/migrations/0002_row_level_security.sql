-- Tenancy and access in the database (G0d D23, D24). Hand-written (D5).
-- The application connects as wanderlust_app (owns nothing, can't bypass row-level security) and begins every
-- transaction with SET LOCAL app.world_id, app.user_id and app.as from the address the service proved (EV47); for a
-- player's or spectator's request it also SETs LOCAL ROLE wanderlust_player, which reads views without GM-only parts.

CREATE FUNCTION app_world_id() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.world_id', true), '')::uuid $$;
--> statement-breakpoint
CREATE FUNCTION app_user_id() RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;
--> statement-breakpoint

-- Worlds: a world's own row is visible in its scope; a GM also sees the worlds they run (to list them, M5).
ALTER TABLE world ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY world_scope ON world USING (id = app_world_id() OR gm_user_id = app_user_id())
  WITH CHECK (id = app_world_id());
--> statement-breakpoint

-- Every world table: only the world in scope (D4, D23).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['layer','campaign','run','run_spectator','artifact','revision','artifact_name','version',
                           'manifest_entry','link','manifest_link'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY world_scope ON %I USING (world_id = app_world_id()) WITH CHECK (world_id = app_world_id())', t);
  END LOOP;
END $$;
--> statement-breakpoint

-- Player-facing views (D24): no GM-only facet, no GM-only links. The player's role is granted these views and never
-- the tables, so a GM-only fact can't leave the database on a player's request. The views run with their owner's
-- rights, so they filter by the world in scope themselves; security_barrier keeps a caller's own conditions from
-- being evaluated before that filter.
CREATE VIEW player_revision WITH (security_barrier = true) AS
  SELECT world_id, artifact_id, layer_id, number, fields, shape_version, tombstone, name, author_user_id, created_at
  FROM revision WHERE world_id = app_world_id();
--> statement-breakpoint
CREATE VIEW player_link WITH (security_barrier = true) AS
  SELECT world_id, layer_id, id, from_artifact_id, kind, to_artifact_id, attrs, tombstone, number, created_at
  FROM link WHERE world_id = app_world_id() AND NOT gm_only;
--> statement-breakpoint

-- The application's grants. Artifacts, revisions, versions, manifests and links are append-only: a change is a new
-- revision, a removal a tombstone (D9, D11), a version immutable (D10).
GRANT SELECT, INSERT ON app_user, invitation TO wanderlust_app;
--> statement-breakpoint
GRANT UPDATE (auth0_subject, removed_at) ON app_user TO wanderlust_app;
--> statement-breakpoint
GRANT UPDATE (sent_at, accepted_at) ON invitation TO wanderlust_app;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON user_role TO wanderlust_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON world, layer, campaign, run TO wanderlust_app;
--> statement-breakpoint
GRANT UPDATE (name, naming_theme) ON world TO wanderlust_app;
--> statement-breakpoint
GRANT UPDATE (name, pinned_world_version_id) ON campaign TO wanderlust_app;
--> statement-breakpoint
GRANT UPDATE (name, status, ended_how, pinned_campaign_version_id, game_time) ON run TO wanderlust_app;
--> statement-breakpoint
GRANT SELECT, INSERT, DELETE ON run_spectator TO wanderlust_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON artifact, revision, version, manifest_entry, link, manifest_link TO wanderlust_app;
--> statement-breakpoint
GRANT SELECT ON artifact_name, player_revision, player_link TO wanderlust_app;
--> statement-breakpoint

-- A player's or spectator's reads: never the tables with GM-only parts (revision, link), only their views (D24).
GRANT SELECT ON world, layer, campaign, run, run_spectator, artifact, artifact_name, version, manifest_entry,
  manifest_link, player_revision, player_link TO wanderlust_player;
