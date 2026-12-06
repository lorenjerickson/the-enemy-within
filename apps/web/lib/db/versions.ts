/**
 * Published versions of a world (P5b-7a; docs/work-areas.md, "Versions and pins"). The tables hold each level's working
 * state; publishing a world copies its rows into `<table>_v` under the version's number, ids unchanged, so a version is a
 * frozen set of rows and every reference between them stays good. A campaign pins one version of its world: the
 * Campaign area, and the campaign's runs, read the world's rows at that version and the campaign's own as they are now
 * (campaign versions: P5b-7c). The World area reads its working state. Writes always go to the working state.
 *
 * Versioned so far: items, creatures, effects, the scripts library, professions and their ranks (how they advance, their
 * modifiers and granted items), and the actions of items, creatures and ranks (effects while equipped are a column of
 * items and creatures). Maps: P5b-7b.
 */
import { cache } from "react";
import { db } from "@/lib/db/connection";
import { runScope } from "@/lib/db/worldsRepository";

/** Where a read looks: a world's working state (no version), or a version of it plus a campaign's own rows. */
export type Pin = { worldId: number; campaignId?: number; version?: number };

type Versioned = "items" | "creatures" | "effects" | "library_scripts" | "actions" | "professions" | "ranks" | "rank_advancements" | "rank_modifiers" | "rank_items";
const own = (table: string) => ({ world: (w: number) => `world_id = ${w} AND campaign_id IS NULL`, campaign: (c: number) => `campaign_id = ${c}`, table });
const OF_WORLD = (t: string, w: number) => `SELECT id FROM ${t} WHERE world_id = ${w} AND campaign_id IS NULL`;
const RANKS_OF_WORLD = (w: number) => `SELECT r.id FROM ranks r JOIN professions p ON p.id = r.profession_id WHERE p.world_id = ${w} AND p.campaign_id IS NULL`;
const RANKS_OF_CAMPAIGN = (c: number) => `SELECT r.id FROM ranks r JOIN professions p ON p.id = r.profession_id WHERE p.campaign_id = ${c}`;
const byRank = (column: string) => ({ world: (w: number) => `${column} IN (${RANKS_OF_WORLD(w)})`, campaign: (c: number) => `${column} IN (${RANKS_OF_CAMPAIGN(c)})` });
const SPECS: Record<Versioned, { world: (w: number) => string; campaign: (c: number) => string }> = {
  items: own("items"),
  creatures: own("creatures"),
  effects: own("effects"),
  library_scripts: own("library_scripts"),
  professions: own("professions"),
  ranks: { world: (w) => `profession_id IN (${OF_WORLD("professions", w)})`, campaign: (c) => `profession_id IN (SELECT id FROM professions WHERE campaign_id = ${c})` },
  rank_advancements: byRank("from_id"),
  rank_modifiers: byRank("rank_id"),
  rank_items: byRank("rank_id"),
  actions: {
    world: (w) => `item_id IN (${OF_WORLD("items", w)}) OR creature_id IN (${OF_WORLD("creatures", w)}) OR rank_id IN (${RANKS_OF_WORLD(w)})`,
    campaign: (c) => `item_id IN (SELECT id FROM items WHERE campaign_id = ${c}) OR creature_id IN (SELECT id FROM creatures WHERE campaign_id = ${c}) OR rank_id IN (${RANKS_OF_CAMPAIGN(c)})`,
  },
};
const TABLES = Object.keys(SPECS) as Versioned[];

db.exec("CREATE TABLE IF NOT EXISTS world_versions (world_id INTEGER NOT NULL REFERENCES worlds(id), version INTEGER NOT NULL, published_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (world_id, version))");
const ensurePinColumn = () => { if (!db.prepare<[], { name: string }>("PRAGMA table_info(campaigns)").all().some((c) => c.name === "world_version")) db.exec("ALTER TABLE campaigns ADD COLUMN world_version INTEGER"); };
ensurePinColumn();

const columnsOf = (t: string) => db.prepare<[], { name: string }>(`PRAGMA table_info(${t})`).all().map((c) => c.name);
/** The table's version table, with every column it has now (a column added later is added here too). */
function ensureVersionTable(t: Versioned): string[] {
  const cols = columnsOf(t);
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(`${t}_v`)) {
    db.exec(`CREATE TABLE ${t}_v AS SELECT *, 0 AS v_world, 0 AS v_version FROM ${t} WHERE 0`);
    db.exec(`CREATE INDEX ${t}_v_at ON ${t}_v (v_world, v_version${cols.includes("id") ? ", id" : ""})`);
  }
  const have = new Set(columnsOf(`${t}_v`));
  for (const c of cols) if (!have.has(c)) db.exec(`ALTER TABLE ${t}_v ADD COLUMN ${c}`);
  return cols;
}
const columns = new Map<Versioned, string>();
const cols = (t: Versioned) => { let c = columns.get(t); if (!c) { c = ensureVersionTable(t).join(", "); columns.set(t, c); } return c; };

/** Publishes the world's working state as its next version; returns its number. */
export function publishWorld(worldId: number): number {
  return db.transaction(() => {
    const n = (db.prepare<[number], { n: number | null }>("SELECT MAX(version) AS n FROM world_versions WHERE world_id = ?").get(worldId)?.n ?? 0) + 1;
    for (const t of TABLES) {
      columns.delete(t); // a column added since: copied too
      const c = cols(t);
      db.exec(`INSERT INTO ${t}_v (${c}, v_world, v_version) SELECT ${c}, ${worldId}, ${n} FROM ${t} WHERE ${SPECS[t].world(worldId)}`);
    }
    db.prepare("INSERT INTO world_versions (world_id, version) VALUES (?, ?)").run(worldId, n);
    return n;
  })();
}

