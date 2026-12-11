/**
 * A run's event store and its projection (G4; G0c EV1–EV9, EV19–EV27; G0d D19–D22), behind its own interface so a
 * maintained library could take its place without touching the handlers or the projections (G0c question 1). Both
 * stores implement it: in memory for the services' tests, and on PostgreSQL in packages/db.
 */
import { createHash, randomInt } from "node:crypto";
import type { RunId, RunStatus, UserId } from "@wanderlust/domain";
import { decide, DEFAULT_START, EMPTY, foldAll, type Decision, type RunCommand, type RunEvent, type RunState } from "@wanderlust/engine/run";
import type { CampaignScope, RunScope } from "./scope.ts";

/** An event as the stream holds it: the envelope (EV11) and the event. */
export type Recorded = {
  position: number;
  recordedAt: Date;
  gameTime: number;
  /** The session it happened in, or 0 outside one. */
  session: number;
  /** Who gave the command: kept for rights and the GM's log (EV11). */
  givenBy: UserId | null;
  idempotencyKey: string;
  gmOnly: boolean;
  event: RunEvent;
};
export type Snapshot = { position: number; rulesVersion: number; state: RunState; digest: string; createdAt: Date };
export type RunListing = { id: RunId; name: string; state: RunState; position: number };
/** What an append did: the run's position after it, the events it recorded, and the state they left. A key already
 * handled answers its first result again, `repeated` (EV9). */
export type Appended = { position: number; events: Recorded[]; repeated: boolean; state: RunState };
export type AppendRequest = { idempotencyKey: string; expectedPosition?: number; decide: (state: RunState) => Decision };

export interface RunsRepository {
  /** The campaign's GM makes a run (its row, layer and stream), recording RunCreated. */
  create(scope: CampaignScope, name: string, startsAt?: number): Promise<{ scope: RunScope; appended: Appended }>;
  /** The campaign's runs with their state, for the GM. */
  list(scope: CampaignScope): Promise<RunListing[]>;
  /**
   * The run's GM appends what `decide` says, in one transaction: under the run's lock (EV8), checking the key (EV9) and
   * the expected position (EV3), with the projection updated (EV20) and a snapshot after a session's end (EV24). A
   * refusal records nothing and throws `refused`; a closed run refuses "run-ended".
   */
  append(scope: RunScope, request: AppendRequest): Promise<Appended>;
  /** The run's state and position as projected, for the GM or an admitted spectator. */
  current(scope: RunScope): Promise<{ state: RunState; position: number }>;
  /** The stream's events after `after` and up to `upTo`, in order, that the scope's viewer may see (GM-only ones for the GM only). */
  read(scope: RunScope, after?: number, upTo?: number): Promise<Recorded[]>;
  /** The latest snapshot at or before `upTo` (the last one if not given), for the GM. */
  snapshot(scope: RunScope, upTo?: number): Promise<Snapshot | null>;
}

/** The domain's coarse run status (the `run` row) for the run's state. */
export const runStatusOf = (s: RunState): RunStatus => (s.status === "not-started" ? "set-up" : s.status === "ended" ? "ended" : "playing");

/** A digest of a state, the same wherever it's computed: keys in order, then SHA-256 (EV25). */
export const digest = (state: RunState) => createHash("sha256").update(JSON.stringify(state, Object.keys(state).sort())).digest("hex");

/** The run's random source: the server's, never the client's (EV16). */
export const serverDie = (sides: number) => randomInt(1, sides + 1);

/** Handles a command for the run's GM (EV7): the rules decide against the latest state, under the run's lock. */
export const command = (runs: RunsRepository, scope: RunScope, key: string, c: RunCommand, expectedPosition?: number, die = serverDie) =>
  runs.append(scope, { idempotencyKey: key, expectedPosition, decide: (s) => decide(s, c, die) });

export const createRun = (runs: RunsRepository, scope: CampaignScope, name: string, startsAt = DEFAULT_START) => runs.create(scope, name, startsAt);

/**
 * The rebuild check (EV24, EV26): throws the projection away in thought, folds every event from nothing and from the
 * latest snapshot, and compares both with what's stored. The GM's; the admins' on-demand tools come with G7.
 */
export async function rebuildCheck(runs: RunsRepository, scope: RunScope) {
  const [{ state: stored, position }, events, snap] = await Promise.all([runs.current(scope), runs.read(scope), runs.snapshot(scope)]);
  const fromNothing = foldAll(events.map((r) => r.event), EMPTY);
  const fromSnapshot = snap ? foldAll(events.filter((r) => r.position > snap.position).map((r) => r.event), snap.state) : null;
  const same = digest(fromNothing) === digest(stored) && (!fromSnapshot || digest(fromSnapshot) === digest(stored))
    && (!snap || digest(snap.state) === snap.digest);
  return { position, stored, fromNothing, fromSnapshot, snapshotAt: snap?.position ?? null, same };
}
