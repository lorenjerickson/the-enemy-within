import { addColumn, db, renameColumn } from "@/lib/db/connection";
import { getGameTime } from "@/lib/db/calendar"; // storage reads the clock from storage (lib/services builds on this module)
import { SINGLE } from "@tew/services/scope";
import { sqliteCharacters } from "@/lib/db/charactersRepository";
import { from, inPlay, runPin, type Pin } from "@/lib/db/versions";
import { PLAY_RUN, runOneUntilConverted } from "@/lib/db/runState";

/**
 * The story: discoveries (what the party can learn) and objectives (what it's asked to do).
 * The GM knows whether a discovery is a truth, a rumor or a belief; the party never does.
 */
export const DISCOVERY_KINDS = ["truth", "rumor", "belief"] as const;
export type DiscoveryKind = (typeof DISCOVERY_KINDS)[number];

export const RELATIONS = ["contradicts", "reinforces"] as const;
export type Relation = (typeof RELATIONS)[number];

export const OBJECTIVE_STATUSES = ["open", "succeeded", "failed"] as const;
export type ObjectiveStatus = (typeof OBJECTIVE_STATUSES)[number];

// Where a discovery is found (2026-11-30: was location_id, character_id, item_id).
renameColumn("discoveries", "location_id", "found_with_location_id");
renameColumn("discoveries", "character_id", "found_with_character_id");
renameColumn("discoveries", "item_id", "found_with_item_id");

db.exec(`
  CREATE TABLE IF NOT EXISTS discoveries (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    text TEXT NOT NULL DEFAULT '',
    kind TEXT NOT NULL DEFAULT 'truth',        -- DiscoveryKind, GM only
    found_with_location_id INTEGER REFERENCES locations(id),   -- where it's found: at a location, from a character, on an item (or none)
    found_with_character_id INTEGER REFERENCES characters(id),
    found_with_item_id INTEGER REFERENCES items(id),
    objective_id INTEGER REFERENCES objectives(id), -- the objective this discovery assigns
    found INTEGER NOT NULL DEFAULT 0,             -- 1 = the party has learned it
    reveal TEXT NOT NULL DEFAULT '',              -- how it's found, e.g. "searching the desk"
    reveal_skill TEXT,                            -- optional check to find it, e.g. "investigation"
    reveal_dc INTEGER                             -- that check's difficulty
  );
  -- Contradicts / reinforces, stored once per pair (from_id < to_id) and shown on both.
  CREATE TABLE IF NOT EXISTS discovery_links (
    from_id INTEGER NOT NULL REFERENCES discoveries(id),
    to_id INTEGER NOT NULL REFERENCES discoveries(id),
    relation TEXT NOT NULL,
    PRIMARY KEY (from_id, to_id)
  );
  CREATE TABLE IF NOT EXISTS objectives (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    success TEXT NOT NULL DEFAULT '',
    success_within_days REAL,                  -- deadline, e.g. "within 3 days" (checked once there's a game calendar)
    success_check TEXT NOT NULL DEFAULT '',    -- optional game-state expression that's true when it has succeeded
    failure TEXT NOT NULL DEFAULT '',
    failure_check TEXT NOT NULL DEFAULT '',    -- optional game-state expression that's true when it has failed
    reward TEXT NOT NULL DEFAULT '',
    reward_discovery_id INTEGER REFERENCES discoveries(id), -- found when the objective succeeds
    reward_script TEXT NOT NULL DEFAULT '',    -- game script run when it succeeds
    penalty TEXT NOT NULL DEFAULT '',
    penalty_after_days REAL,                   -- e.g. "two weeks later"
    penalty_script TEXT NOT NULL DEFAULT '',   -- game script run when it fails
    status TEXT NOT NULL DEFAULT 'open',
    revealed INTEGER NOT NULL DEFAULT 0,       -- the party knows about it
    details_revealed INTEGER NOT NULL DEFAULT 0 -- the party sees its conditions, reward and penalty
  );
  -- Who an objective is for; none = the whole party.
  CREATE TABLE IF NOT EXISTS objective_characters (
    objective_id INTEGER NOT NULL REFERENCES objectives(id),
    character_id INTEGER NOT NULL REFERENCES characters(id),
    PRIMARY KEY (objective_id, character_id)
  );
`);

