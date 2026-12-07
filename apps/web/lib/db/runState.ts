/**
 * A run's game state over the map's definitions (P5b-7b-2; docs/work-areas.md, "A run's changes are game state"). A
 * door's open and locked, a light's or effect's on and off (and an effect's intensity), a secret revealed, whom a trigger
 * has fired for and whether it's found, a discovery found, an objective's status and revealed (P5b-7c-2): the map's (or the campaign's) own value is how a run starts, the run's row here is what play has made
 * of it. Hazards keep a run's changes as rows of their own in `hazards` (run_id): a play-made area (a spell's, fire
 * spreading), or a run's copy of an authored hazard (overrides_id), `removed` when play took it away.
 *
 * Who's asking decides: a scope with a campaign (play, a run's) reads and writes its run's state; a world's scope (the
 * World area's map editor) reads and writes the definition, the state new runs start from.
 */
import { addColumn, db } from "@/lib/db/connection";
import type { CampaignScope } from "@tew/services/scope";

/** Today's only run (the run's id comes from its address in P5b-7d). */
export const PLAY_RUN = 1;

/** Whether a scope is play's (a campaign's run) rather than the World area's authoring. */
export const inPlayScope = (scope: { worldId: number; campaignId?: number }): boolean => (scope as { campaignId?: number }).campaignId !== undefined;

db.exec(`
  CREATE TABLE IF NOT EXISTS run_structures (run_id INTEGER NOT NULL, structure_id INTEGER NOT NULL, open INTEGER NOT NULL, locked INTEGER NOT NULL, PRIMARY KEY (run_id, structure_id));
  CREATE TABLE IF NOT EXISTS run_switches (run_id INTEGER NOT NULL, kind TEXT NOT NULL, thing_id INTEGER NOT NULL, enabled INTEGER NOT NULL, intensity REAL, PRIMARY KEY (run_id, kind, thing_id));
  CREATE TABLE IF NOT EXISTS run_secrets (run_id INTEGER NOT NULL, secret_id INTEGER NOT NULL, revealed INTEGER NOT NULL, PRIMARY KEY (run_id, secret_id));
  CREATE TABLE IF NOT EXISTS run_triggers (run_id INTEGER NOT NULL, trigger_id INTEGER NOT NULL, sprung TEXT NOT NULL, found INTEGER NOT NULL, PRIMARY KEY (run_id, trigger_id));
  CREATE TABLE IF NOT EXISTS run_discoveries (run_id INTEGER NOT NULL, discovery_id INTEGER NOT NULL, found INTEGER NOT NULL, PRIMARY KEY (run_id, discovery_id));
  CREATE TABLE IF NOT EXISTS run_objectives (run_id INTEGER NOT NULL, objective_id INTEGER NOT NULL, status TEXT NOT NULL, revealed INTEGER NOT NULL, details_revealed INTEGER NOT NULL, PRIMARY KEY (run_id, objective_id));
`);
addColumn("hazards", "run_id", "INTEGER"); // null: the map's (authored); set: that run's
addColumn("hazards", "overrides_id", "INTEGER"); // a run's copy of this authored hazard
addColumn("hazards", "removed", "INTEGER NOT NULL DEFAULT 0"); // a run's copy that play took away

/**
 * The map as defined (how runs start), through services typed for play: the World area's map editor (its working
 * state), or, with a campaign, the Campaign area's map (the world at that campaign's pin, read-only there).
 */
export const authoring = (worldId: number, pinCampaign?: number): CampaignScope =>
  (pinCampaign === undefined ? { worldId } : { worldId, pinCampaign }) as unknown as CampaignScope;
