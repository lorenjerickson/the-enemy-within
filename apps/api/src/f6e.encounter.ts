import type { PlannedAction, RunEvent, RunToken } from "@wanderlust/engine/run";
import type { RunScope } from "@wanderlust/services";
import type { Repos } from "./deps.ts";
import { tokensOf } from "./f6b.tokens.ts";

/** How long a round is. */
export const ROUND_SECONDS = 6;
/** The encounter everyone is in: the round being planned (no `second`) or played, and what's planned for it. */
export type Encounter = { encounter: string; round: number; second: number | null; order: Map<string, number>; plans: Map<string, PlannedAction[]>; ready: Set<string>;
  /** What the GM has to decide before the round goes on; who they've said goes first in it, before whom; and what the rules threw in the second that waited. */
  tie: Tie | null; firsts: { first: string; before: string[] }[]; dice: Dice };
export type Tie = Extract<RunEvent, { type: "TieAsked" }>;
export type Dice = Tie["dice"];

/** It as the run's log has it, so nothing is lost when the server stops. */
export async function encounterOf(repos: Repos, scope: RunScope): Promise<Encounter | null> {
  let on: Encounter | null = null;
  for (const { event: e } of await repos.runs.read({ ...scope, as: "gm" } as RunScope)) {
    if (e.type === "EncounterStarted") on = { encounter: e.encounter, round: 1, second: null, order: new Map(), plans: new Map(), ready: new Set(), tie: null, firsts: [], dice: {} };
    if (!on) continue;
    if (e.type === "OrderSet") on.order.set(e.token, e.order);
    else if (e.type === "PlanSet") { on.plans.set(e.token, e.plan); on.ready.delete(e.token); }
    else if (e.type === "PlanReady") { if (e.ready) on.ready.add(e.token); else on.ready.delete(e.token); }
    else if (e.type === "RoundStarted") on.second = 0;
    else if (e.type === "RoundSecond") { on.second = e.second; on.dice = {}; }
    else if (e.type === "TieAsked") { on.tie = e; on.dice = e.dice; }
    else if (e.type === "TieSettled") { on.tie = null; on.firsts.push({ first: e.first, before: e.before.map((b) => b.token) }); }
    else if (e.type === "ActionStarted" && e.plan) on.plans.set(e.token, (on.plans.get(e.token) ?? []).filter((p) => p.plan !== e.plan));
    else if (e.type === "RoundEnded") { on.round = e.round + 1; on.second = null; on.plans.clear(); on.ready.clear(); on.tie = null; on.firsts = []; on.dice = {}; }
    else if (e.type === "EncounterEnded" || e.type === "SessionEnded" || e.type === "RunEnded") on = null;
  }
  return on;
}
const placeOf = (e: Encounter, token: string) => e.order.get(token) ?? -Infinity;
/** Who comes first when two want the same thing in the same second: the highest, then as the GM said, and those with no place last. The same way every time. */
export const inOrder = (e: Encounter | null) => {
  /** How many go before it, one after another, because the GM said so. */
  const behind = (t: string, seen: string[] = []): number => Math.max(0, ...e!.firsts.filter((f) => f.before.includes(t) && placeOf(e!, f.first) === placeOf(e!, t) && !seen.includes(f.first)).map((f) => 1 + behind(f.first, [...seen, t])));
  return (a: string, b: string) => {
    if (!e || a === b) return 0;
    const x = placeOf(e, a), y = placeOf(e, b);
    return x !== y ? (x > y ? -1 : 1) : behind(a) - behind(b) || (a < b ? -1 : 1);
  };
};
/** Whether nothing says which of two goes first: they come at the same place, or have none, and the GM hasn't said. */
export const tied = (e: Encounter, a: string, b: string) => a !== b && placeOf(e, a) === placeOf(e, b) && !e.firsts.some((f) => (f.first === a && f.before.includes(b)) || (f.first === b && f.before.includes(a)));
/** Thrown instead of a second in which some of them want the same thing and nothing says who goes first. None of it has happened. */
export class Undecided extends Error { constructor(readonly who: string[], readonly over: string, readonly dice: Dice) { super("The GM decides who goes first."); } }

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
  settled: "That's been decided.",
  spot: "the same spot",
};
