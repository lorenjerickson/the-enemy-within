-- W1 (GP1): a world names the system it is played on. Every world made before W1 was played on Turn of the Century
-- (the only system the API has run), so they get it; there is no default afterwards: a new world names its system.
ALTER TABLE "world" ADD COLUMN "system_id" text NOT NULL DEFAULT 'turn-of-the-century';--> statement-breakpoint
ALTER TABLE "world" ALTER COLUMN "system_id" DROP DEFAULT;
