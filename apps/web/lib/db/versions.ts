/**
 * Published versions of a world (P5b-7a; docs/work-areas.md, "Versions and pins"). The tables hold each level's working
 * state; publishing a world copies its rows into `<table>_v` under the version's number, ids unchanged, so a version is a
 * frozen set of rows and every reference between them stays good. A campaign pins one version of its world: the
 * Campaign area, and the campaign's runs, read the world's rows at that version and the campaign's own as they are now
 * (campaign versions: P5b-7c). The World area reads its working state. Writes always go to the working state.
 *
 * Versioned so far: items, creatures, effects, the scripts library, professions and their ranks (how they advance, their
 * modifiers and granted items), and the actions of items, creatures and ranks (effects while equipped are a column of
 * items and creatures), and maps (P5b-7b-1): locations, levels, walls and doors, tiles, lights, sounds, notes, controls,
 * secrets, triggers, effects, and the hazards placed on them (not those play made: they're a run's, lib/db/runState.ts).
 */
import { cache } from "react";
import { db } from "@/lib/db/connection";
import { runScope } from "@/lib/db/worldsRepository";

/**
 * Where a read looks: a world's working state (no version); a version of it plus a campaign's own rows as they are now
 * (the Campaign area); or, for a run, a version of its campaign (`campaignVersion`) with the world version that one was
 * built on (`version`) (P5b-7c).
 */
export type Pin = { worldId: number; campaignId?: number; version?: number; campaignVersion?: number };

type Versioned = "items" | "creatures" | "effects" | "library_scripts" | "actions" | "professions" | "ranks" | "rank_advancements" | "rank_modifiers" | "rank_items"
  | "locations" | "map_levels" | "map_structures" | "map_tiles" | "light_sources" | "ambient_sounds" | "ambient_clips" | "positional_sounds" | "map_notes"
  | "map_controls" | "map_secrets" | "map_triggers" | "map_vfx" | "hazards" | "discoveries" | "discovery_links" | "objectives" | "campaign_characters" | "map_placements" | "world_party_start";
const own = (table: string) => ({ world: (w: number) => `world_id = ${w} AND campaign_id IS NULL`, campaign: (c: number) => `campaign_id = ${c}`, table });
const OF_WORLD = (t: string, w: number) => `SELECT id FROM ${t} WHERE world_id = ${w} AND campaign_id IS NULL`;
const RANKS_OF_WORLD = (w: number) => `SELECT r.id FROM ranks r JOIN professions p ON p.id = r.profession_id WHERE p.world_id = ${w} AND p.campaign_id IS NULL`;
const RANKS_OF_CAMPAIGN = (c: number) => `SELECT r.id FROM ranks r JOIN professions p ON p.id = r.profession_id WHERE p.campaign_id = ${c}`;
const LEVELS_OF_WORLD = (w: number) => `SELECT id FROM map_levels WHERE location_id IN (${OF_WORLD("locations", w)})`;
const LEVELS_OF_CAMPAIGN = (c: number) => `SELECT id FROM map_levels WHERE location_id IN (SELECT id FROM locations WHERE campaign_id = ${c})`;
const onLevel = (extra = "") => ({ world: (w: number) => `level_id IN (${LEVELS_OF_WORLD(w)})${extra}`, campaign: (c: number) => `level_id IN (${LEVELS_OF_CAMPAIGN(c)})${extra}` });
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
  locations: own("locations"),
  map_levels: { world: (w) => `location_id IN (${OF_WORLD("locations", w)})`, campaign: (c) => `location_id IN (SELECT id FROM locations WHERE campaign_id = ${c})` },
  map_structures: onLevel(),
  map_tiles: onLevel(),
  light_sources: onLevel(),
  ambient_sounds: onLevel(),
  ambient_clips: {
    world: (w) => `sound_id IN (SELECT id FROM ambient_sounds WHERE level_id IN (${LEVELS_OF_WORLD(w)}))`,
    campaign: (c) => `sound_id IN (SELECT id FROM ambient_sounds WHERE level_id IN (${LEVELS_OF_CAMPAIGN(c)}))`,
  },
  positional_sounds: onLevel(),
  map_notes: onLevel(),
  map_controls: onLevel(),
  map_secrets: onLevel(),
  map_triggers: onLevel(),
  map_vfx: onLevel(),
  hazards: onLevel(" AND run_id IS NULL"), // placed on the map; play-made ones are a run's
  // A campaign's story (P5b-7c-2): a world has none.
  discoveries: { world: () => "0", campaign: (c) => `campaign_id = ${c}` },
  objectives: { world: () => "0", campaign: (c) => `campaign_id = ${c}` },
  discovery_links: { world: () => "0", campaign: (c) => `from_id IN (SELECT id FROM discoveries WHERE campaign_id = ${c})` },
  campaign_characters: { world: () => "0", campaign: (c) => `campaign_id = ${c}` }, // the GM's named characters (P5b-7d-2b-1)
  // Where creatures and the campaign's characters are placed (P5b-7d-3a): a world's on its maps; a campaign's on any map.
  world_party_start: { world: (w) => `world_id = ${w}`, campaign: () => "0" }, // where the party starts (P5b-7d-3b)
  map_placements: { world: (w) => `level_id IN (${LEVELS_OF_WORLD(w)}) AND campaign_id IS NULL`, campaign: (c) => `campaign_id = ${c}` },
  actions: {
    world: (w) => `item_id IN (${OF_WORLD("items", w)}) OR creature_id IN (${OF_WORLD("creatures", w)}) OR rank_id IN (${RANKS_OF_WORLD(w)})`,
    campaign: (c) => `item_id IN (SELECT id FROM items WHERE campaign_id = ${c}) OR creature_id IN (SELECT id FROM creatures WHERE campaign_id = ${c}) OR rank_id IN (${RANKS_OF_CAMPAIGN(c)})`,
  },
};
const TABLES = Object.keys(SPECS) as Versioned[];

