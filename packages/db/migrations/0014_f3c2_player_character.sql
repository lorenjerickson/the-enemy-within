ALTER TABLE "campaign_player" ADD COLUMN "character_id" uuid;--> statement-breakpoint
ALTER TABLE "campaign_player" ADD COLUMN "health_dice" text;--> statement-breakpoint
ALTER TABLE "campaign_player" ADD COLUMN "health_rolls" integer[];