ALTER TABLE "world" ADD COLUMN "starter_effects_at" timestamp with time zone;--> statement-breakpoint
-- F2a: the app sets it once, when it copies the starter library into the world (its GM's request).
GRANT UPDATE (starter_effects_at) ON world TO wanderlust_app;