db.exec("CREATE TABLE IF NOT EXISTS world_versions (world_id INTEGER NOT NULL REFERENCES worlds(id), version INTEGER NOT NULL, published_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (world_id, version))");
const ensureColumn = (t: string, c: string, def: string) => { if (!db.prepare<[], { name: string }>(`PRAGMA table_info(${t})`).all().some((x) => x.name === c)) db.exec(`ALTER TABLE ${t} ADD COLUMN ${c} ${def}`); };
ensureColumn("campaigns", "world_version", "INTEGER");
// A campaign's versions (P5b-7c): its own entries and maps, built on the world version it had when published.
db.exec("CREATE TABLE IF NOT EXISTS campaign_versions (campaign_id INTEGER NOT NULL REFERENCES campaigns(id), version INTEGER NOT NULL, world_version INTEGER NOT NULL, published_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (campaign_id, version))");
ensureColumn("runs", "campaign_version", "INTEGER");

const columnsOf = (t: string) => db.prepare<[], { name: string }>(`PRAGMA table_info(${t})`).all().map((c) => c.name);
/** The table's version table, with every column it has now (a column added later is added here too). */
function ensureVersionTable(t: Versioned): string[] {
  const cols = columnsOf(t);
  if (!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(`${t}_v`)) {
    db.exec(`CREATE TABLE ${t}_v AS SELECT *, 0 AS v_world, 0 AS v_version FROM ${t} WHERE 0`);
    db.exec(`CREATE INDEX ${t}_v_at ON ${t}_v (v_world, v_version${cols.includes("id") ? ", id" : ""})`);
  }
  if (!columnsOf(`${t}_v`).includes("v_campaign")) { // 0: a world's version; a campaign's id: that campaign's (P5b-7c)
    db.exec(`ALTER TABLE ${t}_v ADD COLUMN v_campaign INTEGER NOT NULL DEFAULT 0`);
    db.exec(`CREATE INDEX IF NOT EXISTS ${t}_v_campaign ON ${t}_v (v_campaign, v_version)`);
  }
  const have = new Set(columnsOf(`${t}_v`));
  for (const c of cols) if (!have.has(c)) db.exec(`ALTER TABLE ${t}_v ADD COLUMN ${c}`);
  return cols;
}
const columns = new Map<Versioned, string>();
const cols = (t: Versioned) => { let c = columns.get(t); if (!c) { c = ensureVersionTable(t).join(", "); columns.set(t, c); } return c; };

