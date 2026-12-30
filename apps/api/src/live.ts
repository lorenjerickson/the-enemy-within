import { Body, Controller, Get, HttpCode, Inject, Post, Query, Req } from "@nestjs/common";
import { GiveCommand, type LiveView } from "@wanderlust/contracts";
import type { RunEvent } from "@wanderlust/engine/run";
import { nameMade, startWorld } from "./worlds.start.ts";
import { callIt, carries, commandsFor, difference, given as giving, holds, Live, named, reached, snapshot, valuesOf, whatIs } from "@wanderlust/engine/system/live";
import { giveApp } from "@wanderlust/engine/system/held-conditions";
import { type BuiltIn, builtIn, joinedEvent } from "@wanderlust/engine/system/platform";
import { markHeld, setValue, whereHeld, type Thing } from "@wanderlust/engine/system/on-the-map";
import { newId, refused, type RunScope } from "@wanderlust/services";
import { POSITION } from "@wanderlust/engine/system/kinds";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { REPOS, type Repos } from "./deps.ts";
import { keptOut, partyOf } from "./f3c.players.ts";
import { heldIn, systemIn } from "./world-holds.ts";
import { tokensOf } from "./f6b.tokens.ts";
import type { Wait } from "./f6b.waits.ts";
import { membersOf } from "./f6e.encounter.ts";
import { RunsGateway } from "./runs.gateway.ts";
import { RUN_QUEUE, RunQueue } from "./runs.queue.ts";
import { systemOf } from "./system.ts";

/**
 * The campaign instance and everything it leads to, while it's played, and the commands people give. The app fills in who
 * and what it knows of itself (the world, the campaign, who the GM and the players are); all else is the system's, and
 * what its commands made of it is in the run's log.
 */
const COMMAND_WORDS = { gone: "That isn't there any more.", none: "There's no such command for that.", missing: (what: string) => `Choose ${what.toLowerCase()} first.`,
  noSession: "Wait for the GM to start the session.", leftOut: "The GM has left you out of this session.", map: "A command can't move a token, interrupt an action or set who goes first yet." };
const playerId = (user: string) => "player:" + user;

