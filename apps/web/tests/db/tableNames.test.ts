import { test } from "node:test";
import assert from "node:assert/strict";
import { db } from "@/lib/db/connection";
import "@/lib/db/migrations"; // brings in every table
import "@/lib/services";
import "@/lib/improvise"; // its tables
import "@/app/(play)/play/planClock"; // its table

/**
 * Which level owns a table's rows is in its name (docs/work-areas.md, "Naming tables"): run_* (a run's game state, with
 * its run_id), campaign_*, world_*, player_*; or a shared catalogue, system or version (*_v) table. Exceptions are tables
 * not yet converted, each with the milestone that converts it: the list is empty by P5b-7d-6.
 */
const SYSTEM = ["users", "logins", "user_roles", "worlds", "campaigns", "runs", "world_versions", "campaign_versions", "migrations_done"];
/** A world's entries and a campaign's additions in one table (an explicit `tier` column: backlog). */
const SHARED = ["items", "creatures", "effects", "actions", "professions", "ranks", "rank_advancements", "rank_modifiers", "rank_items",
  "library_scripts", "locations", "map_levels", "map_structures", "map_tiles", "light_sources", "ambient_sounds", "ambient_clips",
  "positional_sounds", "map_notes", "map_controls", "map_secrets", "map_triggers", "map_vfx", "level_ambient", "level_hidden_layers", "assets"];
/** Not yet named for their level: table → the milestone that converts it. */
const NOT_YET: Record<string, string> = {
  calendar: "7d-6", timers: "7d-6", game_vars: "7d-6", game_sessions: "7d-6", session_events: "7d-6", session_members: "7d-6",
  session_presence: "7d-6", script_triggers: "7d-6",
  map_tokens: "7d-3", sightings: "7d-3", strain: "7d-3", token_follows: "7d-3", token_hidden: "7d-3", token_statuses: "7d-3", token_walks: "7d-3",
  pings: "7d-3", gm_view: "7d-3", link_prompts: "7d-3", party_start: "7d-3", level_exposure: "7d-3", map_fx: "7d-3", map_traps: "7d-3",
  encounters: "7d-4", round_plans: "7d-4", roll_requests: "7d-4", effect_instances: "7d-4", assists: "7d-4", aura_passes: "7d-4",
  improvisations: "7d-4", plan_clock: "7d-4", seeded_effects: "7d-4",
  hazards: "7d-5", discoveries: "backlog: secrets and discoveries", discovery_links: "backlog: secrets and discoveries", objectives: "backlog: secrets and discoveries",
};
const PREFIXES = ["run_", "campaign_", "world_", "player_"];

const tables = db.prepare<[], { name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '%\\_v' ESCAPE '\\'").all().map((t) => t.name);
const columns = (t: string) => db.prepare<[], { name: string }>(`PRAGMA table_info(${t})`).all().map((c) => c.name);
const prefixed = (t: string) => PREFIXES.some((p) => t.startsWith(p)) && !SYSTEM.includes(t);

test("every table is named for the level that owns its rows, or listed (with the milestone that converts it)", () => {
  const unplaced = tables.filter((t) => !prefixed(t) && !SYSTEM.includes(t) && !SHARED.includes(t) && !(t in NOT_YET));
  assert.deepEqual(unplaced, [], "name it for its level (docs/work-areas.md, \"Naming tables\")");
  assert.deepEqual(Object.keys(NOT_YET).filter((t) => !tables.includes(t) || prefixed(t)), [], "converted or gone: take it off NOT_YET");
});

test("run_* tables, and only they (or ones not yet converted), carry a run id", () => {
  assert.deepEqual(tables.filter((t) => t.startsWith("run_") && !columns(t).includes("run_id")), []);
  assert.deepEqual(tables.filter((t) => !t.startsWith("run_") && !(t in NOT_YET) && columns(t).includes("run_id")), []);
});

test("campaign_* definitions name their campaign; world_* their world; player_* their player", () => {
  assert.deepEqual(tables.filter((t) => t.startsWith("player_") && !columns(t).includes("user_id") && !columns(t).includes("player_character_id")), []);
  assert.deepEqual(tables.filter((t) => t.startsWith("campaign_") && !SYSTEM.includes(t) && !columns(t).includes("campaign_id")), []);
  assert.deepEqual(tables.filter((t) => t.startsWith("world_") && !SYSTEM.includes(t) && !columns(t).includes("world_id")), []);
});
