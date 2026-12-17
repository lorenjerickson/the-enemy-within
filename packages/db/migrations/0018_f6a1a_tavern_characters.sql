CREATE TABLE "character_loadout" (
	"world_id" uuid NOT NULL,
	"character_id" uuid NOT NULL,
	"campaign_id" uuid NOT NULL,
	"artifact_id" uuid NOT NULL,
	CONSTRAINT "character_loadout_world_id_character_id_campaign_id_pk" PRIMARY KEY("world_id","character_id","campaign_id")
);
--> statement-breakpoint
CREATE TABLE "player_character" (
	"world_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"health_dice" text NOT NULL,
	"health_rolls" integer[] NOT NULL,
	"health_rolled_at" timestamp with time zone NOT NULL,
	"made_at" timestamp with time zone DEFAULT now() NOT NULL,
	"stash" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"campaign_id" uuid,
	"run_id" uuid,
	"run_joined_at" timestamp with time zone,
	CONSTRAINT "player_character_world_id_id_pk" PRIMARY KEY("world_id","id")
);
--> statement-breakpoint
ALTER TABLE "character_loadout" ADD CONSTRAINT "character_loadout_world_id_character_id_player_character_world_id_id_fk" FOREIGN KEY ("world_id","character_id") REFERENCES "public"."player_character"("world_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "character_loadout" ADD CONSTRAINT "character_loadout_world_id_campaign_id_campaign_world_id_id_fk" FOREIGN KEY ("world_id","campaign_id") REFERENCES "public"."campaign"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_character" ADD CONSTRAINT "player_character_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_character" ADD CONSTRAINT "player_character_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- F6a1a: world data, scoped by world like every world table (D23).
ALTER TABLE player_character ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY world_scope ON player_character USING (world_id = app_world_id()) WITH CHECK (world_id = app_world_id());
--> statement-breakpoint
ALTER TABLE character_loadout ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY world_scope ON character_loadout USING (world_id = app_world_id()) WITH CHECK (world_id = app_world_id());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON player_character, character_loadout TO wanderlust_app;
--> statement-breakpoint
-- The player's own Tavern, across worlds (owner-run, like their campaigns): each character with its world and run.
CREATE FUNCTION my_tavern() RETURNS TABLE (world_id uuid, world_name text, id uuid, campaign_id uuid, run_id uuid, run_name text, made_at timestamptz)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT p.world_id, w.name, p.id, p.campaign_id, p.run_id, r.name, p.made_at
  FROM player_character p JOIN world w ON w.id = p.world_id LEFT JOIN run r ON r.world_id = p.world_id AND r.id = p.run_id
  WHERE p.user_id = app_user_id() $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION my_tavern() FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION my_tavern() TO wanderlust_app;
--> statement-breakpoint
-- F3c's characters move over (Loren, 2026-12-16): each player's character in a campaign becomes their Tavern character,
-- with that campaign's sheet as its loadout; the Tavern character keeps the artifact's id. F6a1's run moves onto it.
INSERT INTO player_character (world_id, id, user_id, health_dice, health_rolls, health_rolled_at, made_at, stash, campaign_id, run_id, run_joined_at)
  SELECT world_id, character_id, user_id, health_dice, health_rolls, coalesce(health_rolled_at, invited_at), coalesce(character_made_at, invited_at), stash,
    CASE WHEN run_id IS NULL THEN NULL ELSE campaign_id END, run_id, run_joined_at
  FROM campaign_player WHERE character_id IS NOT NULL AND health_dice IS NOT NULL AND health_rolls IS NOT NULL;
--> statement-breakpoint
INSERT INTO character_loadout (world_id, character_id, campaign_id, artifact_id)
  SELECT world_id, character_id, campaign_id, character_id FROM campaign_player WHERE character_id IS NOT NULL AND health_dice IS NOT NULL AND health_rolls IS NOT NULL;
