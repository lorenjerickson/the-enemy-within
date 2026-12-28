import { systemOf } from "./system.ts";
import { Body, Controller, Get, HttpCode, Inject, Param, Post, Query, Req } from "@nestjs/common";
import { z } from "zod";
import { foldAll, type RunEvent, type RunToken } from "@wanderlust/engine/run";
import { firstFeet, pathToward, shortestPath } from "@wanderlust/engine/movement";
import { DEPTH_CAP, type Came } from "@wanderlust/engine/system/interpreter";
import { actionEvent, alike, changed, copyOf, fromCopy, hasAll, inWords, longest, markHeld, setValue, whereHeld, type Declarable, type Thing } from "@wanderlust/engine/system/on-the-map";
import { nice } from "@wanderlust/engine/system/phrases";
import { firstStop } from "@wanderlust/engine/walkStops";
import { crossings, firedByStep, inTrap, firedWhereStanding, type TrapArea, type Zone } from "@wanderlust/engine/traps";
import type { LevelLink } from "@wanderlust/engine/levelLinks";
import { throwDice } from "@wanderlust/engine/dice";
import { AnswerLink, Declare, type RollDone, PingAt, SettleHold, effectsFrom, type PlayLight } from "@wanderlust/contracts";
import { insidePolygon, visibilityPolygon, type Point, type Segment } from "@wanderlust/engine/visibility";
import { litAt, type Light } from "@wanderlust/engine/light";
import { lightNow, sightMoment } from "@wanderlust/engine/flicker";
import { blockers, litArea } from "@wanderlust/engine/structureLines";
import { VIEW_SECONDS, mediaKey, newId, refused, type ObjectStore, type RunScope } from "@wanderlust/services";
import { RUN_QUEUE, RunQueue } from "./runs.queue.ts";
import { ActionClock } from "./runs.clock.ts";
import { activeOf, carriedBy, ended, type Active } from "./f6b.actions.ts";
import { encounterOf, ENCOUNTER_WORDS, inOrder, membersOf, ROUND_SECONDS, tied, Undecided, type Dice, type Encounter } from "./f6e.encounter.ts";
import { asOf, doneView, waitsOf, type Given, type RollView, type Wait, type Why } from "./f6b.waits.ts";
import { RunsGateway } from "./runs.gateway.ts";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { OBJECTS, REPOS, VALUES, type Repos, type Values } from "./deps.ts";
import { keptOut, partyOf, recordInRun } from "./f3c.players.ts";

/** F6P1: what a player the GM kept out is told when they try to play (the old app's lobby wording). */
const LEFT_OUT = "The GM has left you out of this session.";
import { inStart, tokensOf, toPlace, type SeenToken } from "./f6b.tokens.ts";
import { hazardsLand } from "./f6c.hazards.ts";
import { finishCommand } from "./live.ts";
import { Live } from "@wanderlust/engine/system/live";


/** F6P5: `run` walks at the token's running speed (the old Run tile). */
const PlaceAt = z.object({ character: z.string().min(1), at: z.object({ x: z.number().finite(), y: z.number().finite() }) });
const MoveTo = z.object({ to: z.object({ x: z.number().finite(), y: z.number().finite() }), run: z.boolean().optional() });

/** How far anyone can see in the open, in feet (walls, closed doors and darkness cut it shorter). */
/** F6P4: how far anyone sees, as the old app (500 grid squares of 5 ft, lib/sight.ts). */

/** F6P8 (the old app): the GM acting as a token: a creature they play, or a present player's character they watch. */
export type Acting = { token: string; name: string; how: "playing" | "watching"; playAs: string | null };
export const ACTING_WORDS = { watching: "They're playing: look, don't touch." } as const;

/** F6b1: what a viewer sees of the run's map: the tokens, and for a player their character's sight. */
export type Sight = {
  /** The encounter everyone is in: its round, the second being played (nothing while everyone plans), who's ready, and what whoever this is plans. */
  encounter?: { round: number; seconds: number; second: number | null; waits: boolean;
    /** The GM is deciding who goes first; what about, for the GM. */
    deciding: boolean; tie: { id: string; over: string; who: { token: string; name: string; words: string }[] } | null;
    who: { token: string; name: string; ready: boolean; planned: number; mine: boolean; order: number | null }[];
    plan: { id: string; words: string; gave: string[]; from: number; seconds: number; fits: boolean }[] } | null;
  tokens: SeenToken[];
  /** A player's: where their character is and what it sees (a polygon, in feet); null for the GM and spectators. */
  sight: { token: string; level: string; at: Point; polygon: Point[]; walk: { at: Point; polygon: Point[] }[] | null; speeds: { walking: number; running: number } | null } | null;
  /** The active actions of the tokens this viewer sees. */
  doing: { token: string; words: string; second: number; seconds: number }[];
  rolls: RollView[];
  /** The GM watching as a character: its name (null when not). */
  watching: string | null;
  /** F6P8: the GM acting as a token (the old app's click on a token). */
  acting: Acting | null;
  /** F6P9: for the GM in a session, the party's start area and the players' characters still to place. */
  place: { level: string; a: Point; b: Point; who: { character: string; name: string; player: string }[] } | null;
  /** The level shown (the player's character's, else the first token's): its name, colour and walls and doors, in feet. */
  level: { id: string; name: string; background: string; walls: { a: Point; b: Point; door: boolean; open: boolean }[]; map: { url: string; pixelsPerFoot: number } | null; tiles: { url: string; x: number; y: number; width: number; height: number; rotation: number }[]; illumination: number; lights: PlayLight[] } | null;
  /** F6b3: walks held for the GM, in order (a player gets only their own, without its cause). */
  holds: { id: string; token: string; name: string; at: Point; cause: { kind: Cause["kind"]; name: string } | null }[];
  /** F6b4a: "Go to …?" not answered yet (a player gets their own, the GM every one); `to` is the level's name. */
  offers: { id: string; token: string; name: string; to: string; party: boolean }[];
  /** F6b4b: pings on the level shown from the last few seconds (who, the GM's or the viewer's own, where, how many ms ago). */
  pings: { id: string; name: string; gm: boolean; mine: boolean; at: Point; ago: number }[];
};

/** F6b4b: how long a ping shows, in milliseconds. */
export const PING_MS = 3000;
export const ROLL_ASK_WORDS = { gone: "That roll isn’t waiting any more.", notYours: "That roll isn’t yours to make." } as const;
export const DECLARE_WORDS = {
  declare: "Choose what you do first.", actAs: "Act as a token to do something as it.", noEvent: "That isn't something you can do.",
  notYours: "You can only do things as your own character.", endless: "The rules set each other off without end, so nothing happened.",
  active: (name: string, words: string) => `${name}'s ${words} isn't over yet.`,
} as const;
/** One active action's event this second, whose it is, and which action. */
type Heard = { event: { type: string; [k: string]: unknown }; about: { id: string; name: string }; action?: string; /** What it was, when it wasn't an action's. */ why?: Why; /** Which of those that hear it it's for, or null when it's for none of them; everyone, unless it says. */ to?: string | null; /** How much of what's in this step of the log already was so when they heard of it. */ seen?: number };
/** A hazard or trigger the system has an entity for. */
type Area = { id: string; of: "hazard" | "trigger"; level: string; area: TrapArea; thing: Thing };
type Happened = ReturnType<Awaited<ReturnType<typeof systemOf>>["happen"]>;
/** The rules' answer to what waited for rolls, now they're in; `seen`: how far the log was when they first heard of it, from where it is. */
type Again = { wait: Wait; seen: number; decided: Happened };
/** What of a walk it is: all of it, a second on the way, or only its end. */
type Part = "whole" | "on the way" | "end";
type Held = Extract<RunEvent, { type: "WalkHeld" }>;
type Cause = Held["cause"];

/** F6b3: the walks held for the GM and not settled yet, in the order they happened. */
export async function holdsOf(repos: Repos, scope: RunScope): Promise<Held[]> {
  const held = new Map<string, Held>();
  for (const r of await repos.runs.read({ ...scope, as: "gm" } as RunScope)) {
    if (r.event.type === "WalkHeld") held.set(r.event.hold, r.event);
    else if (r.event.type === "HoldSettled") held.delete(r.event.hold);
  }
  return [...held.values()];
}

type Offered = Extract<RunEvent, { type: "LevelLinkOffered" }>;

/**
 * F6b4a: the "Go to …?" offers not answered yet, in order. An offer ends when it's answered, or when its token walks
 * on (walking on is staying), or leaves the run.
 */
export async function offersOf(repos: Repos, scope: RunScope): Promise<Offered[]> {
  const open = new Map<string, Offered>();
  const present = new Set((await tokensOf(repos, scope)).map((t) => t.id));
  for (const r of await repos.runs.read({ ...scope, as: "gm" } as RunScope)) {
    const e = r.event;
    if (e.type === "LevelLinkOffered") open.set(e.offer, e);
    else if (e.type === "LevelLinkTaken" || e.type === "LevelLinkDeclined") open.delete(e.offer);
    else if (e.type === "TokenMoved") for (const [k, o] of open) if (o.token === e.token) open.delete(k);
  }
  return [...open.values()].filter((o) => present.has(o.token));
}

/**
 * F6b1 (E6): the GM sees every token; a spectator the party's; a player what their character can see from where it
 * stands: in line of sight (walls and closed doors block it) and lit (the level's light, or a light that's on and
 * reaches it). Worked out here, so a player's screen is never sent what their character can't see.
 */
@Controller("worlds/:w/campaigns/:c/runs/:r/sight")
export class SightController {
  constructor(
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(RUN_QUEUE) private readonly queue: RunQueue,
    @Inject(RunsGateway) private readonly gateway: RunsGateway,
    @Inject(OBJECTS) private readonly store: ObjectStore | null,
    @Inject(VALUES) private readonly values: Values,
    @Inject(ActionClock) private readonly clock: ActionClock,
  ) {}

  /**
   * F6b2: free movement. The GM moves any token, any time; a player moves their character's, while a session is on,
   * to a spot their character can see. It walks the shortest route around walls and closed doors (engine movement.ts).
   */
  @Post("tokens/:token/move")
  @HttpCode(200)
  @Needs({ as: "viewer" })
  async move(@Req() req: unknown, @Param("token") id: string, @Body() body: unknown, @Query("playing") playing?: string, @Query("acting") acting?: string): Promise<Sight> {
    const scope = await this.acting(req, playing);
    const { to, run } = MoveTo.parse(body);
    const token = (await tokensOf(this.repos, scope)).find((t) => t.id === id);
    // F6P8 (the old app): acting as a creature, the GM walks it as a player walks: to what it sees, by what it sees.
    const actor = await this.actor(scope, acting);
    if (actor?.how === "watching") throw refused("watching", ACTING_WORDS.watching);
    if (actor && actor.token !== id) throw refused("not-yours", `You're playing as ${actor.name}.`);
    // F6P5: the old app's refusals and route rules: a player walks only during a session, to a spot their character
    // sees, by a route through what they see; windows, Impassable places and (for those who can't swim) Deep ones block.
    let inSight: (p: Point) => boolean = () => true;
    if (scope.as !== "gm") {
      if (scope.as !== "player") throw refused("watching", "Spectators watch: they don't move tokens.");
      if (foldAll((await this.repos.runs.read(scope)).map((r) => r.event)).status !== "in-session") throw refused("no-session", WALK_WORDS.noSession);
      const mine = (await partyOf(this.repos, scope)).members.find((m) => m.userId === scope.userId);
      if (!mine) throw refused("not-on-map", WALK_WORDS.notOnMap);
      if (!token || token.of.kind !== "character" || token.of.id !== mine.character.id) {
        if (token) throw refused("not-yours", "You can move only your own character.");
        throw refused("not-on-map", WALK_WORDS.notOnMap);
      }
      if (await keptOut(this.repos, scope)) throw refused("kept-out", LEFT_OUT);
      const seen = (await this.seen(scope)).sight;
      if (!seen) throw refused("not-on-map", WALK_WORDS.notOnMap);
      if (!insidePolygon(to, seen.polygon)) throw refused("unseen", WALK_WORDS.unseen);
      inSight = (p) => insidePolygon(p, seen.polygon);
    } else if (actor) {
      const seen = (await this.seen(scope, null, actor)).sight!;
      if (!insidePolygon(to, seen.polygon)) throw refused("unseen", WALK_WORDS.unseen);
      inSight = (p) => insidePolygon(p, seen.polygon);
    }
    if (!token) throw refused("no-token", "That token isn't on the map.");
    if (await encounterOf(this.repos, scope)) throw refused("encounter", ENCOUNTER_WORDS.walk);
    if ((await holdsOf(this.repos, scope)).some((h) => h.token === token.id)) {
      throw refused("held", scope.as === "gm" ? "This walk is waiting for you: settle it first." : "Waiting for the GM.");
    }
    const [system, speeds] = await Promise.all([systemOf(this.repos, scope), speedsOf(this.repos, scope, token)]);
    if (scope.as !== "gm" || actor) {
      const { things, others } = await this.things(this.repos, scope, token.level);
      if (system.movesThings(system.declarable(things.get(token.id)!, others))) throw refused("declare", DECLARE_WORDS.declare);
    }
    const pace = run ? speeds.running : speeds.walking;
    if (pace <= 0) throw refused(run ? "cant-run" : "cant-move", system.walkWords()[run ? "cantRun" : "cantMove"]);
    const walls = await walkBlockersOn(this.repos, scope, token.level, speeds);
    const path = shortestPath(token.at, to, walls, inSight, system.tokenReach());
    if (!path) throw refused("no-route", WALK_WORDS.noRoute);
    if (path.length < 2 || Math.hypot(to.x - token.at.x, to.y - token.at.y) < 0.1) return this.sightFor(scope, undefined, acting);
    await recordInRun(this.repos, this.queue, this.gateway, scope, await this.andThen(scope, await this.walk(scope, token, path, to, pace)));
    return this.sightFor(scope, undefined, acting);
  }

