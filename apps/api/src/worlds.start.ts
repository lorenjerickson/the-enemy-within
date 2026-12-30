import { Controller, HttpCode, Inject, Post, Req } from "@nestjs/common";
import type { WorldStarted } from "@wanderlust/contracts";
import { fillWorld, type Held } from "@wanderlust/engine/system/held-by-world";
import { giveApp } from "@wanderlust/engine/system/held-conditions";
import { callIt, named, reached, valuesOf, whatIs } from "@wanderlust/engine/system/live";
import type { Thing } from "@wanderlust/engine/system/on-the-map";
import { builtIn } from "@wanderlust/engine/system/platform";
import type { AuthoringScope } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { REPOS, type Repos } from "./deps.ts";
import type { PlayedSystem } from "./system.ts";
import { heldIn, systemIn } from "./world-holds.ts";

type Someone = { id: string; name: string };
/** What the rules just made is known by what holds it and where, so it's the same one each time. */
export function nameMade(from: Thing[], known: Set<Thing>, first = "") {
  const seen = new Set<unknown>(), idOf = (t: Thing) => (t.$id ?? t.$token) as string;
  const go = (v: unknown, at: string) => {
    if (!v || typeof v !== "object" || seen.has(v)) return;
    seen.add(v);
    if ((v as Thing).$id && !known.has(v as Thing)) (v as Thing).$id = at;
    for (const [k, x] of Object.entries(v)) if (!k.startsWith("$")) go(x, `${known.has(v as Thing) ? first + idOf(v as Thing) : at}/${k}`);
  };
  for (const t of from) go(t, first + idOf(t));
}
/**
 * Starts a world: it's there, on its system, with everyone in it as a user and what the GM filled in
 * for it and put in its lists, and its own rules hear that it's ready. This happens each time a world is opened, and nothing of it is kept: what the rules
 * make has the same id every time, so what changes later in a run finds it again.
 */
export function startWorld(system: PlayedSystem, name: string, gm: Someone, others: Someone[] = [], /** What the GM put in it. */ held: Held[] = [], /** The campaign it's the copy of, by name. */ campaign?: string): { world?: Thing; campaign?: Thing; users: Map<string, Thing>; problem: string | null } {
  const bundle = system.bundle as { system?: { id?: string; name?: string } }, diagram = (system.bundle as { diagram?: { cards: object[] } }).diagram, [is, whose, on, plays] = [builtIn(diagram, "world"), builtIn(diagram, "user"), builtIn(diagram, "system"), builtIn(diagram, "campaign")];
  const make = (entity: string, id: string, called: string) => named({ ...system.starts(entity), $is: entity, name: called } as Thing, id);
  /** Whoever was someone the app filled in before there were users is known by what the logs of runs from then call them. */
  const user = whose?.id === "app-player" ? "player:" : "user:";
  const fresh = () => {
    const users = new Map(whose ? [gm, ...others].map((u) => [u.id, make(whose.id, user + u.id, u.name)]) : []), known: Record<string, unknown> = { name, owner: users.get(gm.id), system: on && make(on.id, "system", bundle.system?.name ?? "") };
    if (!is) return { users };
    const world = Object.assign(make(is.id, "world", name), Object.fromEntries(is.fills.flatMap((k) => (known[k] === undefined ? [] : [[k, known[k]]])))) as Thing;
    const its = campaign !== undefined && plays ? (make(plays.id, "campaign", campaign) as Thing) : undefined;
    if (its && plays!.fills.includes("world")) its.world = world;
    fillWorld(system.bundle, world, held, its);
    giveApp(reached([world, ...(its ? [its] : [])]), { world, campaign: its });
    return { users, world, campaign: its };
  };
  const made = fresh() as { world?: Thing; campaign?: Thing; users: Map<string, Thing> };
  if (!made.world) return { ...made, problem: null };
  const known = new Set(reached([made.world, ...(made.campaign ? [made.campaign] : []), ...made.users.values()])), problem = system.worldReady(made.world, made.users.get(gm.id) ?? null);
  if (problem) return { ...(fresh() as typeof made), problem };
  nameMade([made.world, ...(made.campaign ? [made.campaign] : []), ...made.users.values()], known);
  return { ...made, problem: null };
}

@Controller(["worlds/:w/start", "worlds/:w/campaigns/:c/start"])
export class StartWorldController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  /** The world's GM opens it, or a campaign's copy of it: what it is once its rules have heard it's ready, or why they couldn't finish. */
  @Post()
  @HttpCode(200)
  async start(@Req() req: unknown): Promise<WorldStarted> {
    const s = signed(req).scope as AuthoringScope, [world, campaign, system, held] = await Promise.all([this.repos.scopes.world(s), s.level === "campaign" ? this.repos.scopes.campaign(s) : null, systemIn(this.repos, s), heldIn(this.repos, s)]);
    const gm = await this.repos.accounts.byId(world.gmUserId), { world: thing, campaign: its, problem } = startWorld(system, world.name, { id: world.gmUserId, name: gm?.name ?? "The GM" }, [], held, campaign?.name), called = new Map(held.map((h) => [h.id, String(h.values.name ?? "")]));
    const says = (t: Thing | undefined) => (t ? { name: callIt(system.bundle, t), what: whatIs(system.bundle, t), values: valuesOf(system.bundle, t, called) } : null);
    return { world: says(thing), campaign: says(its), problem };
  }
}
