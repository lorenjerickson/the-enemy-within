/**
 * A fresh database for one test run (G1 task 12: "a fresh database per test run"): made by the schema's owner from the
 * Docker PostgreSQL, migrated, and dropped afterwards. Needs `pnpm db:up`.
 */
import pg from "pg";
import { migrateDatabase, ownerUrl } from "../src/migrate.ts";
import { appUrl, makePool } from "../src/tx.ts";

const withDb = (url: string, db: string) => {
  const u = new URL(url);
  u.pathname = `/${db}`;
  return u.toString();
};

export async function freshDatabase() {
  const name = `wanderlust_test_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const admin = new pg.Client({ connectionString: ownerUrl() });
  await admin.connect();
  await admin.query(`CREATE DATABASE ${name}`);
  await admin.end();
  const owner = withDb(ownerUrl(), name);
  await migrateDatabase(owner);
  const pool = makePool(withDb(appUrl(), name));
  const ownerPool = new pg.Pool({ connectionString: owner, max: 2 });
  return {
    pool,
    /** The schema owner's connection: bypasses row-level security, for checking what's really stored. */
    ownerPool,
    async drop() {
      await pool.end();
      await ownerPool.end();
      const c = new pg.Client({ connectionString: ownerUrl() });
      await c.connect();
      await c.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await c.end();
    },
  };
}