  /**
   * A player declares one of the system's own events for their character (the GM for the token they act as): what it
   * carries is given by its type, the system's rules say what happens, and what they ask to move walks there.
   */
  @Post("declare")
  @HttpCode(200)
  @Needs({ as: "viewer" })
  async declare(@Req() req: unknown, @Body() body: unknown, @Query("playing") playing?: string, @Query("acting") acting?: string): Promise<Sight> {
    const scope = await this.acting(req, playing);
    const { event, given } = Declare.parse(body);
    const actor = await this.actor(scope, acting);
    if (actor?.how === "watching" || (scope.as !== "gm" && scope.as !== "player")) throw refused("watching", ACTING_WORDS.watching);
    if (scope.as === "gm" && !actor) throw refused("act-as", DECLARE_WORDS.actAs);
    if (scope.as === "player") {
      if (foldAll((await this.repos.runs.read(scope)).map((r) => r.event)).status !== "in-session") throw refused("no-session", WALK_WORDS.noSession);
      if (await keptOut(this.repos, scope)) throw refused("kept-out", LEFT_OUT);
    }
    const seen = await this.seen(scope, null, actor), me = seen.tokens.find((t) => t.id === seen.sight?.token);
    if (!me || !seen.sight) throw refused("not-on-map", WALK_WORDS.notOnMap);
    if ((await holdsOf(this.repos, scope)).some((h) => h.token === me.id)) throw refused("held", scope.as === "gm" ? "This walk is waiting for you: settle it first." : "Waiting for the GM.");
    const system = await systemOf(this.repos, scope), { things, others } = await this.things(this.repos, scope, me.level);
    const what = system.declarable(things.get(me.id)!, others).find((d) => d.event === event);
    if (!what) throw refused("no-event", DECLARE_WORDS.noEvent);
    if (what.problem) throw refused("no-event", what.problem);
    if (what.action && scope.as === "gm" && foldAll((await this.repos.runs.read(scope)).map((r) => r.event)).status !== "in-session") throw refused("no-session", WALK_WORDS.noSession);
    // What was chosen runs to its end, or until a rule interrupts it: nothing takes its place.
    const busy = (await activeOf(this.repos, scope)).find((a) => a.token === me.id), encounter = await encounterOf(this.repos, scope);
    if (encounter && !what.action) throw refused("encounter", ENCOUNTER_WORDS.notAction);
    if (encounter && encounter.second !== null) throw refused("playing", ENCOUNTER_WORDS.playing);
    if (busy) throw refused("active", DECLARE_WORDS.active(busy.name, busy.words));
    const polygon = seen.sight.polygon, inSight = (p: Point) => insidePolygon(p, polygon);
    // Who declares it is always whoever is asking: nothing they send can put someone else there.
    const own = what.self && given[what.self];
    if (own && (typeof own !== "object" || !("token" in own) || own.token !== me.id)) throw refused("not-yours", DECLARE_WORDS.notYours);
    const gave: string[] = []; // for the log: who and what they chose
    for (const ask of what.asks) {
      const got = given[ask.name], no = () => refused("not-given", `Choose the ${ask.label.toLowerCase()}.`);
      if (typeof got !== "object") {
        if (ask.type === "int" ? !Number.isFinite(got) : ask.type !== "text" || typeof got !== "string") throw no();
        gave.push(String(got));
      } else if ("token" in got) {
        if (!ask.token || !seen.tokens.some((t) => t.id === got.token && t.level === me.level)) throw no();
        gave.push(seen.tokens.find((t) => t.id === got.token)!.name);
      } else if ("spot" in got) {
        if (!ask.spot) throw no();
        if (!inSight(got.spot)) throw refused("unseen", WALK_WORDS.unseen);
      } else {
        const id = got.option, option = ask.options.find((o) => o.id === id);
        if (!option) throw no();
        gave.push(option.name);
      }
    }
    const carried = carriedBy(what, given, things, others, things.get(me.id))!;
    if (what.action) {
      const seconds = longest(what, carried);
      if (seconds === null) throw refused("not-given", `${what.words} has to last more than 0 seconds.`);
      const chosen = { kind: what.action.kind, words: what.words, ...(what.action.from.length ? { from: what.action.from } : {}), ...heldOf(what, given, carried), given: Object.fromEntries(what.asks.map((a) => [a.name, given[a.name]])), gave, seconds };
      await recordInRun(this.repos, this.queue, this.gateway, scope, encounter
        ? { type: "PlanSet", token: me.id, name: me.name, plan: [...(encounter.plans.get(me.id) ?? []), { plan: newId(), ...chosen }], by: scope.userId }
        : { type: "ActionStarted", action: newId(), token: me.id, name: me.name, ...chosen, by: scope.userId });
      return this.sightFor(scope, undefined, acting);
    }
    const events = await this.andThen(scope, [], { event: { type: event, ...(what.self ? { [what.self]: things.get(me.id) } : {}), ...carried }, by: me, given, gave, inSight });
    await recordInRun(this.repos, this.queue, this.gateway, scope, events);
    return this.sightFor(scope, undefined, acting);
  }

  /**
   * One second of a run's active actions: those whose time is used up end, and the rules hear of each of the others,
   * with everything chosen for it. Every one reads the run as it was when the second began; what they decide is then
   * carried out in the order the actions were chosen. One whose token waits for an answer has no second. Whether any had.
   */
  async second(of: RunScope): Promise<boolean> {
    const scope = await this.asGm(of);
    return this.queue.run(scope.runId, "clock", "a second of actions", async () => {
      const { state, position } = await this.repos.runs.current(scope), encounter = await encounterOf(this.repos, scope);
      if (encounter) return state.status === "in-session" && this.roundSecond(scope, encounter);
      const actions = state.status === "in-session" ? await activeOf(this.repos, scope) : [];
      const inside = state.status === "in-session" ? await this.inside(scope) : [];
      if (!actions.length && !inside.length) return false;
      let events: RunEvent[];
      try { events = await this.oneSecond(scope, actions, inside); }
      catch (e) {
        // Rules that set each other off without end would do it again every second.
        if ((e as { reason?: string }).reason !== "endless") throw e;
        events = actions.flatMap((a): RunEvent[] => [{ type: "RuleSaid", id: a.token, what: a.words, words: `${a.name}'s ${a.words}: ${DECLARE_WORDS.endless}` }, ended(a, "interrupted")]);
      }
      // Someone in an area is another second in it later, whatever came of this one.
      if (!events.length) return inside.length > 0;
      await this.gateway.published(scope, await this.repos.runs.append(scope, { idempotencyKey: newId(), expectedPosition: position, decide: () => ({ ok: true, events }) }));
      return true;
    });
  }
  /** Whether anyone in the run has something to answer: in an encounter, everyone waits for them. */
  private async held(scope: RunScope) {
    return !!((await encounterOf(this.repos, scope))?.tie || (await waitsOf(this.repos, scope)).length || (await holdsOf(this.repos, scope)).length || (await offersOf(this.repos, scope)).length);
  }
  /**
   * One second of a round: whoever is doing nothing begins the next thing they planned, and then it's a second as any
   * other. Once the round has had all of its seconds, what isn't finished is abandoned and everyone plans again.
   */
  private async roundSecond(scope: RunScope, encounter: Encounter): Promise<boolean> {
    if (encounter.second === null || (await this.held(scope))) return false;
    const record = async (events: RunEvent[]) => {
      if (!events.length) return;
      const { position } = await this.repos.runs.current(scope);
      await this.gateway.published(scope, await this.repos.runs.append(scope, { idempotencyKey: newId(), expectedPosition: position, decide: () => ({ ok: true, events }) }));
    };
    const over = encounter.second >= ROUND_SECONDS, first: RunEvent[] = [], busy = new Set<string>(), tokens = await tokensOf(this.repos, scope), by = inOrder(encounter);
    for (const a of await activeOf(this.repos, scope)) {
      const token = tokens.find((t) => t.id === a.token);
      if (token && a.second < a.seconds) { if (over) first.push(ended(a, "abandoned")); else busy.add(a.token); continue; }
      if (token && !a.completes && (await this.heardOf(this.repos, scope, a, token, "completes"))) { busy.add(a.token); continue; }
      first.push(ended(a, token ? "completed" : "interrupted"));
      if (token && a.feet) first.push(...(await this.walk(scope, token, [token.at, token.at], token.at, undefined, this.repos, "end")).slice(1));
    }
    if (over && !busy.size) {
      const dropped = [...encounter.plans].flatMap(([id, plan]) => plan.map((p) => ({ name: tokens.find((t) => t.id === id)?.name ?? "", words: p.words })));
      await record([...first, { type: "RoundEnded", round: encounter.round, dropped }]);
      return false;
    }
    if (!over) for (const t of [...tokens].sort((a, b) => by(a.id, b.id))) {
      const next = busy.has(t.id) ? undefined : encounter.plans.get(t.id)?.[0];
      if (next) first.push({ type: "ActionStarted", action: newId(), token: t.id, name: t.name, ...next, by: scope.userId });
    }
    // Begun before the second is: what the rules are told of it, they can be told again.
    await record(first);
    // Where someone's walk ended can be the GM's to settle first.
    if (await this.held(scope)) return false;
    const actions = (await activeOf(this.repos, scope)).sort((a, b) => by(a.token, b.token)), inside = over ? [] : (await this.inside(scope)).sort((a, b) => by(a.token.id, b.token.id));
    const beat: RunEvent[] = over ? [] : [{ type: "RoundSecond", second: encounter.second + 1 }];
    try { await record(await this.oneSecond(scope, actions, inside, beat, { ...encounter.dice })); }
    catch (e) {
      if (e instanceof Undecided) {
        const who = e.who.map((id) => { const a = actions.find((x) => x.token === id); return { token: id, name: tokens.find((t) => t.id === id)?.name ?? "", words: a ? a.words + (a.gave.length ? ` (${a.gave.join(", ")})` : "") : "" }; });
        await record([{ type: "TieAsked", tie: newId(), second: Math.min(encounter.second + 1, ROUND_SECONDS), over: e.over, who, dice: e.dice }]);
        return false;
      }
      if ((e as { reason?: string }).reason !== "endless") throw e;
      await record([...beat, ...actions.flatMap((a): RunEvent[] => [{ type: "RuleSaid", id: a.token, what: a.words, words: `${a.name}'s ${a.words}: ${DECLARE_WORDS.endless}` }, ended(a, "interrupted")])]);
    }
    return true;
  }