/** Everything there is now. `skip`: what the app fills in, which isn't kept. */
export async function stateOf(repos: Repos, scope: RunScope) {
  const system = await systemIn(repos, scope), { bundle } = system, tokens = new Map<string, Thing>(), skip: Record<string, string[]> = {}, roots: Thing[] = [];
  for (const t of [...await membersOf(repos, scope), ...await tokensOf(repos, scope)]) tokens.set(t.id, system.thing(t));
  const diagram = (bundle as { diagram?: { cards: object[] } }).diagram;
  /** One of the app's own, with what it knows of it. */
  const root = (is: BuiltIn | "player", id: string, name: string, fields: Record<string, unknown>): Thing | undefined => {
    const entity = builtIn(diagram, is);
    if (!entity) return undefined;
    const thing = named({ ...system.starts(entity.id), $is: entity.id, name } as Thing, id), filled = Object.entries(fields).filter(([k, v]) => v && entity.fills.includes(k));
    Object.assign(thing, Object.fromEntries(filled)); skip[id] = filled.map(([k]) => k); roots.push(thing);
    return thing;
  };
  const [world, campaign, party] = await Promise.all([repos.scopes.world(scope), repos.scopes.campaign(scope), partyOf(repos, scope)]);
  // The campaign as it was published for this run, with the version of the world it was made on: not what either has become since.
  const held = await heldIn(repos, { ...scope, as: "gm" } as RunScope);
  const gmName = (await repos.accounts.byId(world.gmUserId))?.name ?? "The GM", players = new Map<string, Thing>();
  // The world and everyone in it: started again each time, before what the run's log says.
  const rest = party.members.filter((m) => m.userId !== world.gmUserId).map((m) => ({ id: m.userId, name: m.player })), started = startWorld(system, world.name, { id: world.gmUserId, name: gmName }, rest, held, campaign.name);
  roots.push(...(started.world ? [started.world] : []), ...(started.campaign ? [started.campaign] : []), ...started.users.values());
  for (const [id, u] of started.users) players.set(id, u);
  // A system from before may have its own Player beside User, that the app still fills in.
  const old = builtIn(diagram, "player"), both = old && old.id !== builtIn(diagram, "user")?.id, person = (u: { id: string; name: string }) => (both ? root("player", playerId(u.id), u.name, { name: u.name }) : players.get(u.id));
  const gm = person({ id: world.gmUserId, name: gmName }), others = rest.flatMap((u) => person(u) ?? []);
  if (started.campaign) skip.campaign = ["world"];
  const c = started.campaign ?? root("campaign", "campaign", campaign.name, { name: campaign.name, world: started.world }), joins = joinedEvent(diagram), problems = started.problem ? [started.problem] : [];
  const called = (await repos.scopes.runs(await repos.scopes.prove(scope.userId, { worldId: scope.worldId, campaignId: scope.campaignId }, scope.as))).find((r) => r.id === scope.runId)?.name ?? campaign.name;
  const played = root("run", "instance", called, { campaign: c, gm, players: others }), apart = new Set<unknown>();
  if (played) {
    // A character is in the run from when they join it, before the GM has put them on the map.
    for (const { character: x } of party.members) if (!tokens.has("party:" + x.id)) { const t = system.thing({ id: "party:" + x.id, name: x.name, at: { x: 0, y: 0 }, of: { kind: "character" } }); if (!t.$is) continue; delete t.$at; delete t[POSITION]; tokens.set("party:" + x.id, t); }
  }
  // What the world's conditions ask about the campaign and the run is known now that they're there.
  giveApp(reached([...(started.world ? [started.world] : []), ...(c ? [c] : [])]), { campaign: c, run: played });
  // What a command on the game itself is given to: the run, or the world when there's no run in the system yet.
  const instance = played ?? started.world;
  for (const r of roots) apart.add(r);
  const live = new Live(tokens, roots);
  const log = await repos.runs.read({ ...scope, as: "gm" } as RunScope), lastJoined = new Map(log.flatMap((r) => (r.event.type === "RunJoined" ? [[r.event.character, r] as const] : [])));
  for (const r of log) {
    const e = r.event;
    if (e.type === "ValueSet" && tokens.has(e.token)) setValue(tokens.get(e.token)!, e.path, e.value, e.to);
    else if (e.type === "ThingSet" && tokens.has(e.token)) setValue(tokens.get(e.token)!, e.path, e.value, live.open(e.to));
    else if (e.type === "StateSet") live.apply(e);
    // Whoever is in the run now joined it here: worked out again each time, like the world's own start.
    else if (e.type === "RunJoined" && played && joins && lastJoined.get(e.character) === r && party.members.some((m) => m.character.id === e.character)) {
      const who = tokens.get("party:" + e.character) ?? ({} as Thing), from = [...roots, ...tokens.values()], known = new Set(reached(from)), undo = asWas(from);
      for (const t of tokens.values()) markHeld(t, apart);
      const problem = system.characterJoined(joins, played, who);
      if (problem) { undo(); problems.push(`${e.name} joined, but the rules couldn't finish: ${problem}`); }
      else { nameMade(from, known, `joined:${e.character}:`); live.learn(from); }
    }
  }
  for (const t of tokens.values()) markHeld(t, apart);
  /** All of it, the campaign instance first. */
  const all = () => reached([...(instance ? [instance] : []), ...roots, ...tokens.values()]);
  return { system, bundle, problems, instance, world: started.world, players, tokens, party, all, get: (id: string) => all().find((t) => t.$id === id || t.$token === id), keep: () => snapshot(all(), skip) };
}
/** Keeps how all of it is now, to put it back. */
function asWas(from: Thing[]): () => void {
  const was = new Map<object, [string, unknown][]>(), todo: unknown[] = [...from];
  while (todo.length) { const v = todo.pop(); if (!v || typeof v !== "object" || was.has(v)) continue; was.set(v, Object.entries(v)); todo.push(...Object.values(v)); }
  return () => { for (const [v, had] of was) { if (Array.isArray(v)) v.length = 0; else for (const k of Object.keys(v)) delete (v as Record<string, unknown>)[k]; Object.assign(v, Object.fromEntries(had)); } };
}
type State = Awaited<ReturnType<typeof stateOf>>;

