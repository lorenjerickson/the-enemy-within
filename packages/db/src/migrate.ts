/**
 * Runs the migrations as the schema's owner (D23: migrations run as a role other than the application's).
 * `pnpm db:migrate` from the root; the PostgreSQL contract tests call migrateDatabase on a fresh database.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

export const MIGRATIONS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "migrations");

/** The local development database (docker-compose.yml); a deployment sets DATABASE_OWNER_URL. */
export const ownerUrl = () => process.env.DATABASE_OWNER_URL ?? "postgres://wanderlust_owner:owner@localhost:5433/wanderlust";

export async function migrateDatabase(url: string): Promise<void> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await migrate(drizzle(client), { migrationsFolder: MIGRATIONS });
  } finally {
    await client.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await migrateDatabase(ownerUrl());
  console.log("Migrated.");
}