  /** The GM begins and ends an encounter, and plays its rounds once everyone is ready, or without whoever isn't. */
  @Post("encounter/:how")
  @HttpCode(200)
  @Needs({ as: "viewer" })
  async encounter(@Req() req: unknown, @Param("how") how: string, @Query("playing") playing?: string, @Query("acting") acting?: string): Promise<Sight> {
    const scope = await this.acting(req, playing);
    if (how === "ready" || how === "unready") {
      const me = await this.planner(scope, acting), { encounter } = me;
      if (encounter.second !== null) throw refused("playing", ENCOUNTER_WORDS.playing);
      if (encounter.ready.has(me.id) !== (how === "ready")) await recordInRun(this.repos, this.queue, this.gateway, scope, { type: "PlanReady", token: me.id, name: me.name, ready: how === "ready", by: scope.userId });
      return this.sightFor(scope, undefined, acting);
    }
    if (scope.as !== "gm") throw refused("not-gm", ENCOUNTER_WORDS.notGm);
    if (foldAll((await this.repos.runs.read(scope)).map((r) => r.event)).status !== "in-session") throw refused("no-session", "An encounter begins once the session has.");
    const encounter = await encounterOf(this.repos, scope), members = await membersOf(this.repos, scope), by = scope.userId;
    if (how === "start") {
      if (encounter) throw refused("encounter", ENCOUNTER_WORDS.already);
      await this.queue.run(scope.runId, scope.userId, "an encounter", async () => {
        const { position } = await this.repos.runs.current(scope), start: RunEvent[] = [{ type: "EncounterStarted", encounter: newId(), by }, ...(await activeOf(this.repos, scope)).map((a) => ended(a, "interrupted"))], heard: Heard[] = [];
        // It begins once; each of those in it hears of it for themselves, so that one's roll doesn't keep the others waiting.
        for (const [nth, event] of (await this.heardBegin(withAhead(this.repos, start), scope)).entries())
          for (const t of [null, ...members]) heard.push({ event, about: { id: t?.of.id ?? "", name: t?.name ?? "The encounter" }, why: { of: "encounter", token: t?.id ?? "", nth }, to: t?.id ?? null, seen: start.length });
        const events = await this.andThen(scope, start, undefined, heard);
        await this.gateway.published(scope, await this.repos.runs.append(scope, { idempotencyKey: newId(), expectedPosition: position, decide: () => ({ ok: true, events }) }));
      });
      return this.sightFor(scope, undefined, acting);
    }
    if (!encounter) throw refused("no-encounter", ENCOUNTER_WORDS.none);
    if (how === "end") {
      await recordInRun(this.repos, this.queue, this.gateway, scope, [...(await activeOf(this.repos, scope)).map((a) => ended(a, "abandoned")), { type: "EncounterEnded", by }]);
      return this.sightFor(scope, undefined, acting);
    }
    if (how !== "play" && how !== "play-anyway") throw refused("no-encounter", ENCOUNTER_WORDS.none);
    if (encounter.second !== null) throw refused("playing", ENCOUNTER_WORDS.playing);
    if (await this.held(scope)) throw refused("rolls", ENCOUNTER_WORDS.rolls);
    const without = members.filter((t) => !encounter.ready.has(t.id)).map((t) => t.name);
    if (without.length && how === "play") throw refused("not-ready", ENCOUNTER_WORDS.notReady);
    await recordInRun(this.repos, this.queue, this.gateway, scope, { type: "RoundStarted", round: encounter.round, seconds: ROUND_SECONDS, without, by });
    return this.sightFor(scope, undefined, acting);
  }
  /** Takes one thing back out of a plan. */
  @Post("plan/:plan/remove")
  @HttpCode(200)
  @Needs({ as: "viewer" })
  async unplan(@Req() req: unknown, @Param("plan") id: string, @Query("playing") playing?: string, @Query("acting") acting?: string): Promise<Sight> {
    const scope = await this.acting(req, playing), me = await this.planner(scope, acting), plan = me.encounter.plans.get(me.id) ?? [];
    if (me.encounter.second !== null) throw refused("playing", ENCOUNTER_WORDS.playing);
    if (!plan.some((p) => p.plan === id)) throw refused("no-plan", ENCOUNTER_WORDS.gone);
    await recordInRun(this.repos, this.queue, this.gateway, scope, { type: "PlanSet", token: me.id, name: me.name, plan: plan.filter((p) => p.plan !== id), by: scope.userId });
    return this.sightFor(scope, undefined, acting);
  }
  /** Whose plan is being made: the player's own character, or the token the GM acts as. */
  private async planner(scope: RunScope, acting?: string) {
    const actor = await this.actor(scope, acting), encounter = await encounterOf(this.repos, scope);
    if (!encounter) throw refused("no-encounter", ENCOUNTER_WORDS.none);
    if (actor?.how === "watching" || (scope.as !== "gm" && scope.as !== "player")) throw refused("watching", ACTING_WORDS.watching);
    if (scope.as === "gm" && !actor) throw refused("act-as", DECLARE_WORDS.actAs);
    if (scope.as === "player" && (await keptOut(this.repos, scope))) throw refused("kept-out", LEFT_OUT);
    const mine = actor?.token ?? (await partyOf(this.repos, scope)).members.filter((m) => m.userId === scope.userId).map((m) => `party:${m.character.id}`)[0], token = (await tokensOf(this.repos, scope)).find((t) => t.id === mine);
    if (!token) throw refused("not-on-map", WALK_WORDS.notOnMap);
    return { id: token.id, name: token.name, encounter };
  }
  /** The GM says who goes first of those who want the same thing in the same second, and the round goes on. */
  @Post("ties/:tie/:token")
  @HttpCode(200)
  @Needs({ as: "viewer" })
  async settleTie(@Req() req: unknown, @Param("tie") id: string, @Param("token") first: string, @Query("acting") acting?: string): Promise<Sight> {
    const scope = signed(req).scope as RunScope;
    if (scope.as !== "gm") throw refused("not-gm", ENCOUNTER_WORDS.notGm);
    const tie = (await encounterOf(this.repos, scope))?.tie, who = tie?.who.find((w) => w.token === first);
    if (!tie || tie.tie !== id || !who) throw refused("no-tie", ENCOUNTER_WORDS.settled);
    await recordInRun(this.repos, this.queue, this.gateway, scope, { type: "TieSettled", tie: id, first, name: who.name, before: tie.who.filter((w) => w !== who).map(({ token, name }) => ({ token, name })), over: tie.over, by: scope.userId });
    return this.sightFor(scope, undefined, acting);
  }
  /** What the encounter is in the system, with the values it has by now. */
  private async begun(repos: Repos, scope: RunScope): Promise<(Thing & { $token: string })[]> {
    const on = await encounterOf(repos, scope), all = on ? (await systemOf(repos, scope)).encounter(on.encounter) : [];
    if (all.length) for (const { event: e } of await repos.runs.read({ ...scope, as: "gm" } as RunScope)) {
      const it = e.type === "ValueSet" || e.type === "ThingSet" ? all.find((x) => x.$token === e.token) : undefined;
      if (it && e.type === "ValueSet") setValue(it, e.path, e.value, e.to);
      if (it && e.type === "ThingSet") setValue(it, e.path, e.value, fromCopy(e.to, await this.everyone(repos, scope, await membersOf(repos, scope))));
    }
    for (const x of all) markHeld(x);
    return all;
  }
  private async heardBegin(repos: Repos, scope: RunScope) {
    const system = await systemOf(repos, scope);
    return (await this.begun(repos, scope)).flatMap((x) => system.areaEvents("encounter", x));
  }
  /** These tokens as things, wherever they are. */
  private async everyone(repos: Repos, scope: RunScope, tokens: RunToken[]): Promise<Map<string, Thing>> {
    const out = new Map<string, Thing>();
    for (const level of new Set(tokens.map((t) => t.level))) for (const [id, thing] of (await this.things(repos, scope, level)).things) if (tokens.some((t) => t.id === id)) out.set(id, thing);
    return out;
  }
  /**
   * An event, and all the rules make of it. A rule of an entity that isn't told which one it's for goes for each that's
   * there to hear it: everyone and every area where it happens, or everyone in the encounter when that's what it's about.
   */
  private async happen(repos: Repos, scope: RunScope, event: { type: string; [k: string]: unknown }, came: Came = {}, to?: string | null): Promise<Happened> {
    const system = await systemOf(repos, scope);
    if (!system.toEach) return to ? { events: [], words: [] } : system.happen(event, came);
    const carried = new Map(Object.values(event).flatMap((v): [string, Thing][] => { const t = (v as Thing | null)?.$token; return t ? [[t, v as Thing]] : []; }));
    const all = await tokensOf(repos, scope), level = all.find((t) => carried.has(t.id))?.level, there = level ? all.filter((t) => t.level === level) : await membersOf(repos, scope);
    const areas = (await this.areas(repos, scope)).filter((a) => there.some((t) => t.level === a.level)).map((a) => a.thing);
    return system.happen(event, came, { hears: [...(await this.everyone(repos, scope, there)).values(), ...areas].map((x) => carried.get(x.$token!) ?? x), ...(to === undefined ? {} : { to }) });
  }
  /** The encounter as whoever looks sees it: others' plans are theirs until they're played. */
  private async encounterFor(scope: RunScope, me: string | undefined, seen: { id: string }[]): Promise<NonNullable<Sight["encounter"]> | null> {
    const e = await encounterOf(this.repos, scope);
    if (!e) return null;
    const by = inOrder(e), members = (await membersOf(this.repos, scope)).filter((t) => scope.as === "gm" || t.id.startsWith("party:") || seen.some((s) => s.id === t.id)).sort((a, b) => by(a.id, b.id)), long = (id: string) => (e.plans.get(id) ?? []).reduce((n, p) => n + p.seconds, 0);
    let from = 0;
    return { round: e.round, seconds: ROUND_SECONDS, second: e.second, deciding: !!e.tie, tie: e.tie && scope.as === "gm" ? { id: e.tie.tie, over: e.tie.over, who: e.tie.who } : null, waits: await this.held(await this.asGm(scope)),
      who: members.map((t) => ({ token: t.id, name: t.name, ready: e.ready.has(t.id), planned: scope.as === "gm" || t.id === me ? long(t.id) : 0, mine: t.id === me, order: scope.as === "gm" || t.id === me ? e.order.get(t.id) ?? null : null })),
      plan: (me ? e.plans.get(me) ?? [] : []).map((p) => { const at = from; from += p.seconds; return { id: p.plan, words: p.words, gave: p.gave, from: at, seconds: p.seconds, fits: from <= ROUND_SECONDS }; }) };
  }
  /** The tokens whose actions have no second now: whoever waits for an answer, or has a roll to make, or whose last second isn't over. */
  private async waiting(repos: Repos, scope: RunScope, actions: Active[]): Promise<Set<string>> {
    const out = new Set([...await holdsOf(repos, scope), ...await offersOf(repos, scope)].map((w) => w.token));
    // Everyone else goes on.
    for (const w of await waitsOf(repos, scope)) {
      const { why } = w, of = (why.of === "action" || why.of === "completes") && actions.find((a) => a.action === why.action);
      for (const token of [of && of.token, ...w.rolls.filter((x) => !x.answer).map((x) => x.token)]) if (token) out.add(token);
    }
    return out;
  }
  /** The hazards and triggers the system has an entity for, with the values they have by now. */
  private async areas(repos: Repos, scope: RunScope): Promise<Area[]> {
    const system = await systemOf(repos, scope), log = await repos.runs.read({ ...scope, as: "gm" } as RunScope);
    const all = await Promise.all((["hazard", "trigger"] as const).map(async (of) => (system.area({ id: "", name: "", at: { x: 0, y: 0 }, of }) ? (await repos.authoring.list(scope, of)).flatMap((x): Area[] => {
      const f = x.fields as { name?: string; shape?: Parameters<typeof areaOf>[0] }, area = areaOf(f.shape), level = x.links.find((l) => l.kind === "level")?.to as string | undefined;
      return area && level ? [{ id: x.id, of, level, area, thing: system.area({ id: x.id, name: f.name ?? "", at: middleOf(area), of })! }] : [];
    }) : [])));
    const out = new Map(all.flat().map((a) => [a.id, a]));
    for (const { event: e } of log) {
      if (e.type === "ValueSet" && out.has(e.token)) setValue(out.get(e.token)!.thing, e.path, e.value, e.to);
      if (e.type === "ThingSet" && out.has(e.token)) setValue(out.get(e.token)!.thing, e.path, e.value, fromCopy(e.to, (await this.things(repos, scope, out.get(e.token)!.level)).things));
    }
    for (const a of out.values()) markHeld(a.thing);
    return [...out.values()];
  }
  /** Who's in an area that has an event for every second of that, and isn't being asked about it already. */
  private async inside(scope: RunScope): Promise<{ area: string; token: RunToken }[]> {
    if (!(await systemOf(this.repos, scope)).hears("inside")) return [];
    const [areas, tokens, waits] = await Promise.all([this.areas(this.repos, scope), tokensOf(this.repos, scope), waitsOf(this.repos, scope)]);
    return areas.flatMap((a) => tokens.filter((t) => t.level === a.level && inTrap(a.area, t.at) && !waits.some(({ why }) => why.of === "area" && why.how === "inside" && why.area === a.id && why.token === t.id)).map((token) => ({ area: a.id, token })));
  }
  /** What the rules hear of someone and an area, when they're at a spot; read afresh, so nothing one rule changes is there for another. */
  private async heardArea(repos: Repos, scope: RunScope, { how, area: id, token, at }: Pick<Extract<Why, { of: "area" }>, "how" | "area" | "token" | "at">) {
    const area = (await this.areas(repos, scope)).find((a) => a.id === id), who = area && (await this.things(repos, scope, area.level)).things.get(token);
    if (!area || !who) return [];
    return (await systemOf(repos, scope)).areaEvents(how, area.thing, { ...who, $at: at, ...("position" in who ? { position: { $is: "position", ...at } } : {}) });
  }
  /** What the rules hear of something someone put in use, or stopped using: it's wherever they have it now, or as it was. */
  private async heardUse(repos: Repos, scope: RunScope, by: RunToken, { how, thing }: Pick<Extract<Why, { of: "use" }>, "how" | "thing">) {
    const { things } = await this.things(repos, scope, by.level), me = things.get(by.id)!, was = fromCopy(thing, things) as Thing;
    return (await systemOf(repos, scope)).areaEvents(how, hasAll(me).find(([, x]) => alike(x, was))?.[1] ?? was, me);
  }
  private async oneSecond(scope: RunScope, actions: Active[], inside: { area: string; token: RunToken }[], start: RunEvent[] = [], dice?: Dice): Promise<RunEvent[]> {
    const out: RunEvent[] = [...start], heard: Heard[] = [], system = await systemOf(this.repos, scope), waiting = await this.waiting(this.repos, scope, actions), completing: string[] = [];
    for (const a of actions) {
      if (waiting.has(a.token)) continue;
      const token = (await tokensOf(this.repos, scope)).find((t) => t.id === a.token);
      if (token && a.second >= a.seconds) {
        // Its last second was waited for: only now is it completing.
        if (!a.completes && (await this.heardOf(this.repos, scope, a, token, "completes"))) { completing.push(a.action); continue; }
        out.push(ended(a, "completed"));
        // Where a move ends counts once, when the whole of it is over.
        if (a.feet) out.push(...(await this.walk(scope, token, [token.at, token.at], token.at, undefined, this.repos, "end")).slice(1));
        continue;
      }
      const got = token && (await this.heardOf(this.repos, scope, a, token, "second"));
      if (!got) { out.push(ended(a, "interrupted")); continue; }
      out.push({ type: "ActionSecond", action: a.action, second: a.second + 1 });
      if (got.event) heard.push({ event: got.event, about: got.about, action: a.action });
      if (a.second + 1 >= a.seconds) completing.push(a.action);
    }
    for (const { area, token } of inside) {
      const what = { how: "inside" as const, area, token: token.id, at: token.at };
      for (const [nth, event] of (await this.heardArea(this.repos, scope, what)).entries()) heard.push({ event, about: { id: token.of.id, name: token.name }, why: { of: "area", ...what, nth } });
    }
    return this.andThen(scope, out, undefined, heard, undefined, completing, dice);
  }
  /**
   * What the rules hear of an action, a second of it or that it completes; no event when it has none for that, and nothing
   * when it can't go on. It has its own things, so that nothing one action's rules change is there for another's until
   * it's carried out.
   */
  private async heardOf(repos: Repos, scope: RunScope, a: Active, token: RunToken, when: "second" | "completes") {
    const { things, others } = await this.things(repos, scope, token.level), me = things.get(a.token), system = await systemOf(repos, scope);
    const what = me && system.actionOf(a.kind, me, others, a.from), carried = what && carriedBy(what, a.given as Declare["given"], things, others, me, a.held);
    if (!me || !carried) return undefined;
    const event = actionEvent(what, a.action, me, carried, when);
    return when === "completes" && !event ? undefined : { event, about: { id: token.of.id, name: token.name } };
  }

  /** The things of the system on this level, by token, with their values; and the ones that aren't on the map. */
  private async things(repos: Repos, scope: RunScope, level: string): Promise<{ things: Map<string, Thing>; others: Thing[] }> {
    const system = await systemOf(repos, scope);
    const things = new Map((await tokensOf(repos, scope)).filter((t) => t.level === level).map((t) => [t.id, system.thing(t)]));
    const others = this.values(things), live = new Live(things);
    // What has changed since, as the run's log has it.
    for (const { event: e } of await repos.runs.read({ ...scope, as: "gm" } as RunScope)) {
      if (e.type === "ValueSet" && things.has(e.token)) setValue(things.get(e.token)!, e.path, e.value, e.to);
      if (e.type === "ThingSet" && things.has(e.token)) setValue(things.get(e.token)!, e.path, e.value, live.open(e.to));
      if (e.type === "StateSet") live.apply(e);
    }
    for (const thing of things.values()) markHeld(thing);
    return { things, others };
  }

