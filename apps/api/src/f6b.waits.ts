import type { Declare, RollDone, Sight } from "@wanderlust/contracts";
import type { RunEvent } from "@wanderlust/engine/run";
import type { RunScope } from "@wanderlust/services";
import type { Repos } from "./deps.ts";

type Asked = Extract<RunEvent, { type: "RuleRollAsked" }>;
type Answered = Extract<RunEvent, { type: "RuleRollAnswered" }>;
type Waits = Extract<RunEvent, { type: "RuleWaits" }>;
/** Something the rules haven't finished with: rolls they requested aren't all in. `state` is the run's log as they read it. */
export type Wait = Waits & { state: number; rolls: (Asked & { answer?: Answered["came"] })[] };
export type Why = Waits["why"];

/** What waits for rolls, in the order it began, as the run's log has it. Nothing is lost when the server stops. */
export async function waitsOf(repos: Repos, scope: RunScope): Promise<Wait[]> {
  const on = new Map<string, Wait>();
  for (const { event: e, position } of await repos.runs.read({ ...scope, as: "gm" } as RunScope)) {
    if (e.type === "RuleWaits") on.set(e.wait, { ...e, state: position - e.behind, rolls: on.get(e.wait)?.rolls ?? [] });
    else if (e.type === "RuleRollAsked") on.get(e.wait)?.rolls.push(e);
    else if (e.type === "RuleRollAnswered") { for (const w of on.values()) for (const r of w.rolls) if (r.request === e.request) r.answer = e.came; }
    else if (e.type === "RuleWaitOver") on.delete(e.wait);
    // An action that's ended has nothing left to finish.
    else if (e.type === "ActionEnded") { for (const w of on.values()) if (w.why.of === "action" && w.why.action === e.action) on.delete(w.wait); }
    else if (e.type === "SessionEnded" || e.type === "RunEnded") on.clear();
  }
  return [...on.values()];
}
/** The run as its log was up to a position. */
export function asOf(repos: Repos, position: number): Repos {
  const read: Repos["runs"]["read"] = async (...args) => (await repos.runs.read(...args)).filter((r) => r.position <= position);
  return { ...repos, runs: new Proxy(repos.runs, { get: (of, key) => {
    const v = key === "read" ? read : Reflect.get(of, key);
    return typeof v === "function" ? v.bind(of) : v;
  } }) };
}
export type Given = Declare["given"];
export type RollView = Sight["rolls"][number];
export const doneView = (r: Asked, came: Answered["came"]): RollDone => ({ name: r.name, label: r.label, formula: came.formula, terms: came.terms, total: came.total });
