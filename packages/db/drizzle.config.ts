import { defineConfig } from "drizzle-kit";

// Generates migrations from src/schema.ts (`pnpm --filter @wanderlust/db generate`). Hand-written SQL migrations
// (triggers, row-level security, grants, views) are made with `generate --custom` and live beside the generated ones.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema.ts",
  out: "./migrations",
  dbCredentials: { url: process.env.DATABASE_OWNER_URL ?? "postgres://wanderlust_owner:owner@localhost:5433/wanderlust" },
});
