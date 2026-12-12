CREATE TABLE "user_opened" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"world_id" uuid,
	"campaign_id" uuid,
	"run_id" uuid,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "version" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "user_opened" ADD CONSTRAINT "user_opened_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- A user's own row only (F1): what they opened last. Not world data, so not world-scoped.
ALTER TABLE user_opened ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY own_row ON user_opened USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE ON user_opened TO wanderlust_app;