// Each character's journal: discoveries revealed to them and objectives made known to them (title and text as
// written when they learned it), with the player's own notes.
db.exec(`
  CREATE TABLE IF NOT EXISTS journal_entries (
    id INTEGER PRIMARY KEY,
    character_id INTEGER NOT NULL REFERENCES characters(id),
    discovery_id INTEGER REFERENCES discoveries(id),
    objective_id INTEGER REFERENCES objectives(id),
    title TEXT NOT NULL,
    text TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created REAL NOT NULL                     -- game time it was written
  )
`);

addColumn("discoveries", "on_found", "TEXT NOT NULL DEFAULT ''"); // game script run once when the party finds it
// The story is a campaign's (P5b-7c-2): today's is Campaign 1's. A run's found, status and revealed are its own
// (run_discoveries, run_objectives in lib/db/runState.ts); the campaign's values are how a run starts.
addColumn("discoveries", "campaign_id", "INTEGER NOT NULL DEFAULT 1");
addColumn("objectives", "campaign_id", "INTEGER NOT NULL DEFAULT 1");

export interface Discovery {
  id: number;
  title: string;
  text: string;
  kind: DiscoveryKind;
  found_with_location_id: number | null;
  found_with_character_id: number | null;
  found_with_item_id: number | null;
  objective_id: number | null;
  found: 0 | 1;
  reveal: string; // how it's found
  reveal_skill: string | null; // optional skill check to find it…
  reveal_dc: number | null; // …and its difficulty
  on_found: string; // game script run when the party finds it, e.g. starting a timer
  owner_name: string | null; // the location's, character's or item's name
}

/** A campaign's discoveries where `at` reads (play: the run's pin), with found as Run 1 has it. */
const DISCOVERY_SELECT = (at: Pin) => `SELECT d.id, d.title, d.text, d.kind, d.found_with_location_id, d.found_with_character_id, d.found_with_item_id, d.objective_id,
  COALESCE(r.found, d.found) AS found, d.reveal, d.reveal_skill, d.reveal_dc, d.on_found, COALESCE(l.name, c.name, i.name) AS owner_name
  FROM ${from("discoveries", at)} d LEFT JOIN run_discoveries r ON r.discovery_id = d.id AND r.run_id = ${PLAY_RUN}
  LEFT JOIN ${inPlay("locations")} l ON l.id = d.found_with_location_id LEFT JOIN characters c ON c.id = d.found_with_character_id
  LEFT JOIN ${inPlay("items")} i ON i.id = d.found_with_item_id WHERE d.campaign_id = ${at.campaignId ?? 1}`;

export function listDiscoveries(at: Pin = runPin()): Discovery[] {
  return db.prepare<[], Discovery>(`${DISCOVERY_SELECT(at)} ORDER BY d.title`).all();
}

export function getDiscovery(id: number, at: Pin = runPin()): Discovery | undefined {
  return db.prepare<[number], Discovery>(`${DISCOVERY_SELECT(at)} AND d.id = ?`).get(id);
}

/** Run 1's state for a discovery (the GM, play, or a script finding it). */
export function setRunFound(id: number, found: boolean): void {
  db.prepare("INSERT INTO run_discoveries (run_id, discovery_id, found) VALUES (?, ?, ?) ON CONFLICT (run_id, discovery_id) DO UPDATE SET found = excluded.found")
    .run(PLAY_RUN, id, found ? 1 : 0);
}