/** Makes sure a table's version table exists with all its columns (for SQL that reads it directly: lib/db/runCharacters.ts). */
export const ensureVersioned = (t: Versioned): void => { cols(t); };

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
        if (t !== "actions" && db.prepare(`SELECT 1 FROM ${t}_v WHERE v_campaign = 0 AND v_world = ? AND v_version = ? LIMIT 1`).get(w, v)) continue;
        if (t === "actions" && db.prepare(`SELECT 1 FROM actions_v WHERE v_campaign = 0 AND v_world = ? AND v_version = ? AND rank_id IS NOT NULL LIMIT 1`).get(w, v)) continue;
        db.exec(`INSERT INTO ${t}_v (${c}, v_world, v_version) SELECT ${c}, ${w}, ${v} FROM ${t} WHERE ${where}`);
      }
  })();
}

/**
 * Publishes a campaign's own entries and maps as they are now as its next version, built on the world version it has
 * (P5b-7c); returns its number. A campaign not built on a published world version can't publish.
 */
export function publishCampaign(campaignId: number): number {
  return db.transaction(() => {
    const c = db.prepare<[number], { w: number; v: number | null }>("SELECT world_id AS w, world_version AS v FROM campaigns WHERE id = ?").get(campaignId);
    if (!c) throw new Error(`No campaign ${campaignId}`);
    if (c.v === null) throw new Error("Publish a version of its world first");
    const n = (db.prepare<[number], { n: number | null }>("SELECT MAX(version) AS n FROM campaign_versions WHERE campaign_id = ?").get(campaignId)?.n ?? 0) + 1;
    for (const t of TABLES) {
      columns.delete(t);
      const k = cols(t);
      db.exec(`INSERT INTO ${t}_v (${k}, v_world, v_version, v_campaign) SELECT ${k}, ${c.w}, ${n}, ${campaignId} FROM ${t} WHERE ${SPECS[t].campaign(campaignId)}`);
    }
    db.prepare("INSERT INTO campaign_versions (campaign_id, version, world_version) VALUES (?, ?, ?)").run(campaignId, n, c.v);
    return n;
  })();
}

/** For a table versioned after a campaign's versions were published (its story, P5b-7c-2): its rows as they are now go into each. */
export function backfillCampaignVersions(tables: Versioned[]): void {
  db.transaction(() => {
    for (const { campaign_id: c, version: v, w } of db.prepare<[], { campaign_id: number; version: number; w: number }>(
      "SELECT cv.campaign_id, cv.version, c.world_id AS w FROM campaign_versions cv JOIN campaigns c ON c.id = cv.campaign_id").all())
      for (const t of tables) {
        columns.delete(t);
        const k = cols(t);
        if (db.prepare(`SELECT 1 FROM ${t}_v WHERE v_campaign = ? AND v_version = ? LIMIT 1`).get(c, v)) continue;
        db.exec(`INSERT INTO ${t}_v (${k}, v_world, v_version, v_campaign) SELECT ${k}, ${w}, ${v}, ${c} FROM ${t} WHERE ${SPECS[t].campaign(c)}`);
      }
  })();
}

/** The campaign's latest published version (undefined: not published yet). */
export const latestCampaignVersion = (campaignId: number): number | undefined =>
  db.prepare<[number], { n: number | null }>("SELECT MAX(version) AS n FROM campaign_versions WHERE campaign_id = ?").get(campaignId)?.n ?? undefined;

/** The version of its campaign a run plays (undefined: none yet, so it reads the campaign as the Campaign area does). */
export const runCampaignPin = cache((runId: number): number | undefined =>
  db.prepare<[number], { v: number | null }>("SELECT campaign_version AS v FROM runs WHERE id = ?").get(runId)?.v ?? undefined);