  /** A token's walk as the system hears of it: its "moved" events. */
  private async heardMove(repos: Repos, scope: RunScope, token: string, level: string, from: Point, to: Point) {
    const { things } = await this.things(repos, scope, level), system = await systemOf(repos, scope), spot = (p: Point) => ({ $is: "position", x: p.x, y: p.y });
    return things.has(token) ? system.movedEvents(things.get(token)!, spot(from), spot(to)) : [];
  }

  /**
   * A roll the rules wait for: made by whoever has the token (or the GM, for anyone), or dropped by the GM. With the last
   * one in, the rules get what they waited with again, and what they make of it happens, once, in the same step of the log
   * as the roll. Dropped, none of it does; an action goes on with its next second.
   */
  @Post("rolls/:roll/:how")
  @HttpCode(200)
  @Needs({ as: "viewer" })
  async answerRoll(@Req() req: unknown, @Param("roll") id: string, @Param("how") how: string, @Query("playing") playing?: string, @Query("acting") acting?: string): Promise<{ sight: Sight; done: RollDone | null }> {
    const scope = await this.acting(req, playing);
    if (how !== "roll" && how !== "drop") throw refused("no-roll", ROLL_ASK_WORDS.gone);
    if (how === "drop" && scope.as !== "gm") throw refused("not-gm", ROLL_ASK_WORDS.notYours);
    const gm = await this.asGm(scope);
    const done = await this.queue.run(scope.runId, scope.userId, "a roll", async () => {
      const { position } = await this.repos.runs.current(gm), wait = (await waitsOf(this.repos, gm)).find((w) => w.rolls.some((x) => x.request === id && !x.answer)), roll = wait?.rolls.find((x) => x.request === id);
      if (!wait || !roll) throw refused("no-roll", ROLL_ASK_WORDS.gone);
      if (scope.as !== "gm" && (roll.player ?? await this.playerOf(gm, roll.token)) !== scope.userId) throw refused("not-yours", ROLL_ASK_WORDS.notYours);
      const events: RunEvent[] = [];
      let came: ReturnType<typeof throwDice> | null = null;
      if (how === "drop") events.push({ type: "RuleWaitOver", wait: wait.wait, dropped: { name: roll.name, label: roll.label, by: scope.userId } });
      else {
        came = throwDice(roll.formula);
        events.push({ type: "RuleRollAnswered", request: id, name: roll.name, label: roll.label, came, by: scope.userId, gm: scope.as === "gm" });
        const now = { ...wait, rolls: wait.rolls.map((x) => (x.request === id ? { ...x, answer: came! } : x)) };
        if (now.rolls.every((x) => x.answer)) events.push(...(now.why.of === "command" ? await finishCommand(this.repos, gm, now) : (await this.goOn(gm, now, events, position)).slice(1)));
      }
      await this.gateway.published(gm, await this.repos.runs.append(gm, { idempotencyKey: newId(), expectedPosition: position, decide: () => ({ ok: true, events }) }));
      return came && doneView(roll, came);
    });
    return { sight: await this.sightFor(scope, undefined, acting), done };
  }
  /** Everything it waited for is in: what the rules make of it now, on what was so when they first heard of it. */
  private async goOn(scope: RunScope, wait: Wait, start: RunEvent[], position: number): Promise<RunEvent[]> {
    const then = asOf(this.repos, wait.state), system = await systemOf(this.repos, scope), { why } = wait, over: RunEvent = { type: "RuleWaitOver", wait: wait.wait };
    const came = { ...wait.thrown, ...Object.fromEntries(wait.rolls.map((x) => [x.key, x.answer!])) }, seen = wait.state - position;
    const ofOne = why.of === "action" || why.of === "completes", action = ofOne ? (await activeOf(then, scope)).find((a) => a.action === why.action) : undefined, who = "token" in why ? why.token : action?.token;
    if (why.of === "encounter") {
      const event = (await this.heardBegin(then, scope))[why.nth], t = (await tokensOf(then, scope)).find((x) => x.id === why.token), to = why.token || null;
      return event ? await this.andThen(scope, start, undefined, [{ event, about: { id: t?.of.id ?? "", name: t?.name ?? "The encounter" } }], { wait, seen, decided: await this.happen(then, scope, event, came, to) }) : [...start, over];
    }
    const token = (await tokensOf(then, scope)).find((t) => t.id === who);
    if (!token) return [...start, over];
    const { things, others } = await this.things(then, scope, token.level), me = things.get(token.id)!, about = { id: token.of.id, name: token.name };
    try {
      if (why.of === "moved") {
        const event = (await this.heardMove(then, scope, token.id, token.level, why.from, why.to))[why.nth];
        return event ? await this.andThen(scope, start, undefined, [{ event, about, action: why.action }], { wait, seen, decided: await this.happen(then, scope, event, came) }) : [...start, over];
      }
      if (why.of === "use") {
        const event = (await this.heardUse(then, scope, token, why))[why.nth];
        return event ? await this.andThen(scope, start, undefined, [{ event, about }], { wait, seen, decided: await this.happen(then, scope, event, came) }) : [...start, over];
      }
      if (why.of === "area") {
        const event = (await this.heardArea(then, scope, why))[why.nth];
        return event ? await this.andThen(scope, start, undefined, [{ event, about }], { wait, seen, decided: await this.happen(then, scope, event, came) }) : [...start, over];
      }
      const what = action ? system.actionOf(action.kind, me, others, action.from) : why.of === "declared" ? system.declarable(me, others).find((d) => d.event === why.event) : undefined;
      const given = (action ? action.given : why.of === "declared" ? why.given : {}) as Given, carried = what && carriedBy(what, given, things, others, me, action?.held);
      if (!what || !carried) return [...start, over];
      if (action) { const event = actionEvent(what, action.action, me, carried, why.of === "completes" ? "completes" : "second"); return !event ? [...start, over] : await this.andThen(scope, start, undefined, [{ event, about, action: action.action }], { wait, seen, decided: await this.happen(then, scope, event, came) }); }
      const event = { type: what.event, ...(what.self ? { [what.self]: me } : {}), ...carried };
      return await this.andThen(scope, start, { event, by: token, given, gave: why.of === "declared" ? why.gave : [] }, [], { wait, seen, decided: await this.happen(then, scope, event, came) });
    } catch (e) {
      if ((e as { reason?: string }).reason !== "endless") throw e;
      return [...start, over, { type: "RuleSaid", id: about.id, what: "roll", words: `${about.name}: ${DECLARE_WORDS.endless}` }, ...(action ? [ended(action, "interrupted")] : [])];
    }
  }
  /** Who has a token: the player whose character it is. Anyone else's is the GM's. */
  private async playerOf(scope: RunScope, token: string | null): Promise<string | undefined> {
    const of = (await tokensOf(this.repos, scope)).find((t) => t.id === token)?.of;
    return of?.kind === "character" ? (await partyOf(this.repos, scope)).members.find((m) => m.character.id === of.id)?.userId : undefined;
  }
  private async asGm(of: RunScope): Promise<RunScope> {
    const { gmUserId } = await this.repos.scopes.world(of);
    return this.repos.scopes.prove(gmUserId, { worldId: of.worldId, campaignId: of.campaignId, runId: of.runId }, "gm");
  }

