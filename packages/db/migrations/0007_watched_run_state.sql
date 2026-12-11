-- A spectator's list shows each run's state (Loren, 2026-12-11): the same owner-run function, with the projection.
DROP FUNCTION my_watched_runs();
--> statement-breakpoint
CREATE FUNCTION my_watched_runs() RETURNS TABLE (world_id uuid, campaign_id uuid, run_id uuid, run_name text, world_name text, state jsonb)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT r.world_id, r.campaign_id, r.id, r.name, w.name, rs.state
  FROM run_spectator s JOIN run r ON r.world_id = s.world_id AND r.id = s.run_id JOIN world w ON w.id = r.world_id
  LEFT JOIN run_state rs ON rs.world_id = r.world_id AND rs.run_id = r.id
  WHERE s.user_id = app_user_id() $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION my_watched_runs() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION my_watched_runs() TO wanderlust_app;
