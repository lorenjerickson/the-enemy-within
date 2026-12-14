CREATE TABLE "campaign_player" (
	"world_id" uuid NOT NULL,
	"campaign_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"invited_by" uuid NOT NULL,
	"invited_at" timestamp with time zone DEFAULT now() NOT NULL,
	"joined_at" timestamp with time zone,
	"withdrawn_at" timestamp with time zone,
	CONSTRAINT "campaign_player_world_id_campaign_id_user_id_pk" PRIMARY KEY("world_id","campaign_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "campaign_player" ADD CONSTRAINT "campaign_player_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_player" ADD CONSTRAINT "campaign_player_invited_by_app_user_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_player" ADD CONSTRAINT "campaign_player_world_id_campaign_id_campaign_world_id_id_fk" FOREIGN KEY ("world_id","campaign_id") REFERENCES "public"."campaign"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- F3c: world data, scoped by world like every world table (D23). Revoking an invitation's account takes its campaign
-- places with it (the cascade above).
ALTER TABLE campaign_player ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY world_scope ON campaign_player USING (world_id = app_world_id()) WITH CHECK (world_id = app_world_id());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON campaign_player TO wanderlust_app;
--> statement-breakpoint
-- A player's own invitations, across worlds (their home page): owner-run, like a spectator's watched runs.
CREATE FUNCTION my_campaigns() RETURNS TABLE (world_id uuid, world_name text, campaign_id uuid, campaign_name text, gm_user_id uuid, invited_at timestamptz, joined_at timestamptz)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.world_id, w.name, p.campaign_id, c.name, w.gm_user_id, p.invited_at, p.joined_at
  FROM campaign_player p JOIN campaign c ON c.world_id = p.world_id AND c.id = p.campaign_id JOIN world w ON w.id = p.world_id
  WHERE p.user_id = app_user_id() AND p.withdrawn_at IS NULL $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION my_campaigns() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION my_campaigns() TO wanderlust_app;
--> statement-breakpoint
-- A player accepts their own invitation (joining again changes nothing); false if there's none to accept.
CREATE FUNCTION join_campaign(c uuid) RETURNS boolean
  LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public AS $$
  WITH done AS (
    UPDATE campaign_player SET joined_at = coalesce(joined_at, now())
    WHERE campaign_id = c AND user_id = app_user_id() AND withdrawn_at IS NULL RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM done) $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION join_campaign(uuid) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION join_campaign(uuid) TO wanderlust_app;