/** Inserts when id is null, otherwise updates. Returns the id. */
export function saveDiscovery(id: number | null, d: Omit<Discovery, "id" | "owner_name">, campaignId = 1): number {
  if (id === null) {
    return Number(
      db.prepare<Omit<Discovery, "id" | "owner_name"> & { campaign_id: number }>(
        `INSERT INTO discoveries (title, text, kind, found_with_location_id, found_with_character_id, found_with_item_id, objective_id, found, reveal, reveal_skill, reveal_dc, on_found, campaign_id)
         VALUES (@title, @text, @kind, @found_with_location_id, @found_with_character_id, @found_with_item_id, @objective_id, @found, @reveal, @reveal_skill, @reveal_dc, @on_found, @campaign_id)`
      ).run({ ...d, campaign_id: campaignId }).lastInsertRowid
    );
  }
  db.prepare<Omit<Discovery, "owner_name">>(
    `UPDATE discoveries SET title = @title, text = @text, kind = @kind, found_with_location_id = @found_with_location_id, found_with_character_id = @found_with_character_id,
       found_with_item_id = @found_with_item_id, objective_id = @objective_id, found = @found, reveal = @reveal, reveal_skill = @reveal_skill,
       reveal_dc = @reveal_dc, on_found = @on_found WHERE id = @id`
  ).run({ ...d, id });
  return id;
}

/**
 * The party learns a discovery; an objective it assigns becomes known to the party too.
 * (Use services.story.reveal, which also makes the objective it grants known and hands back its "when found" script.)
 */
export function findDiscovery(id: number): void {
  setRunFound(id, true);
  const o = getDiscovery(id)?.objective_id;
  if (o) setObjectiveRevealed(o, true);
}

export function deleteDiscovery(id: number): void {
  db.transaction(() => {
    db.prepare<[number, number]>("DELETE FROM discovery_links WHERE from_id = ? OR to_id = ?").run(id, id);
    db.prepare<[number]>("UPDATE objectives SET reward_discovery_id = NULL WHERE reward_discovery_id = ?").run(id);
    db.prepare<[number]>("UPDATE journal_entries SET discovery_id = NULL WHERE discovery_id = ?").run(id); // journals keep what was written
    db.prepare<[number]>("DELETE FROM discoveries WHERE id = ?").run(id);
  })();
}

/** A discovery's links to others: the other discovery and how they relate. */
export function listLinks(id: number, at: Pin = runPin()): { other_id: number; relation: Relation }[] {
  return db
    .prepare<[number, number, number], { other_id: number; relation: Relation }>(
      `SELECT CASE WHEN from_id = ? THEN to_id ELSE from_id END AS other_id, relation FROM ${from("discovery_links", at)} AS k WHERE from_id = ? OR to_id = ?`
    )
    .all(id, id, id);
}

/** Replaces a discovery's links (relation per other discovery; missing = no link). */
export function setLinks(id: number, links: { other_id: number; relation: Relation }[]): void {
  db.transaction(() => {
    db.prepare<[number, number]>("DELETE FROM discovery_links WHERE from_id = ? OR to_id = ?").run(id, id);
    const insert = db.prepare<[number, number, string]>("INSERT INTO discovery_links (from_id, to_id, relation) VALUES (?, ?, ?)");
    for (const l of links) if (l.other_id !== id) insert.run(Math.min(id, l.other_id), Math.max(id, l.other_id), l.relation);
  })();
}

export interface Objective {
  id: number;
  title: string;
  description: string;
  success: string;
  success_within_days: number | null;
  success_check: string;
  failure: string;
  failure_check: string;
  reward: string;
  reward_discovery_id: number | null;
  reward_script: string;
  penalty: string;
  penalty_after_days: number | null;
  penalty_script: string;
  status: ObjectiveStatus;
  revealed: 0 | 1;
  details_revealed: 0 | 1;
}