/** What a player can see and choose of it: the campaign instance's commands, themselves, what they hold, and their token. */
function theirs(s: State, user: string): Thing[] {
  const me = s.players.get(user), character = s.party.members.find((m) => m.userId === user)?.character.id, mine = [...s.tokens.values()].filter((t) => character && t.$token === "party:" + character);
  return [...new Set([...(me ? [me, ...s.all().filter((t) => holds(me, t))] : []), ...mine])];
}
/** Who makes a roll for this: the player it is, whose it is, or the GM. */
function roller(s: State, who: unknown): { token: string | null; player?: string; name: string } {
  const t = who as Thing | null, whose = t && whereHeld(t)?.token, token = whose && s.tokens.get(whose);
  // One who isn't on the map yet is known by whose character it is.
  if (token) return { token: whose, ...(token.$at ? {} : { player: s.party.members.find((m) => "party:" + m.character.id === whose)?.userId }), name: callIt(s.bundle, token) };
  const user = t && [...s.players].find(([, p]) => p === t || (s.party.members.some((m) => s.players.get(m.userId) === p) && holds(p, t)))?.[0];
  return { token: null, ...(user ? { player: user } : {}), name: t ? callIt(s.bundle, t) : "GM" };
}

/** What the log has only when something is no longer as it was: a value, where someone is, or who's there. */
const CHANGES = new Set<RunEvent["type"]>(["ValueSet", "ThingSet", "StateSet", "TokenMoved", "TokensPlaced", "LevelLinkTaken", "RunJoined", "RunLeft"]);
/** How many times over what follows from a change may change something again. */
const ROUNDS = 50;
/** What the run's rules make of something having changed, and of what that changes, until nothing does. */
async function whatFollows(repos: Repos, scope: RunScope): Promise<RunEvent[]> {
  const system = await systemOf(repos, scope);
  if (!system.hearsChange()) return [];
  const s = await stateOf(repos, scope), first = s.keep(), words: string[] = [], say = (words: string): RunEvent => ({ type: "RuleSaid", id: "instance", what: "changed", words });
  if (!s.instance) return [];
  for (let n = 0, was = first; n < ROUNDS; n++) {
    const heard = system.stateChanged(s.instance, s.all());
    if ("problem" in heard) return [say(`Something changed, but the rules couldn't finish: ${heard.problem}`)];
    words.push(...heard.words);
    const now = s.keep();
    if (!difference(was, now)) { const change = difference(first, now); return [...words.map(say), ...(change ? [{ type: "StateSet" as const, by: scope.userId, ...change }] : [])]; }
    was = now;
  }
  return [say("Something changed, and the rules that heard it kept changing things and never finished, so none of what they did was kept.")];
}

