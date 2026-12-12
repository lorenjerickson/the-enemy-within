CREATE TABLE "usage" (
	"world_id" uuid NOT NULL,
	"day" date NOT NULL,
	"kind" text NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"bytes" bigint DEFAULT 0 NOT NULL,
	"cost" numeric,
	CONSTRAINT "usage_world_id_day_kind_pk" PRIMARY KEY("world_id","day","kind")
);
--> statement-breakpoint
ALTER TABLE "usage" ADD CONSTRAINT "usage_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
-- A world's data: only the world in scope (D4, D23). The services add to it; nothing changes a day's row otherwise.
ALTER TABLE usage ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY world_scope ON usage USING (world_id = app_world_id()) WITH CHECK (world_id = app_world_id());
--> statement-breakpoint
GRANT SELECT, INSERT ON usage TO wanderlust_app;
--> statement-breakpoint
GRANT UPDATE (count, bytes, cost) ON usage TO wanderlust_app;
--> statement-breakpoint
GRANT SELECT, INSERT ON usage TO wanderlust_player;
--> statement-breakpoint
GRANT UPDATE (count, bytes, cost) ON usage TO wanderlust_player;