  /**
   * What the system's rules make of it: a declared event, if there is one, and then each walk, told to them as the
   * system's own "moved" events. A walk they ask for goes as every walk does (walls, traps, level links), as far as the
   * rule lets it along the way it walks, and as near as there's a way to. It's all worked out before any of it is
   * recorded, so rules that set each other off without end leave everything where it was. `heard` is a second of the active
   * actions: they're all decided before any is carried out, and a walk goes as far as it gets in that second.
   */
  private async andThen(scope: RunScope, start: RunEvent[], declared?: { event: { type: string; [k: string]: unknown }; by: { id: string; name: string; of: { id: string } }; given: Given; gave: string[]; inSight?: (p: Point) => boolean }, heard: Heard[] = [], again?: Again, completing: string[] = [], dice?: Dice): Promise<RunEvent[]> {
    type Moved = Extract<RunEvent, { type: "TokenMoved" }>;
    const out = [...start], system = await systemOf(this.repos, scope), ahead = withAhead(this.repos, out);
    const moved = start.filter((e): e is Moved => e.type === "TokenMoved");
    let asked = 0, stuck = 0, turns = 0;
    const round = await encounterOf(this.repos, scope), playing = !!round && round.second !== null;
    const first = new Map<string, { id: string; name: string; to: unknown; token?: string }>(); // who a value was changed for already in this second of a round
    // What two or more of them want in this second of a round with nothing to say who goes first. `dice`: what the rules threw in it before it waited for that.
    const ties: { key: string; over: string; who: Set<string> }[] = [];
    const clash = (a: string | undefined, b: string | undefined, key: string, over: string) => {
      if (!dice || !round || !a || !b || !tied(round, a, b)) return;
      const had = ties.find((t) => t.key === key && (key || t.who.has(a) || t.who.has(b)));
      if (had) had.who.add(a).add(b); else ties.push({ key, over, who: new Set([a, b]) });
    };
    const times = new Map<string, number>();
    /** What the rules make of it, with the same dice as when this second was tried before. */
    const happen = async (event: { type: string; [k: string]: unknown }, about: string, to?: string | null) => {
      if (!dice) return this.happen(ahead, scope, event, {}, to);
      const of = `${event.type}|${about}`, n = (times.get(of) ?? 0) + 1, key = `${of}|${n}`; times.set(of, n);
      const got = await this.happen(ahead, scope, event, dice[key], to);
      if (typeof got === "object" && "thrown" in got && got.thrown) dice[key] = { ...dice[key], ...got.thrown };
      return got;
    };
    /** In a round, two who want the same thing in the same second: whoever comes first in the order has it, and none of the other's happens. */
    const beaten = async (events: { type: string; [k: string]: unknown }[], about: { id: string; name: string }, action: string) => {
      const token = (await activeOf(ahead, scope)).find((a) => a.action === action)?.token;
      const mine: [string, unknown][] = [];
      for (const e of events) {
        const whose = e.type === "ValueChanged" && e.added === undefined ? whereHeld(e.thing as Thing) : undefined;
        if (!whose || e.how === "add") continue;
        const key = JSON.stringify([whose, e.value, e.at ?? null, e.how === "drop" ? inWords(e.what) : null]), to = JSON.stringify(e.how === "drop" ? "gone" : copyOf(e.how ? e.what : e.to) ?? null), had = first.get(key);
        if (had && had.id !== about.id && (e.how === "drop" || had.to !== to)) {
          clash(had.token, token, key, `${(e.thing as Thing).name ?? "Its"}’s ${system.valueWords({ ...(e.thing as Thing), $token: "it" }, String(e.value))}`);
          return had;
        }
        mine.push([key, to]);
      }
      for (const [key, to] of mine) first.set(key, { ...about, to, token });
      return undefined;
    };
    const long = new Map<Moved, number>(); // how many entries a second's walk is
    const interrupt = async (id?: string) => { const a = (await activeOf(ahead, scope)).find((x) => x.action === id); if (a) out.push(ended(a, "interrupted")); };
    const handle = async (event: { type: string; [k: string]: unknown }, about: { id: string; name: string }, own: typeof declared, action: string | undefined, why: Why, decided?: Happened, seen = 0) => {
      if (++turns > DEPTH_CAP) throw refused("endless", DECLARE_WORDS.endless);
      const got = decided ?? await happen(event, about.id);
      if (got === "endless") throw refused("endless", DECLARE_WORDS.endless);
      const say = (what: string, words: string) => out.push({ type: "RuleSaid", id: about.id, what, words });
      if ("awaits" in got && got.awaits) {
        const same = again?.wait.why === why ? again.wait : undefined, wait = same?.wait ?? newId(), tokens = await tokensOf(ahead, scope);
        out.push({ type: "RuleWaits", wait, behind: out.length + 1 - seen, why, thrown: { ...same?.thrown, ...got.thrown } });
        for (const a of got.awaits) {
          const whose = a.who && whereHeld(a.who as Thing)?.token, token = tokens.find((t) => t.id === whose);
          out.push({ type: "RuleRollAsked", request: newId(), wait, key: a.key, token: token?.id ?? null, name: token?.name ?? "GM", label: a.label, formula: a.formula });
        }
        return;
      }
      if (again?.wait.why === why) out.push({ type: "RuleWaitOver", wait: again.wait.wait });
      if ("refused" in got) {
        if (own && !again) throw refused("rule", got.refused);
        // None of it happened; an action goes on, unless a rule says otherwise.
        say(event.type, got.refused);
        return;
      }
      const ahead1 = playing && action ? await beaten(got.events, about, action) : undefined;
      if (ahead1) { say(event.type, `${about.name} is too late: ${ahead1.name} came first.`); return; }
      const use: Extract<Why, { of: "use" }>[] = [];
      for (const [i, e] of got.events.entries()) {
        if (e.type === "InterruptAsked") {
          const of = e.action as { $action?: string; $token?: string };
          await interrupt((await activeOf(ahead, scope)).find((a) => a.action === of.$action || a.token === of.$token)?.action);
          continue;
        }
        if (e.type === "OrderAsked") {
          const token = (await tokensOf(ahead, scope)).find((t) => t.id === (e.thing as Thing).$token);
          if (token && (await encounterOf(ahead, scope))) out.push({ type: "OrderSet", token: token.id, name: token.name, order: Number(e.order), by: String(e.by) });
          continue;
        }
        if (e.type === "ValueChanged") {
          // Kept as a change of what it is by now: another action's rules may have changed it in this same second.
          const whose = whereHeld(e.thing as Thing), on = whose && (await tokensOf(ahead, scope)).find((t) => t.id === whose.token);
          const area = whose && !on ? [...(await this.areas(ahead, scope)).map((a) => a.thing), ...await this.begun(ahead, scope)].find((x) => x.$token === whose.token) : undefined, token = on ?? (area && { id: whose!.token, name: area.name ?? "" });
          if (!whose || !token) continue;
          const now = whose.path.reduce<unknown>((x, k) => (x as Thing | undefined)?.[k], on ? (await this.things(ahead, scope, on.level)).things.get(on.id) : area) as Thing | undefined;
          if (!now) continue;
          if (e.how) {
            const field = e.value as string, had = now[field], at = e.at as string | undefined, has = changed(had, { how: String(e.how), what: e.what, at }), one = (v: unknown) => inWords(at === undefined ? v : (v as Record<string, unknown> | undefined)?.[at]);
            if (alike(had, has)) continue;
            const used = async () => (on && (system.hears("used") || system.hears("unused")) ? system.usedBy((await this.things(ahead, scope, on.level)).things.get(on.id)!) : []), before = await used();
            out.push({ type: "ThingSet", token: token.id, name: token.name, path: whose.path, value: field, words: system.valueWords(now, field) + (at === undefined ? "" : " · " + nice(at)), was: one(had), now: one(has), to: copyOf(has) ?? null, by: String(e.by) });
            const after = await used(), gone = (a: typeof before, b: typeof before) => a.filter(([p, x]) => !b.some(([q, y]) => p.join("/") === q.join("/") && alike(x, y)));
            for (const [how, list] of [["unused", gone(before, after)], ["used", gone(after, before)]] as const) for (const [, x] of list) use.push({ of: "use", how, token: token.id, thing: copyOf(x), nth: 0 });
            continue;
          }
          const value = e.value as string, was = now[value], from = typeof was === "boolean" || typeof was === "number" ? was : null;
          const to = e.added === undefined ? e.to as number | boolean : Math.round((Number(from ?? 0) + Number(e.added)) * 1e9) / 1e9;
          if (to !== from) out.push({ type: "ValueSet", token: token.id, name: token.name, path: whose.path, value, words: system.valueWords(now, value), from, to, by: String(e.by) });
          continue;
        }
        if (e.type !== "MoveAsked") {
          const words = got.words[i];
          // That something moved is in the log already; what a player declared says who.
          if (words && (i || own)) say(e.type, i ? words : `${about.name}: ${words.replace(/\.$/, "")}${own!.gave.length ? ` (${own!.gave.join(", ")})` : ""}.`);
          continue;
        }
        const token = (await tokensOf(ahead, scope)).find((t) => t.id === (e.thing as Thing).$token), { x, y } = e.to as Point, to = { x, y };
        if (!token || (await holdsOf(ahead, scope)).some((h) => h.token === token.id)) continue;
        asked++;
        const walls = await walkBlockersOn(ahead, scope, token.level, await speedsOf(ahead, scope, token));
        // To a spot the player sees, by what they see, as every walk; one the rule worked out can be out of sight.
        const whole = pathToward(token.at, to, walls, own?.inSight && token.id === own.by.id && own.inSight(to) ? own.inSight : undefined, system.tokenReach());
        const most = e.atMost ?? (action ? await walkingPace(ahead, scope, token) : null), path = await this.clear(ahead, scope, token, most == null ? whole : firstFeet(whole, Math.max(0, Number(most))), playing && !!action, system.tokenReach() * 2, (who) => { if (!moved.some((m) => m.token === who.id)) return; clash(who.id, token.id, "", ENCOUNTER_WORDS.spot); say(e.type, `${token.name} stops short of ${who.name}, who came first.`); });
        const end = path.at(-1)!, far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) >= 0.1;
        if (path.length < 2 || !far(end, token.at)) { if (far(to, token.at)) stuck++; continue; }
        // A second's walk is walked in that second, however far it is, and isn't where a move ends.
        const inOne = path.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y), 0);
        const walk = action ? await this.walk(scope, token, path, end, inOne, ahead, "on the way") : await this.walk(scope, token, path, end, undefined, ahead), went = walk[0] as Moved;
        if (action) { walk[0] = { ...went, action }; out.push(...walk); moved.push(walk[0]); long.set(walk[0], walk.length); continue; }
        const short = far(end, whole.at(-1)!) ? "limit" as const : far(end, to) ? "near" as const : undefined;
        if (short && went.path === path) walk[0] = { ...went, short };
        out.push(...walk);
        moved.push(walk[0] as Moved);
      }
      // What's in use has changed: the rules hear of that once all of this has happened.
      for (const u of use) for (let nth = 0; ; nth++) {
        const seen = out.length, by = (await tokensOf(ahead, scope)).find((t) => t.id === u.token), e = by && (await this.heardUse(ahead, scope, by, u))[nth];
        if (!e) break;
        await handle(e, { id: by.of.id, name: by.name }, undefined, undefined, { ...u, nth }, undefined, seen);
      }
    };
    if (declared) {
      await handle(declared.event, { id: declared.by.of.id, name: declared.by.name }, declared, undefined, again?.wait.why ?? { of: "declared", token: declared.by.id, event: declared.event.type, given: declared.given, gave: declared.gave }, again?.decided, again?.seen);
      if (!again && asked && asked === stuck) throw refused("no-route", WALK_WORDS.noRoute);
    }
    const decided: Happened[] = [];
    for (const h of heard) decided.push(again?.decided ?? await happen(h.event, h.action ?? h.about.id, h.to));
    for (const [i, h] of heard.entries()) await handle(h.event, h.about, undefined, h.action, again?.wait.why ?? h.why ?? { of: "action", action: h.action! }, decided[i], h.seen ?? again?.seen);
    /** A second's walk ended where it had got to: its action was interrupted there. What was read before it is as far back as it was. */
    const cut = async (m: Moved, done: Point[]): Promise<Moved> => {
      const i = out.indexOf(m), n = long.get(m)!, before = withAhead(this.repos, out.slice(0, i)), token = (await tokensOf(before, scope)).find((t) => t.id === m.token)!;
      const feet = done.slice(1).reduce((sum, p, k) => sum + Math.hypot(p.x - done[k]!.x, p.y - done[k]!.y), 0), walk = await this.walk(scope, token, done, done.at(-1)!, feet, before, "on the way"), now = { ...walk[0] as Moved, action: m.action! };
      for (const [k, e] of out.entries()) if (k > i && e.type === "RuleWaits" && k + 1 - e.behind <= i) out[k] = { ...e, behind: e.behind - n + walk.length };
      out.splice(i, n, now, ...walk.slice(1));
      return now;
    };
    let walked = 0;
    const follow = async () => { for (; walked < moved.length; walked++) {
      let m = moved[walked]!;
      // The areas it came into or left on the way, in order. The walk stands, unless what a rule makes of one ends its action there.
      const areas = (await this.areas(ahead, scope)).filter((a) => a.level === m.level);
      for (const c of areas.flatMap((a) => crossings(a.area, m.path).map((x) => ({ ...x, area: a.id, zone: { kind: a.of, id: a.id, name: a.thing.name ?? "" } }))).sort((a, b) => a.feet - b.feet)) {
        const going = async () => m.action && (await activeOf(ahead, scope)).some((a) => a.action === m.action), went = await going();
        const what = { how: c.how, area: c.area, token: m.token, at: c.at }, by = (await tokensOf(ahead, scope)).find((t) => t.id === m.token);
        for (let nth = 0; by; nth++) {
          const seen = out.length, e = (await this.heardArea(ahead, scope, what))[nth];
          if (!e) break;
          if (!nth && c.how === "enters") out.push({ type: "WentOff", token: m.token, name: by.name, level: m.level, zone: c.zone, when: "enter", by: scope.userId });
          await handle(e, { id: by.of.id, name: by.name }, undefined, undefined, { of: "area", ...what, nth }, undefined, seen);
        }
        if (went && !(await going())) { m = await cut(m, c.done); break; }
      }
      const token = (await tokensOf(ahead, scope)).find((t) => t.id === m.token);
      if (!token) continue;
      const from = m.path[0]!, to = m.path.at(-1)!;
      for (let nth = 0; ; nth++) {
        // As it is by the time the rules hear of it: another walk may have come first, or what they made of the one before.
        const seen = out.length, e = (await this.heardMove(ahead, scope, m.token, m.level, from, to))[nth];
        if (!e) break;
        await handle(e, { id: token.of.id, name: token.name }, undefined, m.action, { of: "moved", token: m.token, from, to, nth, ...(m.action ? { action: m.action } : {}) }, undefined, seen);
      }
    } };
    await follow();
    // Actions that have had all their seconds, and are still going, complete: all are decided before any is carried out.
    // One that waits for a roll of its last second completes once that's over.
    const by = inOrder(round), last = (await activeOf(ahead, scope)).filter((a) => completing.includes(a.action)).sort((a, b) => by(a.token, b.token)), busy = last.length ? await this.waiting(ahead, scope, last) : new Set(), done: { a: Active; event: Heard["event"]; about: Heard["about"] }[] = [];
    for (const a of last) {
      const token = busy.has(a.token) ? undefined : (await tokensOf(ahead, scope)).find((t) => t.id === a.token), got = token && (await this.heardOf(ahead, scope, a, token, "completes"));
      if (got?.event) done.push({ a, event: got.event, about: got.about });
    }
    for (const { a } of done) out.push({ type: "ActionSecond", action: a.action, second: a.seconds, completes: true });
    const seen = out.length, came: Happened[] = [];
    for (const d of done) came.push(await happen(d.event, d.a.action));
    for (const [i, { a, event, about }] of done.entries()) await handle(event, about, undefined, a.action, { of: "completes", action: a.action }, came[i], seen);
    if (done.length) await follow();
    if (ties.length) throw new Undecided([...ties[0]!.who], ties[0]!.over, dice!);
    return out;
  }

  /** In a round, nobody ends a second where someone is: a walk stops as near as there's room. */
  private async clear(repos: Repos, scope: RunScope, token: RunToken, path: Point[], on: boolean, room: number, short: (who: RunToken) => void): Promise<Point[]> {
    const end = path.at(-1);
    if (!on || !end || path.length < 2) return path;
    const others = (await tokensOf(repos, scope)).filter((t) => t.id !== token.id && t.level === token.level), near = (p: Point) => others.find((t) => Math.hypot(t.at.x - p.x, t.at.y - p.y) < room - 0.1), who = near(end);
    if (!who) return path;
    short(who);
    for (let left = path.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y), 0) - 0.25; left > 0; left -= 0.25) { const some = firstFeet(path, left); if (!near(some.at(-1)!)) return some; }
    return [path[0]!];
  }

  /** F6P8 (the old app's hold and drag): the GM puts a token down at once: no route, no traps, no walk to play. */
  @Post("tokens/:token/put")
  @HttpCode(200)
  @Needs({ as: "viewer" })
  async put(@Req() req: unknown, @Param("token") id: string, @Body() body: unknown): Promise<Sight> {
    const scope = signed(req).scope as RunScope;
    if (scope.as !== "gm") throw refused("not-gm", "Only the GM moves tokens by dragging.");
    const { to } = MoveTo.parse(body);
    const token = (await tokensOf(this.repos, scope)).find((t) => t.id === id);
    if (!token) throw refused("no-token", "That token isn't on the map.");
    if ((await holdsOf(this.repos, scope)).some((h) => h.token === token.id)) throw refused("held", "This walk is waiting for you: settle it first.");
    if (Math.hypot(to.x - token.at.x, to.y - token.at.y) >= 0.1) {
      await recordInRun(this.repos, this.queue, this.gateway, scope, { type: "TokenMoved", token: token.id, name: token.name, level: token.level, path: [token.at, to], feetPerSecond: 0, by: scope.userId, put: true });
    }
    return this.sightFor(scope);
  }

  /**
   * F6b3: the GM settles a held walk: carry on (the rest is walked from where it stopped, and may be held again),
   * stop there, or step in with a note (encounters and scripts in play come with F6d and F6e).
   */
  @Post("holds/:hold/settle")
  @HttpCode(200)
  @Needs({ as: "viewer" })
  async settle(@Req() req: unknown, @Param("hold") id: string, @Body() body: unknown): Promise<Sight> {
    const scope = signed(req).scope as RunScope;
    if (scope.as !== "gm") throw refused("not-gm", "Only the GM settles a held walk.");
    const { how, note } = SettleHold.parse(body);
    const hold = (await holdsOf(this.repos, scope)).find((h) => h.hold === id);
    if (!hold) throw refused("no-hold", "That walk isn't waiting any more.");
    const settled: RunEvent = { type: "HoldSettled", hold: hold.hold, token: hold.token, name: hold.name, how, note: how === "step-in" ? note : "" };
    const token = (await tokensOf(this.repos, scope)).find((t) => t.id === hold.token);
    const path = how === "carry-on" && token ? shortestPath(token.at, hold.to, await walkBlockersOn(this.repos, scope, token.level, await speedsOf(this.repos, scope, token)), () => true, (await systemOf(this.repos, scope)).tokenReach()) : null;
    const going = token && path && path.length >= 2 && Math.hypot(hold.to.x - token.at.x, hold.to.y - token.at.y) >= 0.1;
    await recordInRun(this.repos, this.queue, this.gateway, scope, going ? await this.andThen(scope, [settled, ...await this.walk(scope, token, path, hold.to)]) : [settled]);
    return this.sightFor(signed(req).scope as RunScope);
  }

  /**
   * F6b4b (E11), as the old app had it: the GM or a player pings a spot on the level they're shown, while a session is
   * on (spectators watch). A player only where their character can see (new: the old app let them ping into the fog).
   * Everyone shown that level sees it for a few seconds, with the pinger's name.
   */
  @Post("pings")
  @HttpCode(200)
  @Needs({ as: "viewer" })
  async ping(@Req() req: unknown, @Body() body: unknown, @Query("playing") playing?: string, @Query("acting") acting?: string): Promise<Sight> {
    const scope = await this.acting(req, playing);
    if ((await this.actor(scope, acting))?.how === "watching") throw refused("watching", ACTING_WORDS.watching);
    const { at } = PingAt.parse(body);
    const shown = await this.sightFor(scope);
    if (scope.as !== "gm" && scope.as !== "player") throw refused("watching", "Spectators watch: they don't ping.");
    if (foldAll((await this.repos.runs.read(scope)).map((r) => r.event)).status !== "in-session") throw refused("no-session", "You can ping when the GM begins the session.");
    if (scope.as === "player" && await keptOut(this.repos, scope)) throw refused("kept-out", LEFT_OUT);
    if (!shown.level) throw refused("no-level", "There's no map to ping yet.");
    if (scope.as === "player" && (!shown.sight || !insidePolygon(at, shown.sight.polygon))) throw refused("unseen", "Your character can't see that spot.");
    const a = await this.repos.accounts.byId(scope.userId);
    const name = a?.name ?? a?.email.split("@")[0] ?? (scope.as === "gm" ? "GM" : "A player");
    await recordInRun(this.repos, this.queue, this.gateway, scope, { type: "Pinged", ping: newId(), level: shown.level.id, at, name, gm: scope.as === "gm", by: scope.userId });
    return this.sightFor(scope);
  }

  /**
   * F6b4a (E5): the answer to "Go to …?". Go puts the token on the other level, on the link there that leads back (its
   * first 5 ft square), or at the same spot when there's none; Stay leaves it on the link. A player answers for their
   * own character while the session is on; the GM for any token.
   */
  @Post("offers/:offer/answer")
  @HttpCode(200)
  @Needs({ as: "viewer" })
  async answer(@Req() req: unknown, @Param("offer") id: string, @Body() body: unknown, @Query("playing") playing?: string, @Query("acting") acting?: string): Promise<Sight> {
    const scope = await this.acting(req, playing);
    const { go } = AnswerLink.parse(body);
    if (scope.as !== "gm" && scope.as !== "player") throw refused("watching", "Spectators watch: they don't move tokens.");
    const offer = (await offersOf(this.repos, scope)).find((o) => o.offer === id);
    if (!offer) throw refused("no-offer", "That's been answered already.");
    if (scope.as === "gm") {
      // F6P8 (the old app): the GM answers only for the token they act as; a present player's is theirs.
      const actor = await this.actor(scope, acting);
      if (!actor) throw offer.token.startsWith("party:") ? refused("theirs", `That's for ${offer.name}'s player to answer.`) : refused("act-as", `Act as ${offer.name} to answer for them.`);
      if (actor?.how === "watching") throw refused("watching", ACTING_WORDS.watching);
      if (actor && actor.token !== offer.token) throw refused("not-yours", `You're playing as ${actor.name}.`);
    }
    if (scope.as === "player") {
      const mine = (await partyOf(this.repos, scope)).members.find((m) => m.userId === scope.userId);
      if (!mine || offer.token !== `party:${mine.character.id}`) throw refused("not-yours", "You can move only your own character.");
      if (foldAll((await this.repos.runs.read(scope)).map((r) => r.event)).status !== "in-session") throw refused("no-session", "You can move when the GM begins the session.");
      if (await keptOut(this.repos, scope)) throw refused("kept-out", LEFT_OUT);
    }
    const base = { offer: offer.offer, token: offer.token, name: offer.name, toName: offer.toName, by: scope.userId };
    const token = (await tokensOf(this.repos, scope)).find((t) => t.id === offer.token)!;
    if (!go) {
      // F6P7 (the old app): Stay steps them back off the link to where they came from.
      const back = offer.back;
      const step: RunEvent[] = back && token && Math.hypot(back.x - token.at.x, back.y - token.at.y) >= 0.1
        ? [{ type: "TokenMoved", token: token.id, name: token.name, level: token.level, path: [token.at, back], feetPerSecond: await walkingPace(this.repos, scope, token), by: scope.userId }] : [];
      await recordInRun(this.repos, this.queue, this.gateway, scope, await this.andThen(scope, [{ type: "LevelLinkDeclined", ...base }, ...step]));
      return this.sightFor(scope, undefined, acting);
    }
    const back = (await this.repos.authoring.list(scope, "structure")).find((s) =>
      (s.fields as { kind?: string }).kind === "link" && s.links.some((l) => l.kind === "level" && l.to === offer.to) && s.links.some((l) => l.kind === "leads-to" && l.to === offer.level));
    const f = back?.fields as { a: Point; b: Point } | undefined;
    // F6P7: with no link back there it arrives at the same spot (Loren, 2026-12-20: not a requirement, unlike the old app).
    const at = f ? { x: Math.min(f.a.x, f.b.x) + 2.5, y: Math.min(f.a.y, f.b.y) + 2.5 } : token.at;
    await recordInRun(this.repos, this.queue, this.gateway, scope, { type: "LevelLinkTaken", ...base, from: offer.level, to: offer.to, at });
    return this.sightFor(scope, undefined, acting);
  }

  /**
   * F6b3: a walk as events: where it went, cut short (and held) where the engine's rules say (walkStops.ts). F6b4a: one
   * cut short by a level link isn't held; it asks "Go to …?" instead (Loren, 2026-12-19).
   */
  private async walk(scope: RunScope, token: SeenToken, path: Point[], to: Point, pace?: number, repos = this.repos, part: Part = "whole"): Promise<RunEvent[]> {
    const found = await stopOf(repos, scope, token, path, part);
    const stop = found?.cause ? { ...found, cause: found.cause } : null;
    const moved: RunEvent = {
      type: "TokenMoved", token: token.id, name: token.name, level: token.level, path: stop ? stop.done : path,
      feetPerSecond: pace ?? await walkingPace(repos, scope, token), by: scope.userId,
    };
    const wentOff: RunEvent[] = (found?.wentOff ?? []).map((w) => ({ type: "WentOff", token: token.id, name: token.name, level: token.level,
      zone: { kind: w.zone.kind, id: w.zone.id, name: w.zone.name }, when: w.when, by: scope.userId }));
    // F6c3: the hazards it set off land on the walker (passed on the way, or where it stopped).
    const fired = [...(found?.wentOff ?? []).filter((w) => w.zone.kind === "hazard").map((w) => ({ id: w.zone.id, when: w.when })),
      ...(stop?.cause.kind === "hazard" && stop.cause.id ? [{ id: stop.cause.id, when: "enter" }] : [])];
    const landing = await hazardsLand(repos, scope, token, fired);
    if (!stop) return [moved, ...wentOff, ...landing];
    if (stop.cause.kind === "link" && stop.leadsTo) {
      return [moved, ...wentOff, ...landing, { type: "LevelLinkOffered", offer: newId(), token: token.id, name: token.name, level: token.level, link: stop.cause.id ?? "", to: stop.leadsTo, toName: stop.cause.name, by: scope.userId, back: backFrom(stop.done) }];
    }
    return [moved, ...wentOff, { type: "WalkHeld", hold: newId(), token: token.id, name: token.name, level: token.level, at: stop.at, to, cause: stop.cause, by: scope.userId }, ...landing];
  }

  @Get()
  @Needs({ as: "viewer" })
  async get(@Req() req: unknown, @Query("as") watch?: string, @Query("playing") playing?: string, @Query("acting") acting?: string): Promise<Sight> {
    return this.sightFor(await this.acting(req, playing), watch, acting);
  }

  /**
   * F6P2 (the old app's "Play as"): the GM plays for a player they marked "GM plays" in the session under way: sees as
   * their character, and their moves, pings and answers count as that player's.
   */
  private async acting(req: unknown, playing?: string): Promise<RunScope> {
    const scope = signed(req).scope as RunScope;
    if (!playing || scope.as !== "gm") return scope;
    const { state } = await this.repos.runs.current(scope);
    const st = state as { status: string; session: number; lobby?: { session: number; who: Record<string, { how: string }> } | null };
    if (st.status !== "in-session" || st.lobby?.session !== st.session || st.lobby.who[playing]?.how !== "played-for") {
      throw refused("not-played-for", "You can play as a player only while you play for them this session.");
    }
    return { ...scope, as: "player", userId: playing as never };
  }

  /** F6P9 (the old app): who's still to be placed in the party's start, for the GM during a session (the GM's own
   * characters aren't the party's: they're placed on the map in the editor). */
  private async place(scope: RunScope): Promise<Sight["place"]> {
    if (scope.as !== "gm") return null;
    if (foldAll((await this.repos.runs.read(scope)).map((r) => r.event)).status !== "in-session") return null;
    const p = await toPlace(this.repos, scope, (await partyOf(this.repos, scope)).members);
    return p && { level: p.level, a: p.a, b: p.b, who: p.who };
  }

  /** F6P9 (the old app's "Place the party"): the GM clicks inside the green start area to place a character there. */
  @Post("place")
  @HttpCode(200)
  @Needs({ as: "viewer" })
  async placeOne(@Req() req: unknown, @Body() body: unknown): Promise<Sight> {
    const scope = signed(req).scope as RunScope;
    if (scope.as !== "gm") throw refused("not-gm", "Only the GM places the party.");
    const { character, at } = PlaceAt.parse(body);
    if (foldAll((await this.repos.runs.read(scope)).map((r) => r.event)).status !== "in-session") throw refused("no-session", "You place the party once the session begins.");
    const members = (await partyOf(this.repos, scope)).members;
    const p = await toPlace(this.repos, scope, members);
    const who = p?.who.find((w) => w.character === character);
    if (!p || !who) throw refused("placed", "They're on the map already.");
    const spot = inStart(at, p.a, p.b);
    if (!spot) throw refused("outside", "Click inside the green start area.");
    const token: RunToken = { id: `party:${character}`, level: p.level, at: spot, name: who.name, of: { kind: "character", id: character }, from: "party" };
    await recordInRun(this.repos, this.queue, this.gateway, scope, { type: "TokensPlaced", why: "placed", name: who.name, tokens: [...p.tokens.map((t) => ({ id: t.id, level: t.level, at: t.at, name: t.name, of: t.of, from: t.from })), token] });
    return this.sightFor(scope);
  }

  /** F6P8 (the old app): who the GM is acting as: a creature (played, through its eyes) or a party character (watched;
   * playAs when the GM plays for that player this session, as "Play as"). */
  private async actor(scope: RunScope, acting?: string): Promise<Acting | null> {
    if (scope.as !== "gm" || !acting) return null;
    const token = (await tokensOf(this.repos, scope)).find((t) => t.id === acting);
    if (!token) throw refused("no-token", "That token isn't on the map.");
    if (token.of.kind !== "character") return { token: token.id, name: token.name, how: "playing", playAs: null };
    const member = (await partyOf(this.repos, scope)).members.find((m) => m.character.id === token.of.id);
    const st = (await this.repos.runs.current(scope)).state as { status: string; session: number; lobby?: { session: number; who: Record<string, { how: string }> } | null };
    const playedFor = !!member && st.status === "in-session" && st.lobby?.session === st.session && st.lobby.who[member.userId]?.how === "played-for";
    return { token: token.id, name: token.name, how: "watching", playAs: playedFor ? member!.userId : null };
  }

  private async sightFor(scope: RunScope, watch?: string, acting?: string): Promise<Sight> {
    // Whoever looks finds the actions' seconds passing, as after a restart or once a walk's been settled.
    const active = await activeOf(this.repos, scope), stand = active.length ? await this.waiting(this.repos, scope, active) : new Set();
    const doing = active.map((a) => ({ token: a.token, words: a.words, second: a.second, seconds: a.seconds }));
    const round = await encounterOf(this.repos, scope);
    if (round ? round.second !== null : active.some((a) => !stand.has(a.token)) || (await this.inside(await this.asGm(scope))).length) this.clock.keep(scope.runId, () => this.second(scope));
    // F6b2 (map parity J): the GM can watch the map as one character sees it.
    const watching = scope.as === "gm" && watch && !acting ? watch : null;
    const seen0 = await this.seen(scope, watching, await this.actor(scope, acting));
    const gm = await this.asGm(scope), rolls: RollView[] = [];
    for (const x of (await waitsOf(this.repos, gm)).flatMap((w) => w.rolls)) if (!x.answer) {
      const player = x.player ?? await this.playerOf(gm, x.token), yours = scope.as === "gm" ? !player : scope.as === "player" && player === scope.userId;
      if (yours || scope.as === "gm") rolls.push({ id: x.request, name: x.name, label: x.label, formula: x.formula, yours });
    }
    const seen = { ...seen0, encounter: round && (await this.encounterFor(scope, seen0.sight?.token, seen0.tokens)), rolls, place: await this.place(scope), doing: doing.filter((d) => seen0.tokens.some((t) => t.id === d.token)) };
    const id = seen.sight?.level ?? (seen.place && !seen0.acting && !watching ? seen.place.level : seen.tokens[0]?.level);
    if (!id) return { ...seen, level: null, holds: await this.holds(scope), offers: await this.offers(scope), pings: [] };
    const [level, structures] = await Promise.all([this.repos.authoring.get(scope, "level", id as never), this.repos.authoring.list(scope, "structure")]);
    // Map parity F: wall, door and window lines are the GM's (shown with "Show wall lines"); players and spectators
    // see the map itself and the fog, never the lines.
    const walls = scope.as !== "gm" ? [] : structures.filter((s) => s.links.some((l) => l.kind === "level" && l.to === id)).flatMap((s) => {
      const f = s.fields as { kind: string; a: Point; b: Point; open?: boolean };
      return f.kind === "wall" || f.kind === "door" || f.kind === "window" ? [{ a: f.a, b: f.b, door: f.kind === "door", open: !!f.open }] : [];
    });
    const lf = (level?.fields ?? {}) as { name?: string; background?: string; pixelsPerFoot?: number | null; illumination?: number };
    // W3b: the level's lighting, drawn on the play map as the editor draws it: each light with its flicker and the area
    // it lights past walls (not the walls themselves, which stay the GM's).
    const stops = blockers(structures.filter((s) => s.links.some((l) => l.kind === "level" && l.to === id)).map((s) => s.fields as never), "light");
    const lights = (await this.repos.authoring.list(scope, "light")).filter((l) => l.links.some((k) => k.kind === "level" && k.to === id)).map((l) => {
      const f = l.fields as { kind: "point" | "cone"; at: Point; radius: number; angle?: number; spread?: number; falloff?: number; colour?: string; on?: boolean };
      const lamp = { kind: f.kind, at: f.at, radius: f.radius, angle: f.angle ?? 0, spread: f.spread ?? 360 };
      return { id: l.id, ...lamp, falloff: f.falloff ?? 8, colour: f.colour ?? "#ffd27f", on: f.on ?? true, effects: effectsFrom(l.fields as never), area: litArea(lamp, stops) };
    });
    // F6P4 (the old play map): the map image and the tiles, drawn under the tokens (a player sees them through the fog).
    const url = async (media: string | undefined) => (media && this.store ? await this.store.viewUrl(mediaKey(scope.worldId, media as never), VIEW_SECONDS) : null);
    const image = level?.links.find((l) => l.kind === "map")?.to;
    const mapUrl = await url(image);
    const map = mapUrl && lf.pixelsPerFoot ? { url: mapUrl, pixelsPerFoot: lf.pixelsPerFoot } : null;
    const tiles = (await Promise.all((await this.repos.authoring.list(scope, "tile")).filter((t) => t.links.some((l) => l.kind === "level" && l.to === id))
      .sort((a, b) => Number((a.fields as { order?: number }).order ?? 0) - Number((b.fields as { order?: number }).order ?? 0))
      .map(async (t) => {
        const f = t.fields as { x: number; y: number; width: number; height: number; rotation?: number };
        const u = await url(t.links.find((l) => l.kind === "image")?.to);
        return u ? [{ url: u, x: f.x, y: f.y, width: f.width, height: f.height, rotation: f.rotation ?? 0 }] : [];
      }))).flat();
    return { ...seen, level: { id, name: String(lf.name ?? ""), background: String(lf.background ?? "#1b2129"), walls, map, tiles, illumination: Number(lf.illumination ?? 1), lights }, holds: await this.holds(scope), offers: await this.offers(scope), pings: await this.pings(scope, id) };
  }

  private async canDeclare(scope: RunScope, me: SeenToken, watching: boolean) {
    if (watching) return { declares: [], ruled: false };
    const system = await systemOf(this.repos, scope), { things, others } = await this.things(this.repos, scope, me.level);
    const declares = system.declarable(things.get(me.id)!, others);
    return { declares: declares.map(({ event, words, asks, problem }) => ({ event, words, problem, asks: asks.map(({ kind: _, ...a }) => a) })), ruled: system.movesThings(declares) };
  }

  /** F6b4b: the pings on a level from the last PING_MS, oldest first. */
  private async pings(scope: RunScope, level: string): Promise<Sight["pings"]> {
    const now = Date.now();
    return (await this.repos.runs.read({ ...scope, as: "gm" } as RunScope)).flatMap((r) => {
      const ago = now - r.recordedAt.getTime();
      const e = r.event;
      return e.type === "Pinged" && e.level === level && ago < PING_MS ? [{ id: e.ping, name: e.name, gm: e.gm, mine: e.by === scope.userId, at: e.at, ago: Math.max(0, ago) }] : [];
    });
  }

  /** F6b4a: the open "Go to …?" offers: the GM's every one; a player's their own character's. */
  private async offers(scope: RunScope): Promise<Sight["offers"]> {
    const all = (await offersOf(this.repos, scope)).map((o) => ({ id: o.offer, token: o.token, name: o.name, to: o.toName, party: o.token.startsWith("party:") }));
    if (scope.as === "gm") return all;
    if (scope.as !== "player") return [];
    const character = (await partyOf(this.repos, scope)).members.find((m) => m.userId === scope.userId)?.character.id;
    return all.filter((o) => o.token === `party:${character}`);
  }

  /** F6b3: the GM's queue of held walks; a player's own hold, without why (it may be a hidden trap). */
  private async holds(scope: RunScope): Promise<Sight["holds"]> {
    const all = await holdsOf(this.repos, scope);
    if (scope.as === "gm") return all.map((h) => ({ id: h.hold, token: h.token, name: h.name, at: h.at, cause: { kind: h.cause.kind, name: h.cause.name } }));
    if (scope.as !== "player") return [];
    const character = (await partyOf(this.repos, scope)).members.find((m) => m.userId === scope.userId)?.character.id;
    return all.filter((h) => h.token === `party:${character}`).map((h) => ({ id: h.hold, token: h.token, name: h.name, at: h.at, cause: null }));
  }

  private async seen(scope: RunScope, watching: string | null = null, actor: Acting | null = null): Promise<Omit<Sight, "level" | "holds" | "offers" | "pings" | "place" | "doing" | "rolls">> {
    const tokens = await tokensOf(this.repos, scope);
    if (scope.as === "gm" && !watching && !actor) return { tokens, sight: null, watching: null, acting: null };
    if (scope.as !== "player" && scope.as !== "gm") return { tokens: tokens.filter((t) => t.from === "party"), sight: null, watching: null, acting: null };
    const character = watching ?? (await partyOf(this.repos, scope)).members.find((m) => m.userId === scope.userId)?.character.id;
    const me = actor ? tokens.find((t) => t.id === actor.token) : character ? tokens.find((t) => t.of.kind === "character" && t.of.id === character) : undefined;
    if (!me) return { tokens: watching ? tokens : [], sight: null, watching: null, acting: null };
    const { walls, sees, ray } = await sightOn(this.repos, scope, me.level, tokens);
    const polygon = visibilityPolygon(me.at, ray, walls);
    const seen = (t: RunToken) => t.id === me.id || (t.level === me.level && sees(me.at, t.at, polygon));
    // F6b2 (bug 48): along the character's last walk, what it saw at each step, so the fog clears only as it gets there.
    const walk = me.walk ? stepsOf(me.walk.path).map((at) => ({ at, polygon: visibilityPolygon(at, ray, walls) })) : null;
    // F6P6 (the old replay, parity 23): another token's walk only along the stretches the character sees, from where it
    // stands or from anywhere along its own last walk; one that walks out of sight is shown until it leaves view.
    // Judged moment by moment, as the old replay: from where the character was when the other token was at each point.
    const viewer = viewerAt(me.walk, me.at, (at) => visibilityPolygon(at, ray, walls));
    const shown = tokens.flatMap((t) => {
      if (t.id === me.id) return [t];
      const end = seen(t);
      if (!t.walk || t.level !== me.level) return end ? [{ ...t, walk: null }] : [];
      const w = t.walk, start = w.startedAt ?? 0;
      const cut = seenStretches(w.path, (p, d) => { const v = viewer(start + (d / w.feetPerSecond) * 1000); return sees(v.from, p, v.polygon); });
      if (!cut) return end ? [{ ...t, walk: null }] : [];
      return [{ ...t, at: end ? t.at : cut.lastSeen, walk: { ...t.walk, path: cut.path, skip: cut.skip, seen: cut.seen, gone: !end } }];
    });
    // F6P5: the player's own speeds, for the Move and Run tiles ("No running speed").
    const speeds = watching || actor?.how === "watching" ? null : await speedsOf(this.repos, scope, me).then(({ walking, running }) => ({ walking, running }));
    // What this token's player can declare in the world's own system, and whether its rules are how it moves.
    const can = await this.canDeclare(scope, me, !speeds);
    return { tokens: shown, sight: { token: me.id, level: me.level, at: me.at, polygon, walk, speeds, ...can }, watching: watching ? me.name : null, acting: actor };
  }
}

