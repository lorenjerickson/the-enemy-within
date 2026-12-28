import type { PlannedAction, RunToken } from "@wanderlust/engine/run";
import type { RunScope } from "@wanderlust/services";
import type { Repos } from "./deps.ts";
import { tokensOf } from "./f6b.tokens.ts";

/** How long a round is. */
export const ROUND_SECONDS = 6;
/** The encounter everyone is in: the round being planned (no `second`) or played, and what's planned for it. */
export type Encounter = { encounter: string; round: number; second: number | null; order: Map<string, number>; plans: Map<string, PlannedAction[]>; ready: Set<string> };

/** It as the run's log has it, so nothing is lost when the server stops. */
export async function encounterOf(repos: Repos, scope: RunScope): Promise<Encounter | null> {
  let on: Encounter | null = null;
  for (const { event: e } of await repos.runs.read({ ...scope, as: "gm" } as RunScope)) {
    if (e.type === "EncounterStarted") on = { encounter: e.encounter, round: 1, second: null, order: new Map(), plans: new Map(), ready: new Set() };
    if (!on) continue;
    if (e.type === "OrderSet") on.order.set(e.token, e.order);
    else if (e.type === "PlanSet") { on.plans.set(e.token, e.plan); on.ready.delete(e.token); }
    else if (e.type === "PlanReady") { if (e.ready) on.ready.add(e.token); else on.ready.delete(e.token); }
    else if (e.type === "RoundStarted") on.second = 0;
    else if (e.type === "RoundSecond") on.second = e.second;
    else if (e.type === "ActionStarted" && e.plan) on.plans.set(e.token, (on.plans.get(e.token) ?? []).filter((p) => p.plan !== e.plan));
    else if (e.type === "RoundEnded") { on.round = e.round + 1; on.second = null; on.plans.clear(); on.ready.clear(); }
    else if (e.type === "EncounterEnded" || e.type === "SessionEnded" || e.type === "RunEnded") on = null;
  }
  return on;
}
/** Who comes first when two want the same thing in the same second: the highest, and those with no place last. The same way every time. */
export const inOrder = (e: Encounter | null) => (a: string, b: string) => (e ? (e.order.get(b) ?? -Infinity) - (e.order.get(a) ?? -Infinity) || (a < b ? -1 : a > b ? 1 : 0) : 0);

/** Who's in it: every player's character, wherever they are, and everyone else where any of them is. */
export async function membersOf(repos: Repos, scope: RunScope): Promise<RunToken[]> {
  const all = await tokensOf(repos, scope), party = all.filter((t) => t.id.startsWith("party:")), levels = new Set((party.length ? party : all).map((t) => t.level));
  return all.filter((t) => party.includes(t) || levels.has(t.level));
}
export const ENCOUNTER_WORDS = {
  none: "There's no encounter.",
  already: "There's an encounter already.",
  notGm: "Only the GM does that.",
  walk: "In an encounter, moving is planned.",
  notAction: "In an encounter, only actions can be planned.",
  playing: "The round is being played: you plan the next one when it's over.",
  notReady: "Not everyone is ready.",
  rolls: "Someone still has a roll to make.",
  gone: "That isn't planned any more.",
};