/** A campaign's objectives where `at` reads (play: the run's pin), with status and revealed as Run 1 has them. */
const OBJECTIVE_SELECT = (at: Pin) => `SELECT o.id, o.title, o.description, o.success, o.success_within_days, o.success_check, o.failure, o.failure_check, o.reward,
  o.reward_discovery_id, o.reward_script, o.penalty, o.penalty_after_days, o.penalty_script, COALESCE(r.status, o.status) AS status,
  COALESCE(r.revealed, o.revealed) AS revealed, COALESCE(r.details_revealed, o.details_revealed) AS details_revealed
  FROM ${from("objectives", at)} o LEFT JOIN run_objectives r ON r.objective_id = o.id AND r.run_id = ${PLAY_RUN} WHERE o.campaign_id = ${at.campaignId ?? 1}`;

export function listObjectives(at: Pin = runPin()): Objective[] {
  return db.prepare<[], Objective>(`${OBJECTIVE_SELECT(at)} ORDER BY o.title`).all();
}

export function getObjective(id: number, at: Pin = runPin()): Objective | undefined {
  return db.prepare<[number], Objective>(`${OBJECTIVE_SELECT(at)} AND o.id = ?`).get(id);
}

/** Run 1's state for an objective, starting from the campaign's where the run has none yet. */
function setRunObjective(id: number, set: { status?: string; revealed?: number; details_revealed?: number }): void {
  db.prepare(`INSERT INTO run_objectives (run_id, objective_id, status, revealed, details_revealed)
      SELECT ?, id, COALESCE(?, status), COALESCE(?, revealed), COALESCE(?, details_revealed) FROM objectives WHERE id = ?
    ON CONFLICT (run_id, objective_id) DO UPDATE SET status = COALESCE(?, status), revealed = COALESCE(?, revealed), details_revealed = COALESCE(?, details_revealed)`)
    .run(PLAY_RUN, set.status ?? null, set.revealed ?? null, set.details_revealed ?? null, id, set.status ?? null, set.revealed ?? null, set.details_revealed ?? null);
}

/** Inserts when id is null, otherwise updates (status is changed with setObjectiveStatus). Returns the id. */
export function saveObjective(id: number | null, o: Omit<Objective, "id" | "status">, campaignId = 1): number {
  if (id === null) {
    return Number(
      db.prepare<Omit<Objective, "id" | "status"> & { campaign_id: number }>(
        `INSERT INTO objectives (title, description, success, success_within_days, success_check, failure, failure_check, reward,
           reward_discovery_id, reward_script, penalty, penalty_after_days, penalty_script, revealed, details_revealed, campaign_id)
         VALUES (@title, @description, @success, @success_within_days, @success_check, @failure, @failure_check, @reward, @reward_discovery_id, @reward_script,
           @penalty, @penalty_after_days, @penalty_script, @revealed, @details_revealed, @campaign_id)`
      ).run({ ...o, campaign_id: campaignId }).lastInsertRowid
    );
  }
  db.prepare<Omit<Objective, "status">>(
    `UPDATE objectives SET title = @title, description = @description, success = @success, success_within_days = @success_within_days,
       success_check = @success_check, failure = @failure, failure_check = @failure_check, reward = @reward, reward_discovery_id = @reward_discovery_id, reward_script = @reward_script,
       penalty = @penalty, penalty_after_days = @penalty_after_days, penalty_script = @penalty_script,
       revealed = @revealed, details_revealed = @details_revealed WHERE id = @id`
  ).run({ ...o, id });
  return id;
}

/** Run 1's (P5b-7c-2): settling or revealing an objective is play's, whoever does it (the GM, a script). */
export function setObjectiveStatus(id: number, status: ObjectiveStatus): void {
  setRunObjective(id, { status });
}

export function setObjectiveRevealed(id: number, revealed: boolean): void {
  setRunObjective(id, { revealed: revealed ? 1 : 0 });
}

/** The story page's revealed and details revealed: the GM running Run 1 (the campaign's own values are saved too). */
export function setRunObjectiveRevealed(id: number, revealed: boolean, detailsRevealed: boolean): void {
  setRunObjective(id, { revealed: revealed ? 1 : 0, details_revealed: detailsRevealed ? 1 : 0 });
}