/** The run as it will be once these are recorded: what reads the log finds them after what's in it. */
function withAhead(repos: Repos, events: RunEvent[]): Repos {
  const read: Repos["runs"]["read"] = async (...args) => {
    const had = await repos.runs.read(...args), last = had.at(-1)?.position ?? 0;
    return [...had, ...events.map((event, i) => ({ ...had.at(-1)!, event, position: last + i + 1, recordedAt: new Date() }))];
  };
  return { ...repos, runs: new Proxy(repos.runs, { get: (of, key) => {
    const v = key === "read" ? read : Reflect.get(of, key);
    return typeof v === "function" ? v.bind(of) : v;
  } }) };
}

/** A level's sight rules (E6): its walls and closed doors, and whether a spot is seen from another (in line, and lit). */
async function sightOn(repos: Repos, scope: RunScope, levelId: string, tokens: { level: string; at: Point }[] = []) {
  const on = <T extends { links: { kind: string; to: unknown }[] }>(x: T) => x.links.some((l) => l.kind === "level" && l.to === levelId);
  const [structures, lights, level] = await Promise.all([
    repos.authoring.list(scope, "structure"), repos.authoring.list(scope, "light"), repos.authoring.get(scope, "level", levelId as never),
  ]);
  const walls: Segment[] = structures.filter(on).flatMap((s) => {
    const f = s.fields as { kind: string; a: Point; b: Point; open?: boolean };
    return f.kind === "wall" || (f.kind === "door" && !f.open) ? [{ a: f.a, b: f.b }] : [];
  });
  // W3b (Loren, 2026-12-22: "agreed"): a flickering light as it is at the start of this 250 ms step, the same moment
  // every viewer's map draws: off reveals nothing, and a dim one reaches less far.
  const moment = sightMoment(Date.now());
  const lit: Light[] = lights.filter(on).map((l) => {
    const f = l.fields as { kind: string; at: Point; radius: number; angle?: number; spread?: number; on?: boolean; colour?: string };
    const now = lightNow({ id: l.id, colour: f.colour ?? "#ffd27f", effects: effectsFrom(l.fields as never) }, moment);
    return { kind: f.kind, x: f.at.x, y: f.at.y, radius: f.radius * now.reach, angle: f.angle ?? 0, spread: f.spread ?? 360, on: (f.on ?? true) && now.on };
  });
  const illumination = Number((level?.fields as { illumination?: number } | undefined)?.illumination ?? 1);
  // SYS3: no sight limit: rays reach the map's far corner, and walls, doors and light do the rest.
  const ray = rayFeet((level?.fields as { mapFeet?: { width: number; height: number } | null } | undefined)?.mapFeet ?? null,
    [...walls.flatMap((w) => [w.a, w.b]), ...lit.map((l) => ({ x: l.x, y: l.y })), ...tokens.filter((t) => t.level === levelId).map((t) => t.at)]);
  const sees = (from: Point, at: Point, polygon = visibilityPolygon(from, ray, walls)) => insidePolygon(at, polygon) && litAt(at, illumination, lit, walls);
  return { walls, sees, ray, structures: structures.filter(on) };
}

