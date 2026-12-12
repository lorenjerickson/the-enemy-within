CREATE TABLE "media_upload" (
	"world_id" uuid NOT NULL,
	"artifact_id" uuid NOT NULL,
	"ready" boolean DEFAULT false NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_upload_world_id_artifact_id_pk" PRIMARY KEY("world_id","artifact_id")
);
--> statement-breakpoint
ALTER TABLE "media_upload" ADD CONSTRAINT "media_upload_created_by_app_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "media_upload" ADD CONSTRAINT "media_upload_world_id_artifact_id_artifact_world_id_id_fk" FOREIGN KEY ("world_id","artifact_id") REFERENCES "public"."artifact"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- A world's data: only the world in scope (D4, D23).
ALTER TABLE media_upload ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY world_scope ON media_upload USING (world_id = app_world_id()) WITH CHECK (world_id = app_world_id());
--> statement-breakpoint
-- The GM begins, completes and forgets uploads; players and spectators read which assets are ready.
GRANT SELECT, INSERT, DELETE ON media_upload TO wanderlust_app;
--> statement-breakpoint
GRANT UPDATE (ready) ON media_upload TO wanderlust_app;
--> statement-breakpoint
GRANT SELECT ON media_upload TO wanderlust_player;
