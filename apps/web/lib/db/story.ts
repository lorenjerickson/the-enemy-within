import { db } from "@/lib/db/connection";
import { PLAY_RUN } from "@/lib/db/runState";
import type { RunScope } from "@tew/services/scope";
import { HEAD, from, runPin, type Pin } from "@/lib/db/versions";

export type VarValue = number | string | boolean | null;

/** A run's game variables (P5b-7d-1). */
export function getVars(run: RunScope): Record<string, VarValue> {
  const rows = db.prepare<[number], { key: string; value: string }>("SELECT key, value FROM game_vars WHERE run_id = ?").all(run.runId);
  return Object.fromEntries(rows.map((r) => [r.key, JSON.parse(r.value)]));
}

export function saveVars(run: RunScope, vars: Record<string, VarValue>): void {
  db.prepare<[number]>("DELETE FROM game_vars WHERE run_id = ?").run(run.runId);
  const insert = db.prepare<[number, string, string]>("INSERT INTO game_vars (run_id, key, value) VALUES (?, ?, ?)");
  for (const [k, v] of Object.entries(vars)) if (v !== null) insert.run(run.runId, k, JSON.stringify(v));
}

// ---------- Script triggers (ON … DO, left waiting by scripts) ----------

export interface ScriptTrigger {
  id: number;
  prelude: string[]; // WITH lines naming what the trigger refers to
  condition: string;
  action: string;
  /** Watched WITH names and their values at the last check (H.previous). */
  watches: Record<string, VarValue>;
  level_id: number | null; // the map level it was made on (game.locations.current)
  created: number; // game time
  held_at_last_check: boolean; // it goes off as this turns true
  fired: number | null; // game time it last went off
  error: string | null;
}

type ScriptTriggerRow = Omit<ScriptTrigger, "prelude" | "watches" | "held_at_last_check"> & { prelude: string; watches: string; held_at_last_check: number };

const toScriptTrigger = (r: ScriptTriggerRow): ScriptTrigger => ({ ...r, prelude: JSON.parse(r.prelude), watches: JSON.parse(r.watches), held_at_last_check: !!r.held_at_last_check });

/** A run's trigger (P5b-7d-1); returns its id. */
export function addScriptTrigger(run: RunScope, t: Pick<ScriptTrigger, "prelude" | "condition" | "action" | "level_id" | "created"> & { watches: Record<string, unknown> }): number {
  return Number(db.prepare<[number, string, string, string, string, number | null, number]>(
    "INSERT INTO script_triggers (run_id, prelude, condition, action, watches, level_id, created) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(run.runId, JSON.stringify(t.prelude), t.condition, t.action, JSON.stringify(t.watches), t.level_id, t.created).lastInsertRowid);
}

/** A run's triggers still watching (not failed), oldest first. */
export function listActiveScriptTriggers(run: RunScope): ScriptTrigger[] {
  return db.prepare<[number], ScriptTriggerRow>("SELECT * FROM script_triggers WHERE run_id = ? AND error IS NULL ORDER BY id").all(run.runId).map(toScriptTrigger);
}

export function listScriptTriggers(run: RunScope): ScriptTrigger[] {
  return db.prepare<[number], ScriptTriggerRow>("SELECT * FROM script_triggers WHERE run_id = ? ORDER BY id").all(run.runId).map(toScriptTrigger);
}

/** Records a check: whether the condition held, the watched values seen, and the time if it went off. */
export function recordScriptTriggerCheck(run: RunScope, id: number, held: boolean, watches: Record<string, VarValue>, firedAt: number | null): void {
  db.prepare<[number, string, number | null, number, number]>("UPDATE script_triggers SET held_at_last_check = ?, watches = ?, fired = COALESCE(?, fired) WHERE id = ? AND run_id = ?")
    .run(held ? 1 : 0, JSON.stringify(watches), firedAt, id, run.runId);
}

export function failScriptTrigger(run: RunScope, id: number, error: string): void {
  db.prepare<[string, number, number]>("UPDATE script_triggers SET error = ? WHERE id = ? AND run_id = ?").run(error, id, run.runId);
}

/** Only the run's own (another run's id does nothing). */
export function deleteScriptTrigger(run: RunScope, id: number): void {
  db.prepare<[number, number]>("DELETE FROM script_triggers WHERE id = ? AND run_id = ?").run(id, run.runId);
}

export interface MapSecret {
  id: number;
  x: number;
  y: number;
  name: string;
  text: string;
  discovery_id: number | null;
  revealed: 0 | 1;
}

/**
 * A level's secrets: in play, at the run's pin with revealed as the run has them (lib/db/runState.ts); `play = false`, as
 * the map has them (how a run starts), at `at` (the World area's working state unless told: the Campaign area's pin).
 */
export function listSecrets(levelId: number, play = true, at: Pin = play ? runPin() : HEAD): MapSecret[] {
  return play
    ? db.prepare<[number, number], MapSecret>(`SELECT s.id, s.x, s.y, s.name, s.text, s.discovery_id, COALESCE(r.revealed, s.revealed) AS revealed FROM ${from("map_secrets", at)} s LEFT JOIN run_secrets r ON r.secret_id = s.id AND r.run_id = ? WHERE s.level_id = ? ORDER BY s.id`).all(PLAY_RUN, levelId)
    : db.prepare<[number], MapSecret>(`SELECT id, x, y, name, text, discovery_id, revealed FROM ${from("map_secrets", at)} AS s WHERE level_id = ? ORDER BY id`).all(levelId);
}

export function addSecret(levelId: number, s: Omit<MapSecret, "id" | "revealed">): void {
  db.prepare("INSERT INTO map_secrets (level_id, x, y, name, text, discovery_id) VALUES (?, ?, ?, ?, ?, ?)").run(levelId, s.x, s.y, s.name, s.text, s.discovery_id);
}

export function deleteSecret(id: number): void {
  db.prepare("DELETE FROM map_secrets WHERE id = ?").run(id);
}

export function setSecretRevealed(id: number, revealed: boolean, play = true): void {
  if (play) db.prepare("INSERT INTO run_secrets (run_id, secret_id, revealed) VALUES (?, ?, ?) ON CONFLICT (run_id, secret_id) DO UPDATE SET revealed = excluded.revealed").run(PLAY_RUN, id, revealed ? 1 : 0);
  else db.prepare("UPDATE map_secrets SET revealed = ? WHERE id = ?").run(revealed ? 1 : 0, id);
}
