ALTER TABLE "campaign_player" ADD COLUMN "character_mode" text;--> statement-breakpoint
-- F6a1b: the run column now means the run they are invited to; F6a1 joins were moved onto the Tavern character (0018).
UPDATE campaign_player SET run_id = NULL, run_joined_at = NULL;