/**
 * SYS3 (Loren, 2026-12-20: no sight limit, the rays as long as the map): how far sight rays reach on a level, in feet.
 * To the far corner of its map, its size as the level editor saved it with the scale. A level not saved since has
 * none: then past everything on it (walls, lights, tokens) and the 100 ft square a level with no image draws.
 */
export function rayFeet(mapFeet: { width: number; height: number } | null, on: Point[]): number {
  if (mapFeet) return Math.hypot(mapFeet.width, mapFeet.height);
  const xs = [0, 100, ...on.map((p) => p.x)], ys = [0, 100, ...on.map((p) => p.y)];
  return Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
}

/** What was chosen from what they have, to know it by once it's somewhere else. */
const heldOf = (what: Declarable, given: Given, carried: Record<string, unknown>) => {
  const mine = what.asks.filter((a) => { const g = given[a.name]; return a.kind === "thing" && typeof g === "object" && "option" in g && g.option.startsWith("["); });
  return mine.length ? { held: Object.fromEntries(mine.map((a) => [a.name, copyOf(carried[a.name])])) } : {};
};
const middleOf = (a: TrapArea): Point => (a.shape === "circle" ? { x: a.x, y: a.y } : a.shape === "rect" ? { x: a.x + a.w / 2, y: a.y + a.h / 2 } : { x: (a.x1 + a.x2) / 2, y: (a.y1 + a.y2) / 2 });
/** A stored area as the engine's zones have it: both in feet, at the size drawn (G1); a thing at a spot has none. */
function areaOf(shape: { kind: string; at?: Point; radius?: number; a?: Point; b?: Point } | undefined): TrapArea | null {
  if (shape?.kind === "circle" && shape.at && shape.radius) return { shape: "circle", x: shape.at.x, y: shape.at.y, r: shape.radius };
  if ((shape?.kind === "rect" || shape?.kind === "line") && shape.a && shape.b) {
    const { a, b } = shape;
    return shape.kind === "line" ? { shape: "line", x1: a.x, y1: a.y, x2: b.x, y2: b.y }
      : { shape: "rect", x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
  }
  return null;
}
const WHO = { everyone: "", players: "party", creatures: "hostile" } as const;

/**
 * F6b3: where a token's walk is first cut short (engine walkStops.ts): a trigger or hazard on its level that goes off
 * on someone coming in (who it's for; once, by the walks it has held already), a level link it reaches, or, for a
 * party token, a creature coming into view. Null when nothing does.
 */
type WentOff = { zone: Cause & { kind: "trigger" | "hazard"; id: string }; when: "enter" | "end-move" };
async function stopOf(repos: Repos, scope: RunScope, token: SeenToken, path: Point[], part: Part = "whole"): Promise<{ at: Point; done: Point[]; cause: Cause | null; leadsTo: string | null; wentOff: WentOff[] } | null> {
  const system = await systemOf(repos, scope);
  const [tokens, events, triggers, hazards, levels, sight] = await Promise.all([
    tokensOf(repos, scope), repos.runs.read({ ...scope, as: "gm" } as RunScope),
    repos.authoring.list(scope, "trigger"), repos.authoring.list(scope, "hazard"), repos.authoring.list(scope, "level"), sightOn(repos, scope, token.level, await tokensOf(repos, scope)),
  ]);
  const index = new Map(tokens.map((t, i) => [t.id, i + 1]));
  const firedFor = (id: string) => events.flatMap((r) => ((r.event.type === "WalkHeld" && r.event.cause.id === id) || (r.event.type === "WentOff" && r.event.zone.id === id) ? [index.get(r.event.token) ?? 0] : []));
  // Those the system has an entity for do only what its rules say.
  const ruled = (of: "hazard" | "trigger") => !!system.area({ id: "", name: "", at: { x: 0, y: 0 }, of });
  const onLevel = (x: { links: { kind: string; to: unknown }[] }) => x.links.some((l) => l.kind === "level" && l.to === token.level);
  type Z = Zone & { cause: Cause; stops: boolean };
  const zones: Z[] = [
    ...(ruled("trigger") ? [] : triggers).filter(onLevel).map((t) => ({ t, f: t.fields as unknown as { name?: string; shape?: Parameters<typeof areaOf>[0]; fires?: string[]; whom?: keyof typeof WHO; once?: boolean; steps?: { do: string }[] }, kind: "trigger" as const })),
    ...(ruled("hazard") ? [] : hazards).filter(onLevel).map((t) => ({ t, f: t.fields as unknown as { name?: string; shape?: Parameters<typeof areaOf>[0]; catches?: string[]; whom?: keyof typeof WHO; once?: boolean; stops?: boolean }, kind: "hazard" as const })),
  ].flatMap(({ t, f, kind }) => {
    // F6P6 (the old play/walk.ts): a trigger stops the walk only with a Stop step, a hazard only when set to stop.
    const stops = system.zoneStops(kind, f); // SYS3: the system says what holds a walk
    const area = areaOf(f.shape);
    const when = kind === "trigger" ? (f as { fires?: string[] }).fires ?? ["enter"] : (f as { catches?: string[] }).catches ?? ["enter"];
    const once = system.zoneOnce(kind, f);
    const firesWhen = [...(when.includes("enter") && part !== "end" ? ["enter" as const] : []), ...(when.includes("end-move") && part !== "on the way" ? ["end" as const] : [])];
    return area ? [{ area, firesWhen, who: WHO[f.whom ?? "everyone"] ?? "", often: once ? "once" as const : "always" as const,
      firedFor: firedFor(t.id), cause: { kind, id: t.id as string, name: String(f.name || "with no name") }, stops }] : [];
  });
  const levelName = new Map(levels.map((l) => [l.id as string, String((l.fields as { name?: string }).name ?? "")]));
  const links: (LevelLink & { cause: Cause; leadsTo: string })[] = sight.structures.flatMap((s, i) => {
    const f = s.fields as { kind: string; a: Point; b: Point };
    const to = s.links.find((l) => l.kind === "leads-to")?.to as string | undefined;
    if (f.kind !== "link" || !to) return [];
    // G1: the rectangle as drawn, in feet; a link narrower than 5 ft is that narrow ("that's on the map image, not the engine").
    return [{ id: i, kind: "staircase", x1: Math.min(f.a.x, f.b.x), y1: Math.min(f.a.y, f.b.y), x2: Math.max(f.a.x, f.b.x), y2: Math.max(f.a.y, f.b.y), targetLevelId: 0,
      cause: { kind: "link", id: s.id as string, name: levelName.get(to) || "another level" }, leadsTo: to }];
  });
  const others = tokens.filter((t) => t.id !== token.id && t.level === token.level && t.from !== "party");
  const sees = token.from === "party" ? (at: Point) => { const p = visibilityPolygon(at, sight.ray, sight.walls); return others.filter((t) => sight.sees(at, t.at, p)).map((t) => t.name); } : undefined;
  const me = index.get(token.id) ?? 0, side = token.from === "party" ? "party" as const : "hostile" as const;
  const stop = firstStop(path, { zones: zones.filter((z) => z.stops), links, token: me, side, sees });
  // F6P6: the others go off as the walk passes (up to where it stops), and, where it ends, those for ending a move there.
  const asOff = (z: Z, when: WentOff["when"]): WentOff => ({ zone: z.cause as WentOff["zone"], when });
  const wentOff: WentOff[] = passedBy(stop ? stop.done : path, zones.filter((z) => !z.stops), me, side).map((z) => asOff(z, "enter"));
  if (!stop) {
    const end = path[path.length - 1]!;
    const gone = new Set<string | null>(wentOff.map((w) => w.zone.id));
    for (const z of firedWhereStanding(zones.filter((x) => !gone.has(x.cause.id)), me, side, end, "end")) wentOff.push(asOff(z, "end-move"));
  }
  if (!stop) return wentOff.length ? { at: path[path.length - 1]!, done: path, cause: null, leadsTo: null, wentOff } : null;
  const link = stop.cause.kind === "link" ? stop.cause.link as LevelLink & { cause: Cause; leadsTo: string } : null;
  const cause: Cause = stop.cause.kind === "zone" ? stop.cause.zone.cause : stop.cause.kind === "link" ? link!.cause : { kind: "seen", id: null, name: stop.cause.who.join(" and ") };
  return { at: stop.at, done: stop.done, cause, leadsTo: link?.leadsTo ?? null, wentOff };
}

/**
 * F6P6: the stretches of a walk (feet) a viewer sees, checked every 2.5 ft: the path cut to the first and last seen
 * points, the feet walked before it (`skip`), the seen stretches along the cut path (null when all of it is seen), and
 * where it was last seen. Null when none of it is.
 */
export function seenStretches(path: Point[], inView: (p: Point, feet: number) => boolean): { path: Point[]; skip: number; seen: [number, number][] | null; lastSeen: Point } | null {
  const pts: { d: number; p: Point }[] = [{ d: 0, p: path[0]! }];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!, len = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(len / 2.5));
    for (let k = 1; k <= n; k++) pts.push({ d: total + (len * k) / n, p: { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n } });
    total += len;
  }
  const flags = pts.map((x) => inView(x.p, x.d));
  if (!flags.some(Boolean)) return null;
  if (flags.every(Boolean)) return { path, skip: 0, seen: null, lastSeen: path[path.length - 1]! };
  const first = flags.indexOf(true), last = flags.lastIndexOf(true);
  const skip = pts[first]!.d;
  const ranges: [number, number][] = [];
  for (let i = first; i <= last; i++) {
    if (!flags[i]) continue;
    const r = ranges[ranges.length - 1];
    if (r && flags[i - 1]) r[1] = pts[i]!.d - skip;
    else ranges.push([pts[i]!.d - skip, pts[i]!.d - skip]);
  }
  const cut = pts.slice(first, last + 1).map((x) => x.p);
  return { path: cut.length > 1 ? cut : [cut[0]!, cut[0]!], skip, seen: ranges, lastSeen: pts[last]!.p };
}

