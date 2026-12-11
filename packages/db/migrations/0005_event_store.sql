CREATE TABLE "event" (
	"world_id" uuid NOT NULL,
	"stream_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"type" text NOT NULL,
	"type_version" integer DEFAULT 1 NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	"game_time" bigint NOT NULL,
	"session" integer DEFAULT 0 NOT NULL,
	"actor_id" uuid,
	"given_by_user_id" uuid,
	"idempotency_key" text NOT NULL,
	"decision_index" integer DEFAULT 0 NOT NULL,
	"correlation_id" uuid NOT NULL,
	"cause_position" integer,
	"layer_id" uuid,
	"payload" jsonb NOT NULL,
	"gm_payload" jsonb,
	"gm_only" boolean DEFAULT false NOT NULL,
	"look" jsonb,
	CONSTRAINT "event_world_id_stream_id_position_pk" PRIMARY KEY("world_id","stream_id","position")
);
--> statement-breakpoint
CREATE TABLE "event_touch" (
	"world_id" uuid NOT NULL,
	"stream_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"artifact_id" uuid NOT NULL,
	CONSTRAINT "event_touch_world_id_stream_id_position_artifact_id_pk" PRIMARY KEY("world_id","stream_id","position","artifact_id")
);
--> statement-breakpoint
CREATE TABLE "event_witness" (
	"world_id" uuid NOT NULL,
	"stream_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"character_id" uuid NOT NULL,
	"how" text NOT NULL,
	CONSTRAINT "event_witness_world_id_stream_id_position_character_id_pk" PRIMARY KEY("world_id","stream_id","position","character_id")
);
--> statement-breakpoint
CREATE TABLE "run_state" (
	"world_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"rules_version" integer NOT NULL,
	"state" jsonb NOT NULL,
	CONSTRAINT "run_state_world_id_run_id_pk" PRIMARY KEY("world_id","run_id")
);
--> statement-breakpoint
CREATE TABLE "snapshot" (
	"world_id" uuid NOT NULL,
	"stream_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"rules_version" integer NOT NULL,
	"pins" jsonb,
	"state" jsonb NOT NULL,
	"digest" text NOT NULL,
	"digest_version" integer DEFAULT 1 NOT NULL,
	"bytes" integer NOT NULL,
	"took_ms" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "snapshot_world_id_stream_id_position_pk" PRIMARY KEY("world_id","stream_id","position")
);
--> statement-breakpoint
CREATE TABLE "stream" (
	"world_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"kind" text NOT NULL,
	"run_id" uuid,
	"character_id" uuid,
	"last_position" integer DEFAULT 0 NOT NULL,
	"closed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stream_world_id_id_pk" PRIMARY KEY("world_id","id")
);
--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_given_by_user_id_app_user_id_fk" FOREIGN KEY ("given_by_user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event" ADD CONSTRAINT "event_world_id_stream_id_stream_world_id_id_fk" FOREIGN KEY ("world_id","stream_id") REFERENCES "public"."stream"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_touch" ADD CONSTRAINT "event_touch_world_id_stream_id_position_event_world_id_stream_id_position_fk" FOREIGN KEY ("world_id","stream_id","position") REFERENCES "public"."event"("world_id","stream_id","position") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "event_witness" ADD CONSTRAINT "event_witness_world_id_stream_id_position_event_world_id_stream_id_position_fk" FOREIGN KEY ("world_id","stream_id","position") REFERENCES "public"."event"("world_id","stream_id","position") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "run_state" ADD CONSTRAINT "run_state_world_id_run_id_run_world_id_id_fk" FOREIGN KEY ("world_id","run_id") REFERENCES "public"."run"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snapshot" ADD CONSTRAINT "snapshot_world_id_stream_id_position_event_world_id_stream_id_position_fk" FOREIGN KEY ("world_id","stream_id","position") REFERENCES "public"."event"("world_id","stream_id","position") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stream" ADD CONSTRAINT "stream_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stream" ADD CONSTRAINT "stream_world_id_run_id_run_world_id_id_fk" FOREIGN KEY ("world_id","run_id") REFERENCES "public"."run"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "event_idempotency_key" ON "event" USING btree ("world_id","stream_id","idempotency_key") WHERE decision_index = 0;--> statement-breakpoint
CREATE INDEX "event_touch_artifact" ON "event_touch" USING btree ("world_id","artifact_id","stream_id","position");--> statement-breakpoint
CREATE INDEX "event_witness_character" ON "event_witness" USING btree ("world_id","character_id","stream_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "stream_run_key" ON "stream" USING btree ("world_id","run_id");--> statement-breakpoint
-- Hand-written (D5): the store's rules Drizzle can't say. A stream is a run's or a character's, never both (EV1, EV2).
ALTER TABLE stream ADD CONSTRAINT stream_kind CHECK (
  (kind = 'run' AND run_id IS NOT NULL AND character_id IS NULL) OR (kind = 'character' AND character_id IS NOT NULL AND run_id IS NULL));
--> statement-breakpoint
-- Every new table holds a world's data: only the world in scope (D4, D23).
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['stream','event','event_touch','event_witness','snapshot','run_state'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY world_scope ON %I USING (world_id = app_world_id()) WITH CHECK (world_id = app_world_id())', t);
  END LOOP;
END $$;
--> statement-breakpoint
-- A player's or spectator's reads of the record (D24, EV12): no GM-only event, never a GM-only part, never who gave it.
CREATE VIEW player_event WITH (security_barrier = true) AS
  SELECT world_id, stream_id, position, type, type_version, recorded_at, game_time, session, actor_id,
    idempotency_key, decision_index, correlation_id, cause_position, layer_id, payload, look
  FROM event WHERE world_id = app_world_id() AND NOT gm_only;
--> statement-breakpoint
-- The record is append-only (D19, D23): the application may insert and read, never change or delete an event, a touch,
-- a witness or a snapshot. Only a stream's last position and whether it's closed move; the projection is rewritten.
GRANT SELECT, INSERT ON stream, event, event_touch, event_witness, snapshot, run_state TO wanderlust_app;
--> statement-breakpoint
GRANT UPDATE (last_position, closed) ON stream TO wanderlust_app;
--> statement-breakpoint
GRANT UPDATE (position, rules_version, state) ON run_state TO wanderlust_app;
--> statement-breakpoint
GRANT SELECT ON player_event TO wanderlust_app;
--> statement-breakpoint
GRANT SELECT ON stream, run_state, player_event TO wanderlust_player;