/** Moves a run's pin to a published version of its campaign (and so to the world version that one was built on). */
export function pinRun(runId: number, version: number): void {
  const r = db.prepare<[number], { c: number }>("SELECT campaign_id AS c FROM runs WHERE id = ?").get(runId);
  if (!r || !db.prepare("SELECT 1 FROM campaign_versions WHERE campaign_id = ? AND version = ?").get(r.c, version)) throw new Error(`No version ${version} of that campaign`);
  cols("campaign_characters");
  cols("map_placements");
  db.transaction(() => {
    // The campaign's characters (P5b-7d-2b-1): a copy of one the new version no longer has stays in the run (what
    // happened to them is the run's), keeping the campaign's values it had as its own; one new in this version is copied in.
    const was = runCampaignPin(runId);
    if (was !== undefined) {
      const dropped = db.prepare<{ run: number; c: number; was: number; version: number }, { id: number; own: string; def: string; creature: number }>(
        `SELECT rc.id, rc.own, d.own AS def, d.creature_id AS creature FROM run_characters rc JOIN campaign_characters_v d
           ON d.id = rc.campaign_character_id AND d.v_campaign = @c AND d.v_version = @was
         WHERE rc.run_id = @run AND rc.campaign_character_id NOT IN (SELECT id FROM campaign_characters_v WHERE v_campaign = @c AND v_version = @version)`)
        .all({ run: runId, c: r.c, was, version });
      for (const d of dropped) // the run's values win over the campaign's it keeps (a value taken away stays away)
        db.prepare("UPDATE run_characters SET own = ?, creature_id = ?, campaign_character_id = NULL WHERE id = ?").run(JSON.stringify({ ...JSON.parse(d.def), ...JSON.parse(d.own) }), d.creature, d.id);
    }
    db.prepare(`INSERT OR IGNORE INTO run_characters (run_id, creature_id, campaign_character_id) SELECT @run, creature_id, id
      FROM campaign_characters_v WHERE v_campaign = @c AND v_version = @version`).run({ run: runId, c: r.c, version });
    // Placements (P5b-7d-3a): a token for each the run doesn't have yet (a campaign character's: the run's copy of it);
    // tokens it has stay where play left them, even if their placement has gone.
    const w = db.prepare<[number], { w: number }>("SELECT world_id AS w FROM campaigns WHERE id = ?").get(r.c)!.w;
    const at: Pin = { worldId: w, campaignId: r.c, version: campaignVersionWorld(r.c, version), campaignVersion: version };
    db.prepare(`INSERT INTO run_tokens (run_id, placement_id, level_id, creature_id, character_id, col, row, allegiance)
      SELECT @run, p.id, p.level_id, p.creature_id, rc.id, p.col, p.row, p.allegiance FROM ${from("map_placements", at)} p
      LEFT JOIN run_characters rc ON rc.run_id = @run AND rc.campaign_character_id = p.campaign_character_id
      WHERE (p.creature_id IS NOT NULL OR rc.id IS NOT NULL) AND p.id NOT IN (SELECT placement_id FROM run_tokens WHERE run_id = @run AND placement_id IS NOT NULL)`)
      .run({ run: runId });
    db.prepare("UPDATE runs SET campaign_version = ? WHERE id = ?").run(version, runId);
  })();
}
const campaignVersionWorld = cache((campaignId: number, version: number): number | undefined =>
  db.prepare<[number, number], { w: number }>("SELECT world_version AS w FROM campaign_versions WHERE campaign_id = ? AND version = ?").get(campaignId, version)?.w);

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

/**
 * Where a map is read (P5b-7b-1): play's scope (a campaign's run), its campaign's pin; the Campaign area's map
 * (`pinCampaign`, no run state), that campaign's pin; the World area's map editor, the working state.
 */