type Asked = { command: string; on: string; by: string; given: Record<string, unknown> };
/** What a command leads to, for the log. `again`: what it waited with, once those rolls are in. */
async function carryOut(repos: Repos, scope: RunScope, ask: Asked, again?: Wait): Promise<RunEvent[] | { refused: string }> {
  const s = await stateOf(repos, scope), on = s.get(ask.on), me = s.players.get(ask.by) ?? null;
  if (!on) return { refused: COMMAND_WORDS.gone };
  const [id, command] = commandsFor(s.bundle, on).find(([k]) => k === ask.command) ?? [];
  if (!id || !command) return { refused: COMMAND_WORDS.none };
  const things = s.all(), got = giving(s.bundle, command, carries(s.bundle, command, things), ask.given, things);
  if ("missing" in got) return { refused: COMMAND_WORDS.missing(got.missing) };
  const before = s.keep(), came = again ? { ...again.thrown, ...Object.fromEntries(again.rolls.map((x) => [x.key, x.answer!])) } : {};
  const run = s.system.command(id, on, me, got.with, came);
  if (run.endless) console.warn(`[rules] ${run.refused}`);
  if (run.refused !== undefined) return { refused: run.refused };
  if (run.awaits) {
    const wait = again?.wait ?? newId();
    return [{ type: "RuleWaits", wait, behind: 0, why: { of: "command", ...ask }, thrown: { ...again?.thrown, ...run.thrown } },
      ...run.awaits.map((a): RunEvent => ({ type: "RuleRollAsked", request: newId(), wait, key: a.key, ...roller(s, a.who), label: a.label, formula: a.formula }))];
  }
  if (run.events!.some((e) => ["MoveAsked", "InterruptAsked", "OrderAsked"].includes(e.type))) return { refused: COMMAND_WORDS.map };
  const change = difference(before, s.keep()), say = (words: string): RunEvent => ({ type: "RuleSaid", id: ask.on, what: id, words });
  return [say(`${me ? callIt(s.bundle, me) : s.party.members.find((m) => m.userId === ask.by)?.player ?? "The GM"}: ${command.name}${on === s.instance ? "" : ` · ${callIt(s.bundle, on)}`}${got.words.length ? ` (${got.words.join("; ")})` : ""}.`), ...run.words!.map(say), ...(change ? [{ type: "StateSet" as const, by: ask.by, ...change }] : [])];
}
/** A command whose rolls are all in: worked out from how things are now, or refused by then. */
export async function finishCommand(repos: Repos, scope: RunScope, wait: Wait): Promise<RunEvent[]> {
  if (wait.why.of !== "command") return [];
  const { of: _, ...ask } = wait.why, got = await carryOut(repos, scope, ask, wait), over: RunEvent = { type: "RuleWaitOver", wait: wait.wait };
  if ("refused" in got) return [over, { type: "RuleSaid", id: ask.on, what: ask.command, words: got.refused }];
  return got[0]?.type === "RuleWaits" ? got : [over, ...got];
}

@Controller("worlds/:w/campaigns/:c/runs/:r/live")
export class LiveController {
  constructor(@Inject(REPOS) private readonly repos: Repos, @Inject(RUN_QUEUE) private readonly queue: RunQueue, @Inject(RunsGateway) private readonly gateway: RunsGateway) {
    gateway.heard = (by, done) => { if (!done.repeated && !this.heard.has(done) && done.events.some((r) => CHANGES.has(r.event.type))) this.changed(by); };
  }

  /** The runs whose rules are about to hear that something changed: once for all that did by then. */
  private readonly telling = new Set<string>();
  /** What followed from a change: its rules have heard of it already. */
  private readonly heard = new WeakSet<object>();
  private changed(by: RunScope) {
    if (this.telling.has(by.runId)) return;
    this.telling.add(by.runId);
    this.queue.after(by.runId, "a change", async () => {
      this.telling.delete(by.runId);
      const { gmUserId } = await this.repos.scopes.world(by), gm = by.as === "gm" ? by : await this.repos.scopes.prove(gmUserId, { worldId: by.worldId, campaignId: by.campaignId, runId: by.runId }, "gm");
      const events = await whatFollows(this.repos, gm);
      if (!events.length) return;
      const { position } = await this.repos.runs.current(gm), done = await this.repos.runs.append(gm, { idempotencyKey: newId(), expectedPosition: position, decide: () => ({ ok: true, events }) });
      this.heard.add(done);
      await this.gateway.published(gm, done);
    }).catch((e: unknown) => { this.telling.delete(by.runId); console.error("[rules] what followed from a change wasn't kept", e); });
  }

