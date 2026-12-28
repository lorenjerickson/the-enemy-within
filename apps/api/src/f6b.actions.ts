import type { Declare } from "@wanderlust/contracts";
import type { RunEvent } from "@wanderlust/engine/run";
import { fromCopy, hasAll, type Declarable, type Thing } from "@wanderlust/engine/system/on-the-map";
import type { RunScope } from "@wanderlust/services";
import type { Repos } from "./deps.ts";

/** An action active in a run: how it was chosen, the seconds it's had, and how far its token went in them. */
export type Active = Extract<RunEvent, { type: "ActionStarted" }> & { second: number; feet: number; /** The rules have heard that it completes. */ completes?: true };

/** The run's active actions, in the order they were chosen, as its log has them. */
export async function activeOf(repos: Repos, scope: RunScope): Promise<Active[]> {
  const on = new Map<string, Active>();
  for (const { event: e } of await repos.runs.read({ ...scope, as: "gm" } as RunScope)) {
    if (e.type === "ActionStarted") on.set(e.action, { ...e, second: 0, feet: 0 });
    else if (e.type === "ActionSecond") { const a = on.get(e.action); if (a) { a.second = e.second; if (e.completes) a.completes = true; } }
    else if (e.type === "ActionEnded") on.delete(e.action);
    else if (e.type === "SessionEnded" || e.type === "RunEnded") on.clear();
    else if (e.type === "TokenMoved" && e.action) {
      const a = on.get(e.action);
      if (a?.token === e.token) a.feet += e.path.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - e.path[i]!.x, p.y - e.path[i]!.y), 0);
    }
  }
  return [...on.values()];
}
export const ended = (a: Active, how: "completed" | "interrupted" | "abandoned"): RunEvent => ({ type: "ActionEnded", action: a.action, token: a.token, name: a.name, words: a.words, how, seconds: a.second, feet: a.feet });

/** What was chosen, as the rules get it now: each token as the thing it is at this moment. Nothing when one is gone. */
export function carriedBy(what: Declarable, given: Declare["given"], things: Map<string, Thing>, others: Thing[], me: Thing | undefined, held: Record<string, unknown> = {}): Record<string, unknown> | null {
  const carried: Record<string, unknown> = {};
  for (const ask of what.asks) {
    const got = given[ask.name]!;
    if (typeof got !== "object") carried[ask.name] = got;
    else if ("token" in got) carried[ask.name] = things.get(got.token);
    else if ("spot" in got) carried[ask.name] = { $is: "position", ...got.spot };
    else if (ask.kind === "thing" && got.option.startsWith("[")) carried[ask.name] = theirs(got.option, me, fromCopy(held[ask.name], things) as Thing | undefined);
    else carried[ask.name] = ask.kind === "thing" ? others[Number(got.option)] : ask.kind === "yes-no" ? got.option === "true" : got.option;
    if (carried[ask.name] === undefined) return null;
  }
  return carried;
}
/** Something they have, by where it was when it was chosen: there still, or wherever they have it now, or as it was. */
function theirs(where: string, me: Thing | undefined, was: Thing | undefined): Thing | undefined {
  const all = me ? hasAll(me) : [], there = all.find(([at]) => JSON.stringify(at) === where)?.[1], same = (x: Thing | undefined) => !was || (x?.$is === was.$is && x?.name === was.name);
  return there && same(there) ? there : was && (all.find(([, x]) => same(x))?.[1] ?? was);
}
