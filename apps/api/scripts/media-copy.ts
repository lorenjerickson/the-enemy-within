/**
 * `pnpm media:copy --world <id>` (G6 task 7): copies the frozen app's media (data/images) into that world's library
 * in object storage, checks every reference in the old database (data/game.db, opened read-only) and writes the
 * report to data/media-copy-report.json. Run twice, it copies nothing new. Options: --from <folder> (default data),
 * --report <file>. Needs PostgreSQL and object storage (S3_* in .env.local), as the API does.
 */
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import pg from "pg";
import { makePool, ownerUrl, postgresRepositories } from "@wanderlust/db";
import type { UserId, WorldId } from "@wanderlust/domain";
import type { WorldScope } from "@wanderlust/services";
import { copyMedia, fileOf, type OldAsset, type OldFile, type OldReference } from "../src/media/copy.ts";
import { s3Objects, s3SettingsFromEnv } from "../src/media/s3.ts";

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
const root = resolve(import.meta.dirname, "../../..");
const from = resolve(root, arg("from") ?? "data");
const reportPath = resolve(root, arg("report") ?? "data/media-copy-report.json");

/** Columns holding paths like /images/x.png (in text, or inside JSON), in the current tables and their histories. */
const PATH_COLUMNS: [string, string[]][] = [
  ["items", ["image"]], ["creatures", ["image", "token_overhead", "token_side"]], ["locations", ["background"]],
  ["map_levels", ["background", "map_image"]], ["campaign_characters", ["own"]], ["player_characters", ["own"]],
];
/** Columns holding an old asset's number (tiles and sounds). */
const ASSET_COLUMNS: [string, string][] = [["map_tiles", "asset_id"], ["ambient_clips", "asset_id"], ["positional_sounds", "asset_id"]];

function oldReferences(db: DatabaseSync, assets: OldAsset[]): OldReference[] {
  const tables = new Set((db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((t) => t.name));
  // Only the columns a table has: the live database can be older than the local one (2026-12-12: its locations had no
  // background yet).
  const has = (table: string, column: string) =>
    (db.prepare(`SELECT 1 FROM pragma_table_info('${table}') WHERE name = ?`).all(column) as unknown[]).length > 0;
  const refs: OldReference[] = [];
  for (const [base, columns] of PATH_COLUMNS) {
    for (const table of [base, `${base}_v`].filter((t) => tables.has(t))) {
      for (const column of columns.filter((col) => has(table, col))) {
        for (const r of db.prepare(`SELECT rowid AS row, CAST("${column}" AS TEXT) AS v FROM "${table}" WHERE "${column}" LIKE '%/images/%'`).all() as { row: number; v: string }[]) {
          for (const m of r.v.matchAll(/\/images\/([^"'\s)\\]+)/g)) refs.push({ table, column, row: String(r.row), file: m[1]! });
        }
      }
    }
  }
  const byId = new Map(assets.map((a) => [a.id, fileOf(a.url)]));
  for (const [base, column] of ASSET_COLUMNS) {
    for (const table of [base, `${base}_v`].filter((t) => tables.has(t) && has(t, column))) {
      for (const r of db.prepare(`SELECT rowid AS row, "${column}" AS v FROM "${table}" WHERE "${column}" IS NOT NULL`).all() as { row: number; v: number }[]) {
        refs.push({ table, column, row: String(r.row), file: byId.get(r.v) ?? `(old asset ${r.v}, not in the assets table)` });
      }
    }
  }
  return refs;
}

async function main() {
  const worldId = arg("world") as WorldId | undefined;
  const owner = new pg.Client({ connectionString: ownerUrl() });
  await owner.connect();
  const worlds = (await owner.query("SELECT id, name, gm_user_id FROM world ORDER BY created_at")).rows as { id: string; name: string; gm_user_id: string }[];
  await owner.end();
  const world = worlds.find((w) => w.id === worldId);
  if (!world) {
    console.log("Name the world to copy into: pnpm media:copy --world <id>\n");
    for (const w of worlds) console.log(`  ${w.id}  ${w.name}`);
    process.exitCode = 1;
    return;
  }
  const settings = s3SettingsFromEnv();
  if (!settings) throw new Error("Object storage isn't set up: S3_* in .env.local (see .env.example).");
  const pool = makePool();
  const repos = postgresRepositories(pool);
  const scope = (await repos.scopes.prove(world.gm_user_id as UserId, { worldId: world.id as WorldId }, "gm")) as WorldScope;

  const db = new DatabaseSync(join(from, "game.db"), { readOnly: true });
  const assets = db.prepare("SELECT id, name, usage, url FROM assets").all() as OldAsset[];
  const references = oldReferences(db, assets);
  db.close();
  const folder = join(from, "images");
  const files: OldFile[] = await Promise.all((await readdir(folder)).filter((n) => !n.startsWith(".")).map(async (name) => ({
    name, bytes: (await stat(join(folder, name))).size, read: async () => new Uint8Array(await readFile(join(folder, name))),
  })));

  const report = await copyMedia(repos, await s3Objects(settings, []), scope, files, assets, references);
  await writeFile(reportPath, JSON.stringify(report, null, 2));
  await pool.end();
  const s = report.summary;
  console.log(`Copied into ${world.name}: ${s.copied} new, ${s.alreadyCopied} already there, ${s.refused} refused (of ${s.files} files).`);
  console.log(`References in the old database: ${s.references}, ${s.found} found, ${s.missing} missing.`);
  if (s.missingFiles.length) console.log(`Missing files (${s.missingFiles.length}):\n${s.missingFiles.map((f) => `  ${f}`).join("\n")}`);
  console.log(`Report: ${reportPath}`);
}
void main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; });
