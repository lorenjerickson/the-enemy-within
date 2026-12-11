ALTER TABLE "app_user" ADD COLUMN "name" text;--> statement-breakpoint
GRANT UPDATE (name) ON app_user TO wanderlust_app;