  @Get()
  @Needs({ as: "viewer" })
  async look(@Req() req: unknown, @Query("playing") playing?: string): Promise<LiveView> { return this.view(await this.who(req, playing)); }

  /** Someone gives a command: what it leads to happens, all of it or none. */
  @Post("command")
  @HttpCode(200)
  @Needs({ as: "viewer" })
  async give(@Req() req: unknown, @Body() body: unknown, @Query("playing") playing?: string): Promise<LiveView> {
    const at = await this.who(req, playing), { scope, user, gm } = at, ask = GiveCommand.parse(body);
    if (scope.as !== "gm" && scope.as !== "player") throw refused("watching", "You're watching this one.");
    await this.queue.run(scope.runId, scope.userId, "a command", async () => {
      const { state, position } = await this.repos.runs.current(gm);
      if ((state as { status: string }).status !== "in-session") throw refused("no-session", COMMAND_WORDS.noSession);
      if (scope.as === "player" && (await keptOut(this.repos, scope))) throw refused("kept-out", COMMAND_WORDS.leftOut);
      const s = await stateOf(this.repos, gm), on = s.get(ask.on), may = at.as === "gm" || on === s.instance || on === s.world || (!!on && theirs(s, user).includes(on));
      if (!on || !may) throw refused("not-yours", COMMAND_WORDS.gone);
      const events = await carryOut(this.repos, gm, { ...ask, by: user });
      if ("refused" in events) throw refused("rule", events.refused);
      await this.gateway.published(gm, await this.repos.runs.append(gm, { idempotencyKey: newId(), expectedPosition: position, decide: () => ({ ok: true, events }) }));
    });
    await this.queue.settled(scope.runId);
    return this.view(at);
  }

  private async view({ scope, user, gm, as }: Who): Promise<LiveView> {
    const s = await stateOf(this.repos, gm), all = s.all(), mine = as === "gm" ? all : theirs(s, user), me = s.players.get(user) ?? null, can = scope.as === "gm" || scope.as === "player";
    // With no entity for the game itself, there's only what can be given a command.
    const shown = s.instance ? [s.instance, ...(s.world ? [s.world] : []), ...mine] : mine.filter((t) => commandsFor(s.bundle, t).length);
    return { problems: as === "gm" ? s.problems : [], things: [...new Set(shown)].map((t) => ({ id: (t.$token ?? t.$id) as string, token: t.$token ?? null, name: callIt(s.bundle, t), what: whatIs(s.bundle, t), values: as === "gm" || (t !== s.instance && t !== s.world) ? valuesOf(s.bundle, t) : [],
      commands: !can ? [] : commandsFor(s.bundle, t).filter(([id]) => s.system.available(id, t, me)).map(([id, c]) => ({ id, name: c.name, asks: carries(s.bundle, c, as === "gm" ? all : [...new Set([...mine, ...s.tokens.values()].filter((x) => mine.includes(x) || x.$token?.startsWith("party:")))]) })) })) };
  }
  /** Who's asking, or the player the GM plays for. */
  private async who(req: unknown, playing?: string): Promise<Who> {
    const scope = signed(req).scope as RunScope, { gmUserId } = await this.repos.scopes.world(scope);
    const gm = scope.as === "gm" ? scope : await this.repos.scopes.prove(gmUserId, { worldId: scope.worldId, campaignId: scope.campaignId, runId: scope.runId }, "gm");
    const forOne = scope.as === "gm" && playing && (await partyOf(this.repos, gm)).members.some((m) => m.userId === playing) ? playing : undefined;
    return { scope, gm, user: forOne ?? scope.userId, as: scope.as === "gm" && !forOne ? "gm" : "player" };
  }
}
type Who = { scope: RunScope; gm: RunScope; user: string; as: "gm" | "player" };