/**
 * F6P6: where a viewer was at a moment (ms), and what they saw from there: before their last walk began, its start;
 * during it, the point it had reached (to the nearest 5 ft); after it, where they stand. Views are worked out once each.
 */
export function viewerAt(walk: { path: Point[]; feetPerSecond: number; startedAt?: number } | null, at: Point, view: (p: Point) => Point[]): (ms: number) => { from: Point; polygon: Point[] } {
  const cache = new Map<string, { from: Point; polygon: Point[] }>();
  const of = (p: Point) => { const k = `${p.x},${p.y}`; let v = cache.get(k); if (!v) cache.set(k, (v = { from: p, polygon: view(p) })); return v; };
  if (!walk || walk.path.length < 2 || walk.startedAt === undefined) return () => of(at);
  const legs = walk.path.slice(1).map((p, i) => ({ a: walk.path[i]!, b: p, len: Math.hypot(p.x - walk.path[i]!.x, p.y - walk.path[i]!.y) }));
  const total = legs.reduce((n, l) => n + l.len, 0);
  return (ms) => {
    const d = ((ms - walk.startedAt!) / 1000) * walk.feetPerSecond;
    if (d <= 0) return of(walk.path[0]!);
    if (d >= total) return of(at);
    let left = Math.round(d / 5) * 5;
    for (const l of legs) {
      if (left <= l.len) { const k = l.len ? left / l.len : 0; return of({ x: l.a.x + (l.b.x - l.a.x) * k, y: l.a.y + (l.b.y - l.a.y) * k }); }
      left -= l.len;
    }
    return of(at);
  };
}

/** F6P7: where a walk was one check (2.5 ft) before it stopped: outside the level link it stopped on. */
export function backFrom(done: Point[]): Point {
  let left = 2.5;
  for (let i = done.length - 1; i > 0; i--) {
    const a = done[i - 1]!, b = done[i]!, len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len >= left) { const k = (len - left) / len; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }; }
    left -= len;
  }
  return done[0]!;
}

/** F6P6: the zones a walk comes into along `path` (feet), each once, checked every 2.5 ft as firstStop does. */
function passedBy<Z extends Zone>(path: Point[], zones: Z[], token: number, side: "party" | "hostile"): Z[] {
  const out: Z[] = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!;
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2.5));
    let from = a;
    for (let k = 1; k <= n; k++) {
      const to = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n };
      for (const z of firedByStep(zones.filter((x) => !out.includes(x)), token, side, from, to)) out.push(z);
      from = to;
    }
  }
  return out;
}

/** The level's walls and closed doors (what blocks sight and walking), in feet. */

/** F6P5: the old app's walking refusals (play/actions.ts); the ones about speed are the system's own words. */
export const WALK_WORDS = {
  noSession: "Only during a session", notOnMap: "You're not on the map yet", unseen: "You haven't seen that spot",
  noRoute: "You can't get there",
} as const;

/**
 * F6P5: what stops walking on a level (the old movementBlockers and blockersFor): walls, closed doors and windows (which
 * let sight through, not people), and the edges of terrain and of hazards that start active marked Impassable, or Deep
 * for someone who can't swim. Dormant hazards set off, and hazards switched in play, come with F6d and F6e.
 */
export async function walkBlockersOn(repos: Repos, scope: RunScope, level: string, walker: Record<string, number> | boolean): Promise<Segment[]> {
  // The walker's speeds (true / false: whether it swims, and walks).
  const speeds = typeof walker === "boolean" ? { walking: 5, running: 10, swimming: walker ? 5 : 0 } : walker;
  const onLevel = (f: { links: { kind: string; to: string }[] }) => f.links.some((l) => l.kind === "level" && l.to === level);
  const [structures, terrain, hazards] = await Promise.all([repos.authoring.list(scope, "structure"), repos.authoring.list(scope, "terrain"), repos.authoring.list(scope, "hazard")]);
  const lines = structures.filter(onLevel).flatMap((s) => {
    const f = s.fields as { kind: string; a: Point; b: Point; open?: boolean };
    return f.kind === "wall" || f.kind === "window" || (f.kind === "door" && !f.open) ? [{ a: f.a, b: f.b }] : [];
  });
  const system = await systemOf(repos, scope);
  const blocks = (traits: string[] | undefined) => system.blocksWalking(traits, speeds); // SYS3: the system's terrain rules
  const areas = [
    ...terrain.filter(onLevel).map((t) => t.fields as { shape?: Shape; traits?: string[] }),
    ...hazards.filter(onLevel).map((h) => h.fields as { shape?: Shape; traits?: string[]; start?: string }).filter((h) => (h.start ?? "active") === "active"),
  ].filter((a) => blocks(a.traits));
  return [...lines, ...areas.flatMap((a) => edgesOf(a.shape))];
}
type Shape = { kind: string; at?: Point; radius?: number; a?: Point; b?: Point };
/** An area's outline in feet, as walls for walking (a circle as 24 sides; a thing at a spot has none). */
export function edgesOf(shape: Shape | undefined): Segment[] {
  if (!shape) return [];
  if (shape.kind === "line" && shape.a && shape.b) return [{ a: shape.a, b: shape.b }];
  let pts: Point[] = [];
  if (shape.kind === "rect" && shape.a && shape.b) {
    const { a, b } = shape;
    pts = [{ x: a.x, y: a.y }, { x: b.x, y: a.y }, { x: b.x, y: b.y }, { x: a.x, y: b.y }];
  } else if (shape.kind === "circle" && shape.at && shape.radius) {
    const { at, radius } = shape;
    pts = Array.from({ length: 24 }, (_, i) => ({ x: at.x + radius * Math.cos((i * Math.PI) / 12), y: at.y + radius * Math.sin((i * Math.PI) / 12) }));
  }
  return pts.map((a, i) => ({ a, b: pts[(i + 1) % pts.length]! }));
}

/** F6P5: a token's speeds in ft/s, from its creature (a character's through its creature); none set: walking 5, running 10. */
export async function speedsOf(repos: Repos, scope: RunScope, t: RunToken): Promise<{ walking: number; running: number; swimming: number }> {
  let creature = t.of.kind === "character" ? null : t.of.id;
  if (t.of.kind === "character") creature = ((await repos.authoring.get(scope, "character", t.of.id as never))?.links.find((l) => l.kind === "creature")?.to as string | undefined) ?? null;
  const c = creature ? await repos.authoring.get(scope, "creature", creature as never) : null;
  return (await systemOf(repos, scope)).speeds((c?.fields as { movement?: unknown } | undefined)?.movement); // SYS3: the system's speeds
}

/** How fast a token walks, in ft/s: its creature's (a character's through its creature), else 5 ft/s. */
export async function walkingPace(repos: Repos, scope: RunScope, t: RunToken): Promise<number> {
  let creature = t.of.kind === "creature" ? t.of.id : null;
  if (t.of.kind === "character") creature = ((await repos.authoring.get(scope, "character", t.of.id as never))?.links.find((l) => l.kind === "creature")?.to as string | undefined) ?? null;
  const c = creature ? await repos.authoring.get(scope, "creature", creature as never) : null;
  return (await systemOf(repos, scope)).walkingPace((c?.fields as { movement?: unknown } | undefined)?.movement); // SYS3
}

/** Points every 5 ft along a route (at most 24, ending where it stops), for what's seen on the way. */
export function stepsOf(path: Point[]): Point[] {
  const legs = path.slice(1).map((p, i) => ({ a: path[i]!, b: p, len: Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y) }));
  const total = legs.reduce((n, l) => n + l.len, 0);
  const n = Math.min(24, Math.max(1, Math.ceil(total / 5)));
  const out: Point[] = [];
  for (let k = 1; k <= n; k++) {
    let d = (total * k) / n;
    const leg = legs.find((l) => (d <= l.len + 1e-9 ? true : ((d -= l.len), false)))!;
    const f = leg.len ? Math.min(1, d / leg.len) : 1;
    out.push({ x: leg.a.x + (leg.b.x - leg.a.x) * f, y: leg.a.y + (leg.b.y - leg.a.y) * f });
  }
  return out;
}
