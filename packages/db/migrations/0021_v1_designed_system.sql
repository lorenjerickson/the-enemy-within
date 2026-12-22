-- V1: the system designer role, and a designer's own systems (each a whole bundle), seen and changed only by their owner.
ALTER TYPE "public"."account_role" ADD VALUE 'designer';--> statement-breakpoint
CREATE TABLE "designed_system" (
	"id" text PRIMARY KEY NOT NULL,
	"owner_user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"bundle" json NOT NULL,
	"started_from" jsonb,
	"revision" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "designed_system" ADD CONSTRAINT "designed_system_owner_user_id_app_user_id_fk" FOREIGN KEY ("owner_user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE designed_system ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY owner_only ON designed_system USING (owner_user_id = app_user_id()) WITH CHECK (owner_user_id = app_user_id());
--> statement-breakpoint
GRANT SELECT, INSERT ON designed_system TO wanderlust_app;
--> statement-breakpoint
GRANT UPDATE (name, bundle, revision, updated_at) ON designed_system TO wanderlust_app;
