CREATE TYPE "public"."account_role" AS ENUM('player', 'gm', 'admin', 'spectator');--> statement-breakpoint
CREATE TYPE "public"."artifact_kind" AS ENUM('item', 'creature', 'effect', 'action', 'profession', 'rank', 'script', 'media', 'character', 'faction', 'location', 'level', 'structure', 'tile', 'light', 'map_effect', 'sound', 'note', 'control', 'placement', 'trigger', 'hazard', 'terrain', 'party_start', 'discovery_placement', 'story', 'discovery', 'assertion', 'objective');--> statement-breakpoint
CREATE TYPE "public"."author_role" AS ENUM('gm', 'player');--> statement-breakpoint
CREATE TYPE "public"."layer_kind" AS ENUM('world', 'campaign', 'run');--> statement-breakpoint
CREATE TYPE "public"."run_status" AS ENUM('set-up', 'playing', 'ended');--> statement-breakpoint
CREATE TABLE "app_user" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"auth0_subject" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_at" timestamp with time zone,
	CONSTRAINT "app_user_auth0_subject_unique" UNIQUE("auth0_subject")
);
--> statement-breakpoint
CREATE TABLE "artifact" (
	"world_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"kind" "artifact_kind" NOT NULL,
	"origin_layer_id" uuid NOT NULL,
	"author_user_id" uuid NOT NULL,
	"author_role" "author_role" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "artifact_world_id_id_pk" PRIMARY KEY("world_id","id")
);
--> statement-breakpoint
CREATE TABLE "artifact_name" (
	"world_id" uuid NOT NULL,
	"artifact_id" uuid NOT NULL,
	"kind" "artifact_kind" NOT NULL,
	"scope_id" uuid NOT NULL,
	"name_key" text NOT NULL,
	CONSTRAINT "artifact_name_world_id_artifact_id_pk" PRIMARY KEY("world_id","artifact_id")
);
--> statement-breakpoint
CREATE TABLE "campaign" (
	"world_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"name" text NOT NULL,
	"pinned_world_version_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "campaign_world_id_id_pk" PRIMARY KEY("world_id","id")
);
--> statement-breakpoint
CREATE TABLE "invitation" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"roles" "account_role"[] NOT NULL,
	"invited_by" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"sent_at" timestamp with time zone,
	"accepted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "layer" (
	"world_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"kind" "layer_kind" NOT NULL,
	"scope_id" uuid NOT NULL,
	"parent_layer_id" uuid,
	CONSTRAINT "layer_world_id_id_pk" PRIMARY KEY("world_id","id"),
	CONSTRAINT "layer_scope_key" UNIQUE("world_id","kind","scope_id")
);
--> statement-breakpoint
CREATE TABLE "link" (
	"world_id" uuid NOT NULL,
	"layer_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"from_artifact_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"to_artifact_id" uuid NOT NULL,
	"attrs" jsonb,
	"gm_only" boolean DEFAULT false NOT NULL,
	"tombstone" boolean DEFAULT false NOT NULL,
	"number" integer NOT NULL,
	"created_by_event" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "link_world_id_layer_id_id_pk" PRIMARY KEY("world_id","layer_id","id"),
	CONSTRAINT "link_id_key" UNIQUE("world_id","id")
);
--> statement-breakpoint
CREATE TABLE "manifest_entry" (
	"world_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"artifact_id" uuid NOT NULL,
	"revision_layer_id" uuid NOT NULL,
	"revision_number" integer NOT NULL,
	CONSTRAINT "manifest_entry_world_id_version_id_artifact_id_pk" PRIMARY KEY("world_id","version_id","artifact_id")
);
--> statement-breakpoint
CREATE TABLE "manifest_link" (
	"world_id" uuid NOT NULL,
	"version_id" uuid NOT NULL,
	"link_id" uuid NOT NULL,
	CONSTRAINT "manifest_link_world_id_version_id_link_id_pk" PRIMARY KEY("world_id","version_id","link_id")
);
--> statement-breakpoint
CREATE TABLE "revision" (
	"world_id" uuid NOT NULL,
	"artifact_id" uuid NOT NULL,
	"layer_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"fields" jsonb NOT NULL,
	"gm_fields" jsonb,
	"shape_version" integer NOT NULL,
	"tombstone" boolean DEFAULT false NOT NULL,
	"name" text GENERATED ALWAYS AS (fields->>'name') STORED,
	"author_user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "revision_world_id_artifact_id_layer_id_number_pk" PRIMARY KEY("world_id","artifact_id","layer_id","number")
);
--> statement-breakpoint
CREATE TABLE "run" (
	"world_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"campaign_id" uuid NOT NULL,
	"name" text NOT NULL,
	"status" "run_status" DEFAULT 'set-up' NOT NULL,
	"ended_how" text,
	"pinned_campaign_version_id" uuid,
	"game_time" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "run_world_id_id_pk" PRIMARY KEY("world_id","id")
);
--> statement-breakpoint
CREATE TABLE "run_spectator" (
	"world_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	CONSTRAINT "run_spectator_world_id_run_id_user_id_pk" PRIMARY KEY("world_id","run_id","user_id")
);
--> statement-breakpoint
CREATE TABLE "user_role" (
	"user_id" uuid NOT NULL,
	"role" "account_role" NOT NULL,
	CONSTRAINT "user_role_user_id_role_pk" PRIMARY KEY("user_id","role")
);
--> statement-breakpoint
CREATE TABLE "version" (
	"world_id" uuid NOT NULL,
	"id" uuid NOT NULL,
	"layer_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"base_version_id" uuid,
	"published_by" uuid NOT NULL,
	"published_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "version_world_id_id_pk" PRIMARY KEY("world_id","id"),
	CONSTRAINT "version_number_key" UNIQUE("world_id","layer_id","number")
);
--> statement-breakpoint
CREATE TABLE "world" (
	"id" uuid PRIMARY KEY NOT NULL,
	"gm_user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"naming_theme" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "artifact" ADD CONSTRAINT "artifact_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "artifact" ADD CONSTRAINT "artifact_author_user_id_app_user_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "artifact" ADD CONSTRAINT "artifact_world_id_origin_layer_id_layer_world_id_id_fk" FOREIGN KEY ("world_id","origin_layer_id") REFERENCES "public"."layer"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "artifact_name" ADD CONSTRAINT "artifact_name_world_id_artifact_id_artifact_world_id_id_fk" FOREIGN KEY ("world_id","artifact_id") REFERENCES "public"."artifact"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign" ADD CONSTRAINT "campaign_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign" ADD CONSTRAINT "campaign_world_id_pinned_world_version_id_version_world_id_id_fk" FOREIGN KEY ("world_id","pinned_world_version_id") REFERENCES "public"."version"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_invited_by_app_user_id_fk" FOREIGN KEY ("invited_by") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "layer" ADD CONSTRAINT "layer_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "layer" ADD CONSTRAINT "layer_world_id_parent_layer_id_layer_world_id_id_fk" FOREIGN KEY ("world_id","parent_layer_id") REFERENCES "public"."layer"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "link" ADD CONSTRAINT "link_world_id_layer_id_layer_world_id_id_fk" FOREIGN KEY ("world_id","layer_id") REFERENCES "public"."layer"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "link" ADD CONSTRAINT "link_world_id_from_artifact_id_artifact_world_id_id_fk" FOREIGN KEY ("world_id","from_artifact_id") REFERENCES "public"."artifact"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "link" ADD CONSTRAINT "link_world_id_to_artifact_id_artifact_world_id_id_fk" FOREIGN KEY ("world_id","to_artifact_id") REFERENCES "public"."artifact"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifest_entry" ADD CONSTRAINT "manifest_entry_world_id_version_id_version_world_id_id_fk" FOREIGN KEY ("world_id","version_id") REFERENCES "public"."version"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifest_entry" ADD CONSTRAINT "manifest_entry_world_id_artifact_id_revision_layer_id_revision_number_revision_world_id_artifact_id_layer_id_number_fk" FOREIGN KEY ("world_id","artifact_id","revision_layer_id","revision_number") REFERENCES "public"."revision"("world_id","artifact_id","layer_id","number") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifest_link" ADD CONSTRAINT "manifest_link_world_id_version_id_version_world_id_id_fk" FOREIGN KEY ("world_id","version_id") REFERENCES "public"."version"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manifest_link" ADD CONSTRAINT "manifest_link_world_id_link_id_link_world_id_id_fk" FOREIGN KEY ("world_id","link_id") REFERENCES "public"."link"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revision" ADD CONSTRAINT "revision_author_user_id_app_user_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revision" ADD CONSTRAINT "revision_world_id_artifact_id_artifact_world_id_id_fk" FOREIGN KEY ("world_id","artifact_id") REFERENCES "public"."artifact"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "revision" ADD CONSTRAINT "revision_world_id_layer_id_layer_world_id_id_fk" FOREIGN KEY ("world_id","layer_id") REFERENCES "public"."layer"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "run" ADD CONSTRAINT "run_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "run" ADD CONSTRAINT "run_world_id_campaign_id_campaign_world_id_id_fk" FOREIGN KEY ("world_id","campaign_id") REFERENCES "public"."campaign"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "run" ADD CONSTRAINT "run_world_id_pinned_campaign_version_id_version_world_id_id_fk" FOREIGN KEY ("world_id","pinned_campaign_version_id") REFERENCES "public"."version"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "run_spectator" ADD CONSTRAINT "run_spectator_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "run_spectator" ADD CONSTRAINT "run_spectator_world_id_run_id_run_world_id_id_fk" FOREIGN KEY ("world_id","run_id") REFERENCES "public"."run"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_role" ADD CONSTRAINT "user_role_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "version" ADD CONSTRAINT "version_world_id_world_id_fk" FOREIGN KEY ("world_id") REFERENCES "public"."world"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "version" ADD CONSTRAINT "version_published_by_app_user_id_fk" FOREIGN KEY ("published_by") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "version" ADD CONSTRAINT "version_world_id_layer_id_layer_world_id_id_fk" FOREIGN KEY ("world_id","layer_id") REFERENCES "public"."layer"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "version" ADD CONSTRAINT "version_world_id_base_version_id_version_world_id_id_fk" FOREIGN KEY ("world_id","base_version_id") REFERENCES "public"."version"("world_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "world" ADD CONSTRAINT "world_gm_user_id_app_user_id_fk" FOREIGN KEY ("gm_user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "app_user_email_key" ON "app_user" USING btree (lower("email"));--> statement-breakpoint
CREATE UNIQUE INDEX "artifact_name_key" ON "artifact_name" USING btree ("world_id","kind","scope_id","name_key");--> statement-breakpoint
CREATE INDEX "link_from_idx" ON "link" USING btree ("world_id","from_artifact_id","kind");--> statement-breakpoint
CREATE INDEX "link_to_idx" ON "link" USING btree ("world_id","to_artifact_id","kind");