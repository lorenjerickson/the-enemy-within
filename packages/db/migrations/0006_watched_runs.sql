-- The runs a spectator has been let watch, across worlds (G4: their home page). Row-level security shows one world per
-- transaction, so this runs as its owner and answers only the calling account's own admissions (app.user_id), never
-- anyone else's, and nothing but the names needed to link to the run.
CREATE FUNCTION my_watched_runs() RETURNS TABLE (world_id uuid, campaign_id uuid, run_id uuid, run_name text, world_name text)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.world_id, r.campaign_id, r.id, r.name, w.name
  FROM run_spectator s JOIN run r ON r.world_id = s.world_id AND r.id = s.run_id JOIN world w ON w.id = r.world_id
  WHERE s.user_id = app_user_id() $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION my_watched_runs() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION my_watched_runs() TO wanderlust_app;