export function mapPin(scope: { worldId: number; campaignId?: number; pinCampaign?: number }): Pin {
  if (scope.campaignId !== undefined) return pinOf(scope);
  if (scope.pinCampaign !== undefined) return pinOf({ worldId: scope.worldId, campaignId: scope.pinCampaign });
  return { worldId: scope.worldId };
}

/**
 * Where a scope reads: the World area its working state; the Campaign area its world's pinned version and its own
 * entries as they are now; a run (a scope with `runId`: play's) its campaign's pinned version (P5b-7c), or, while it has
 * none, the campaign as the Campaign area reads it.
 */
export function pinOf(scope: { worldId: number; campaignId?: number; worldOnly?: boolean; runId?: number }): Pin {
  if (scope.campaignId === undefined) return { worldId: scope.worldId };
  const cv = scope.runId === undefined ? undefined : runCampaignPin(scope.runId);
  if (cv !== undefined && !scope.worldOnly) return { worldId: scope.worldId, campaignId: scope.campaignId, version: campaignVersionWorld(scope.campaignId, cv), campaignVersion: cv };
  if (scope.worldOnly) return { worldId: scope.worldId, version: campaignPin(scope.campaignId) }; // the world as the campaign has it, without its own
  return { worldId: scope.worldId, campaignId: scope.campaignId, version: campaignPin(scope.campaignId) };
}
/** Play's reads: Run 1's pin (the run's id comes from its address in P5b-7d). */
export const runPin = (): Pin => pinOf(runScope(1));

/**
 * What to read `table` from at a pin, for `FROM ${from(t, pin)} AS t`: the table itself (a world's working state, or a
 * campaign that has no pin yet), or its world's rows at the pinned version with the campaign's own as they are now.
 */
export function from(t: Versioned, pin: Pin): string {
  if (pin.version === undefined) return t;
  const c = cols(t);
  const mine = pin.campaignId === undefined ? ""
    : pin.campaignVersion !== undefined ? ` UNION ALL SELECT ${c} FROM ${t}_v WHERE v_campaign = ${pin.campaignId} AND v_version = ${pin.campaignVersion}` // a run's: the campaign's version
    : ` UNION ALL SELECT ${c} FROM ${t} WHERE ${SPECS[t].campaign(pin.campaignId)}`;
  return `(SELECT ${c} FROM ${t}_v WHERE v_campaign = 0 AND v_world = ${pin.worldId} AND v_version = ${pin.version}${mine})`;
}

/**
 * For lookups by id (a token's creature, an item in a pack): the row at the pinned version where the version has it,
 * otherwise as it is now (one not published yet, a campaign's own, another world's).
 */
export function byId(t: Exclude<Versioned, "rank_advancements" | "rank_items" | "discovery_links">, pin: Pin): string {
  if (pin.version === undefined) return t;
  const c = cols(t), world = `v_campaign = 0 AND v_world = ${pin.worldId} AND v_version = ${pin.version}`;
  const at = pin.campaignVersion !== undefined && pin.campaignId !== undefined ? `((${world}) OR (v_campaign = ${pin.campaignId} AND v_version = ${pin.campaignVersion}))` : `(${world})`;
  return `(SELECT ${c} FROM ${t}_v WHERE ${at} UNION ALL SELECT ${c} FROM ${t} WHERE id NOT IN (SELECT id FROM ${t}_v WHERE ${at}))`;
}
/** Play's by-id source: Run 1's. */
export const inPlay = (t: Parameters<typeof byId>[0]): string => byId(t, runPin());

/** The working state, whatever the world: what edits read (no version). */
export const HEAD: Pin = { worldId: 0 };

/** A cache key for a pin (React's cache compares arguments by identity). */
export const pinKey = (p: Pin): string => `${p.worldId}:${p.campaignId ?? ""}:${p.version ?? ""}:${p.campaignVersion ?? ""}`;
export const pinFromKey = (k: string): Pin => {
  const [w, c, v, cv] = k.split(":");
  return { worldId: Number(w), ...(c ? { campaignId: Number(c) } : {}), ...(v ? { version: Number(v) } : {}), ...(cv ? { campaignVersion: Number(cv) } : {}) };
};
