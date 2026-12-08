import { db } from "@/lib/db/connection";
import "@/lib/db/runState"; // its run_id columns
import type { RunScope } from "@tew/services/scope";

// ---------- Calendar (a run's: P5b-7d-1) ----------

/** The run's game time in minutes since it began (0 until its clock first moves). */
export function getGameTime(run: RunScope): number {
  return db.prepare<[number], { now: number }>("SELECT now FROM calendar WHERE run_id = ?").get(run.runId)?.now ?? 0;
}

export function setGameTime(run: RunScope, minutes: number): void {
  db.prepare<[number, number]>("INSERT INTO calendar (run_id, now) VALUES (?, ?) ON CONFLICT (run_id) DO UPDATE SET now = excluded.now").run(run.runId, Math.max(0, minutes));
}

export interface Timer {
  name: string;
  started: number; // game time it started, in minutes
  duration: number | null; // minutes until it expires; null = never
}

export function listTimers(run: RunScope): Timer[] {
  return db.prepare<[number], Timer>("SELECT name, started, duration FROM timers WHERE run_id = ? ORDER BY name").all(run.runId);
}

/** Replaces the run's timers (scripts load them all, change them, and save them back). */
export function saveTimers(run: RunScope, timers: Timer[]): void {
  db.transaction(() => {
    db.prepare<[number]>("DELETE FROM timers WHERE run_id = ?").run(run.runId);
    const insert = db.prepare<[number, string, number, number | null]>("INSERT INTO timers (run_id, name, started, duration) VALUES (?, ?, ?, ?)");
    for (const t of timers) insert.run(run.runId, t.name, t.started, t.duration);
  })();
}