/**
 * For a table versioned after a world's versions were published (professions and ranks, P5b-7a-2): its rows as they are
 * now go into each existing version, so what a campaign is built on doesn't lose them. Ranks' actions only, for actions.
 */
export function backfillVersions(tables: Versioned[]): void {
  db.transaction(() => {
    for (const { world_id: w, version: v } of db.prepare<[], { world_id: number; version: number }>("SELECT world_id, version FROM world_versions").all())
      for (const t of tables) {
        columns.delete(t);
        const c = cols(t), where = t === "actions" ? `rank_id IN (${RANKS_OF_WORLD(w)})` : SPECS[t].world(w);
        if (t !== "actions" && db.prepare(`SELECT 1 FROM ${t}_v WHERE v_world = ? AND v_version = ? LIMIT 1`).get(w, v)) continue;
        if (t === "actions" && db.prepare(`SELECT 1 FROM actions_v WHERE v_world = ? AND v_version = ? AND rank_id IS NOT NULL LIMIT 1`).get(w, v)) continue;
        db.exec(`INSERT INTO ${t}_v (${c}, v_world, v_version) SELECT ${c}, ${w}, ${v} FROM ${t} WHERE ${where}`);
      }
  })();
}

/** The world's latest published version (undefined: not published yet). */
export const latestWorldVersion = (worldId: number): number | undefined =>
  db.prepare<[number], { n: number | null }>("SELECT MAX(version) AS n FROM world_versions WHERE world_id = ?").get(worldId)?.n ?? undefined;

/** The version of its world a campaign is built on (undefined: none yet, so it reads the world's working state). */
export const campaignPin = cache((campaignId: number): number | undefined =>
  db.prepare<[number], { v: number | null }>("SELECT world_version AS v FROM campaigns WHERE id = ?").get(campaignId)?.v ?? undefined);

/** Moves a campaign's pin to a published version of its world (all of it: P5b-8 adds what a run's state keeps). */
export function pinCampaign(campaignId: number, version: number): void {
  const c = db.prepare<[number], { w: number }>("SELECT world_id AS w FROM campaigns WHERE id = ?").get(campaignId);
  if (!c || !db.prepare("SELECT 1 FROM world_versions WHERE world_id = ? AND version = ?").get(c.w, version)) throw new Error(`No version ${version} of that world`);
  db.prepare("UPDATE campaigns SET world_version = ? WHERE id = ?").run(version, campaignId);
}

/** Where a scope reads: the World area its working state; a campaign (and its runs) its world's pinned version. */
export function pinOf(scope: { worldId: number; campaignId?: number; worldOnly?: boolean }): Pin {
  if (scope.campaignId === undefined) return { worldId: scope.worldId };
  if (scope.worldOnly) return { worldId: scope.worldId, version: campaignPin(scope.campaignId) }; // the world as the campaign has it, without its own
  return { worldId: scope.worldId, campaignId: scope.campaignId, version: campaignPin(scope.campaignId) };
}
/** Play's reads: Run 1's (its campaign's pin) until runs have their own (P5b-7c). */
export const runPin = (): Pin => pinOf(runScope(1));

/**
 * What to read `table` from at a pin, for `FROM ${from(t, pin)} AS t`: the table itself (a world's working state, or a
 * campaign that has no pin yet), or its world's rows at the pinned version with the campaign's own as they are now.
 */
export function from(t: Versioned, pin: Pin): string {
  if (pin.version === undefined) return t;
  const c = cols(t);
  const mine = pin.campaignId === undefined ? "" : ` UNION ALL SELECT ${c} FROM ${t} WHERE ${SPECS[t].campaign(pin.campaignId)}`;
  return `(SELECT ${c} FROM ${t}_v WHERE v_world = ${pin.worldId} AND v_version = ${pin.version}${mine})`;
}

/**
 * For lookups by id (a token's creature, an item in a pack): the row at the pinned version where the version has it,
 * otherwise as it is now (one not published yet, a campaign's own, another world's).
 */
export function byId(t: "items" | "creatures" | "effects" | "library_scripts" | "actions" | "professions" | "ranks" | "rank_modifiers", pin: Pin): string {
  if (pin.version === undefined) return t;
  const c = cols(t), at = `v_world = ${pin.worldId} AND v_version = ${pin.version}`;
  return `(SELECT ${c} FROM ${t}_v WHERE ${at} UNION ALL SELECT ${c} FROM ${t} WHERE id NOT IN (SELECT id FROM ${t}_v WHERE ${at}))`;
}
/** Play's by-id source: Run 1's. */
export const inPlay = (t: Parameters<typeof byId>[0]): string => byId(t, runPin());

/** The working state, whatever the world: what edits read (no version). */
export const HEAD: Pin = { worldId: 0 };

/** A cache key for a pin (React's cache compares arguments by identity). */
export const pinKey = (p: Pin): string => `${p.worldId}:${p.campaignId ?? ""}:${p.version ?? ""}`;
export const pinFromKey = (k: string): Pin => { const [w, c, v] = k.split(":"); return { worldId: Number(w), ...(c ? { campaignId: Number(c) } : {}), ...(v ? { version: Number(v) } : {}) }; };