export function deleteObjective(id: number): void {
  db.transaction(() => {
    db.prepare<[number]>("DELETE FROM objective_characters WHERE objective_id = ?").run(id);
    db.prepare<[number]>("UPDATE discoveries SET objective_id = NULL WHERE objective_id = ?").run(id);
    db.prepare<[number]>("UPDATE journal_entries SET objective_id = NULL WHERE objective_id = ?").run(id);
    db.prepare<[number]>("DELETE FROM objectives WHERE id = ?").run(id);
  })();
}

/** The characters an objective is for; empty = the whole party. */
export function listObjectiveCharacters(id: number): number[] {
  return db.prepare<[number], { character_id: number }>("SELECT character_id FROM objective_characters WHERE objective_id = ?").all(id).map((r) => r.character_id);
}

export function setObjectiveCharacters(id: number, characterIds: number[]): void {
  db.transaction(() => {
    db.prepare<[number]>("DELETE FROM objective_characters WHERE objective_id = ?").run(id);
    const insert = db.prepare<[number, number]>("INSERT INTO objective_characters (objective_id, character_id) VALUES (?, ?)");
    for (const c of characterIds) insert.run(id, c);
  })();
}

// ---------- Journals ----------

export interface JournalEntry {
  id: number;
  character_id: number;
  discovery_id: number | null;
  objective_id: number | null;
  title: string;
  text: string;
  notes: string;
  created: number; // game time
}

/** Writes a discovery or objective into a character's journal, once. */
export function addJournalEntry(characterId: number, source: { discovery_id: number } | { objective_id: number }, title: string, text: string): void {
  const [column, id] = "discovery_id" in source ? ["discovery_id", source.discovery_id] : ["objective_id", source.objective_id];
  const has = db.prepare<[number, number], { id: number }>(`SELECT id FROM journal_entries WHERE character_id = ? AND ${column} = ?`).get(characterId, id);
  if (has) return;
  db.prepare<[number, number, string, string, number]>(`INSERT INTO journal_entries (character_id, ${column}, title, text, created) VALUES (?, ?, ?, ?, ?)`)
    .run(characterId, id, title, text, getGameTime(runOneUntilConverted())); // TRANSITIONAL until journals get their run (P5b-7d-2)
}

/** A character's journal, newest first. */
export function listJournal(characterId: number): JournalEntry[] {
  return db.prepare<[number], JournalEntry>("SELECT * FROM journal_entries WHERE character_id = ? ORDER BY created DESC, id DESC").all(characterId);
}

export function getJournalEntry(id: number): JournalEntry | undefined {
  return db.prepare<[number], JournalEntry>("SELECT * FROM journal_entries WHERE id = ?").get(id);
}

export function saveJournalNotes(id: number, notes: string): void {
  db.prepare<[string, number]>("UPDATE journal_entries SET notes = ? WHERE id = ?").run(notes, id);
}

/** The characters a discovery has been revealed to. */
export function discoveryRecipients(discoveryId: number): number[] {
  return db.prepare<[number], { character_id: number }>("SELECT character_id FROM journal_entries WHERE discovery_id = ?").all(discoveryId).map((r) => r.character_id);
}

/** Who an objective is for: its assigned characters, or the whole party when none are. */
export function objectiveRecipients(objectiveId: number): number[] {
  const assigned = listObjectiveCharacters(objectiveId);
  return assigned.length ? assigned : sqliteCharacters.characters(SINGLE).filter((c) => c.inParty).map((c) => c.id);
}

/** Writes each revealed objective into the journals of everyone it's for who doesn't have it yet. */
export function syncObjectiveJournals(): void {
  for (const o of db.prepare<[], { id: number; title: string; description: string }>("SELECT id, title, description FROM objectives WHERE revealed = 1").all()) {
    for (const c of objectiveRecipients(o.id)) addJournalEntry(c, { objective_id: o.id }, o.title, o.description);
  }
}
