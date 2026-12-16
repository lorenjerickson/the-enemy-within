import { Body, Controller, Get, Inject, Param, Post, Req } from "@nestjs/common";
import {
  AssignObjective, RetractReveal, RevealDiscovery, RollCheck, SettleObjective,
  type Grant, type RunCheck, type ObjectiveState, type Reveal, type RevealHow,
} from "@wanderlust/contracts";
import type { ArtifactId, ArtifactKind } from "@wanderlust/domain";
import type { RevealGiven, RunEvent } from "@wanderlust/engine/run";
import { invalid, newId, notFound, type FoldedArtifact, type RunScope } from "@wanderlust/services";
import { RunsGateway } from "./runs.gateway.ts";
import { RUN_QUEUE, type RunQueue } from "./runs.queue.ts";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { REPOS, type Repos } from "./deps.ts";
import { checkedAt, discoveryFieldsOf, pathTarget, thingName } from "./f5a.discoveries.ts";
import { ATTRIBUTES, modifier, SKILLS_BY_ATTRIBUTE, type Attribute } from "@wanderlust/engine/attributes";
import { serverDie } from "@wanderlust/services";
import { partyOf } from "./f3c.players.ts";
import { objectiveFieldsOf } from "./f5b.objectives.ts";

/**
 * F5e1's calls (docs/spec/f5-tasks.md F5e): the run's GM reveals a discovery to characters by hand, which records what
 * each grant gave whom (decision 2), assigns the objectives it grants and settles those it completes (decision 3);
 * retracts a reveal from characters; assigns and settles objectives. All run events, GM-only (decision 1).
 */

type Revealed = Extract<RunEvent, { type: "DiscoveryRevealed" }>;
type Rolled = Extract<RunEvent, { type: "CheckRolled" }>;
/** What the run's events say so far: its reveals (and whom each was taken back from) and its objectives' states. */
type Story = { reveals: Map<string, { e: Revealed; from: Set<string> }>; objectives: Map<string, { state: ObjectiveState["state"]; to: string[] | null }> };
function storyOf(events: RunEvent[], story: Story = { reveals: new Map(), objectives: new Map() }): Story {
  for (const e of events) {
    if (e.type === "DiscoveryRevealed") story.reveals.set(e.reveal, { e, from: new Set() });
    if (e.type === "RevealRetracted") for (const c of e.from) story.reveals.get(e.reveal)?.from.add(c);
    if (e.type === "ObjectiveAssigned") story.objectives.set(e.objective, { state: "assigned", to: e.to });
    if (e.type === "ObjectiveSettled") story.objectives.set(e.objective, { state: e.outcome, to: story.objectives.get(e.objective)?.to ?? null });
  }
  return story;
}
/** Whether a character still knows a discovery (revealed to them and not taken back). */
const knows = (story: Story, discovery: string) =>
  [...story.reveals.values()].some((r) => r.e.discovery === discovery && r.e.to.some((c) => !r.from.has(c)));

@Controller("worlds/:w/campaigns/:c/runs/:r")
export class RunRevealsController {
  constructor(
    @Inject(REPOS) protected readonly repos: Repos,
    @Inject(RUN_QUEUE) private readonly queue: RunQueue,
    @Inject(RunsGateway) private readonly gateway: RunsGateway,
  ) {}
  protected scope = (req: unknown) => signed(req).scope as RunScope;
  private async story(s: RunScope) {
    return storyOf((await this.repos.runs.read(s)).map((r) => r.event as RunEvent));
  }
  protected async record(s: RunScope, events: RunEvent[]) {
    const appended = await this.queue.run(s.runId, s.userId, events[0]!.type, () =>
      this.repos.runs.append(s, { idempotencyKey: newId(), decide: (st) => (st.status === "ended" ? { ok: false, reason: "run-ended", message: "This run has ended." } : { ok: true, events }) }));
    await this.gateway.published(s, appended);
  }
  /**
   * The run's characters, by id: the GM's, and the party (F6a1: the players' characters in the run; another player's
   * character not in it isn't one of the run's).
   */
  private async cast(s: RunScope) {
    const [listed, players, inRun] = await Promise.all([this.repos.authoring.list(s, "character"), this.repos.scopes.campaignPlayers(s as never), partyOf(this.repos, s)]);
    const players_ = new Set(players.map((p) => p.characterId).filter(Boolean) as string[]);
    const party = inRun.members.map((m) => m.character.id);
    const all = new Map<string, string>([
      ...listed.filter((c) => !players_.has(c.id)).map((c) => [c.id as string, String(c.fields.name)] as const),
      ...inRun.members.map((m) => [m.character.id, m.character.name] as const),
    ]);
    return { all, party };
  }
  private async discovery(s: RunScope, id: string) {
    const f = await this.repos.authoring.get(s, "discovery", id as ArtifactId);
    if (!f) throw notFound();
    return f as FoldedArtifact<"discovery">;
  }

  /**
   * The events revealing a discovery: the reveal with what it gives, the objectives it assigns, those it completes
   * (settled as succeeded, their rewards revealed in turn, to a depth of 5), against the story so far.
   */
  private async revealing(s: RunScope, story: Story, id: string, to: string[], revealer: string | null, how: RevealHow, depth = 0): Promise<RunEvent[]> {
    if (depth > 5) return [];
    const d = await this.discovery(s, id);
    const fields = discoveryFieldsOf(d);
    const { party } = await this.cast(s);
    const reveal = newId();
    const given: RevealGiven[] = fields.grants.map((g) => ({
      grant: g as unknown as Record<string, unknown>,
      // With no players in the run yet, the whole party is everyone it's revealed to.
      to: g.to === "revealer" ? [revealer ?? to[0]!] : g.to === "learners" || !party.length ? to : party,
    }));
    const events: RunEvent[] = [{ type: "DiscoveryRevealed", reveal, discovery: id, name: fields.name, to, revealer, how, given }];
    storyOf(events, story);
    for (const g of fields.grants) {
      if (g.kind !== "objective" || story.objectives.get(g.objective)) continue;
      const o = await this.repos.authoring.get(s, "objective", g.objective as ArtifactId);
      if (!o) continue;
      const assigned: RunEvent = { type: "ObjectiveAssigned", objective: g.objective, name: o.fields.name, to: g.to === "party" ? null : g.to === "revealer" ? [revealer ?? to[0]!] : to, by: reveal };
      events.push(assigned);
      storyOf([assigned], story);
    }
    for (const o of await this.repos.authoring.list(s, "objective")) {
      const of = objectiveFieldsOf(o as FoldedArtifact<"objective">);
      if (!of.completedBy.includes(id) || story.objectives.get(o.id)?.state !== "assigned") continue;
      if (of.completes === "all" && !of.completedBy.every((x) => knows(story, x))) continue;
      events.push(...(await this.settling(s, story, o.id, "succeeded", reveal, depth, to)));
    }
    return events;
  }
  protected revealingFor(s: RunScope, story: Story, id: string, to: string[], revealer: string | null, how: RevealHow) {
    return this.revealing(s, story, id, to, revealer, how);
  }
  /** The events settling an objective, and revealing its reward's or penalty's discovery to those it's for. */
  private async settling(s: RunScope, story: Story, id: string, outcome: "succeeded" | "failed", by: string | null, depth = 0, revealedTo: string[] = []): Promise<RunEvent[]> {
    const o = await this.repos.authoring.get(s, "objective", id as ArtifactId);
    if (!o) throw notFound();
    const of = objectiveFieldsOf(o as FoldedArtifact<"objective">);
    const settled: RunEvent = { type: "ObjectiveSettled", objective: id, name: of.name, outcome, by };
    const whom = story.objectives.get(id)?.to ?? null;
    storyOf([settled], story);
    const next = outcome === "succeeded" ? of.reward.discovery : of.penalty.discovery;
    const { party } = await this.cast(s);
    const to = whom ?? (party.length ? party : revealedTo);
    return [settled, ...(next && to.length ? await this.revealing(s, story, next, to, null, "objective", depth + 1) : [])];
  }

  /** A reveal as the GM reads it. */
  private async view(s: RunScope, r: { e: Revealed; from: Set<string> }): Promise<Reveal> {
    const { all } = await this.cast(s);
    const named = (id: string) => ({ id, name: all.get(id) ?? "Gone" });
    const names: Record<string, string> = {};
    for (const g of r.e.given) {
      const grant = g.grant as unknown as Grant;
      const ref = grant.kind === "item" ? ["item", grant.item] : grant.kind === "objective" ? ["objective", grant.objective]
        : grant.kind === "knowledge" ? [grant.place.kind, grant.place.id] : grant.kind === "assertion" && grant.subject ? [grant.subject.kind, grant.subject.id] : null;
      if (!ref || names[ref[1]!]) continue;
      const f = await this.repos.authoring.get(s, ref[0] as ArtifactKind, ref[1] as ArtifactId);
      names[ref[1]!] = f ? thingName(ref[0] as never, f) : "Gone";
    }
    return {
      id: r.e.reveal, discovery: { id: r.e.discovery, name: r.e.name }, how: r.e.how as RevealHow,
      revealer: r.e.revealer ? named(r.e.revealer) : null,
      to: r.e.to.map((c) => ({ ...named(c), retracted: r.from.has(c) })),
      given: r.e.given.map((g) => ({ grant: g.grant as unknown as Grant, to: g.to.filter((c) => !r.from.has(c)).map(named) })),
      names,
    };
  }

  @Get("discoveries/:id/reveals")
  async reveals(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const story = await this.story(s);
    return Promise.all([...story.reveals.values()].filter((r) => r.e.discovery === id).map((r) => this.view(s, r)));
  }

  @Get("characters/:id/learned")
  async learned(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const story = await this.story(s);
    return Promise.all([...story.reveals.values()].filter((r) => r.e.to.includes(id) && !r.from.has(id)).map((r) => this.view(s, r)));
  }

  @Post("discoveries/:id/reveals")
  @Needs({ changes: true })
  async reveal(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const s = this.scope(req);
    const { to, revealer, how } = RevealDiscovery.parse(body);
    const { all } = await this.cast(s);
    const whom = [...new Set(to)];
    if (whom.some((c) => !all.has(c))) throw invalid("There's no such character in this run.");
    if (revealer && !whom.includes(revealer)) throw invalid("The one who revealed it is one of those it's revealed to.");
    const story = await this.story(s);
    await this.record(s, await this.revealing(s, story, id, whom, revealer, how));
    const latest = [...story.reveals.values()].filter((r) => r.e.discovery === id).at(-1)!;
    return this.view(s, latest);
  }

  @Post("reveals/:id/retract")
  @Needs({ changes: true })
  async retract(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const s = this.scope(req);
    const { from } = RetractReveal.parse(body);
    const story = await this.story(s);
    const r = story.reveals.get(id);
    if (!r) throw notFound();
    const still = [...new Set(from)].filter((c) => r.e.to.includes(c) && !r.from.has(c));
    if (!still.length) throw invalid("It isn't revealed to those characters: there's nothing to take back.");
    await this.record(s, [{ type: "RevealRetracted", reveal: id, name: r.e.name, from: still }]);
    for (const c of still) r.from.add(c);
    return this.view(s, r);
  }

  @Get("objectives/:id/state")
  async state(@Req() req: unknown, @Param("id") id: string): Promise<ObjectiveState> {
    const s = this.scope(req);
    const o = (await this.story(s)).objectives.get(id);
    const { all } = await this.cast(s);
    return { state: o?.state ?? "open", to: o?.to ? o.to.map((c) => ({ id: c, name: all.get(c) ?? "Gone" })) : null };
  }

  @Post("objectives/:id/assign")
  @Needs({ changes: true })
  async assign(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const s = this.scope(req);
    const { to } = AssignObjective.parse(body);
    const o = await this.repos.authoring.get(s, "objective", id as ArtifactId);
    if (!o) throw notFound();
    const { all } = await this.cast(s);
    if (to && (!to.length || to.some((c) => !all.has(c)))) throw invalid("Choose characters of this run, or the whole party.");
    if ((await this.story(s)).objectives.get(id)?.state === "assigned") throw invalid("It's assigned already: settle it first.");
    await this.record(s, [{ type: "ObjectiveAssigned", objective: id, name: o.fields.name, to: to ? [...new Set(to)] : null, by: null }]);
    return this.state(req, id);
  }

  @Post("objectives/:id/settle")
  @Needs({ changes: true })
  async settle(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const s = this.scope(req);
    const { outcome } = SettleObjective.parse(body);
    const story = await this.story(s);
    if (story.objectives.get(id)?.state !== "assigned") throw invalid("Only an assigned objective can be settled: assign it first.");
    await this.record(s, await this.settling(s, story, id, outcome, null));
    return this.state(req, id);
  }
}

/** The checks at a thing, by roll: each band's discovery and the path it's on (as f5a's checksAt). */
async function bandsAt(repos: Repos, s: RunScope, at: string) {
  const out: { roll: string; from: number; to: number | null; discovery: { id: string; name: string }; path: RunCheck["path"] }[] = [];
  for (const d of await repos.authoring.list(s, "discovery")) {
    const f = discoveryFieldsOf(d as FoldedArtifact<"discovery">);
    for (const p of f.paths) if (p.check && checkedAt(p, f.on) === at) out.push({ roll: p.check.roll, from: p.check.from, to: p.check.to, discovery: { id: d.id, name: f.name }, path: p.kind });
  }
  return out.sort((a, b) => a.from - b.from);
}

/** F5e2: checks in a run, rolled by the GM for the run's characters (decision 5, until players join runs in F7). */
@Controller("worlds/:w/campaigns/:c/runs/:r")
export class RunChecksController extends RunRevealsController {
  private rolls = async (s: RunScope) => (await this.repos.runs.read(s)).map((r) => r.event as RunEvent).filter((e): e is Rolled => e.type === "CheckRolled");

  /** The checks a discovery's paths make, with the bands at each and who has rolled. */
  @Get("discoveries/:id/checks")
  async checks(@Req() req: unknown, @Param("id") id: string): Promise<RunCheck[]> {
    const s = this.scope(req);
    const d = await this.repos.authoring.get(s, "discovery", id as ArtifactId);
    if (!d) throw notFound();
    const f = discoveryFieldsOf(d as FoldedArtifact<"discovery">);
    const rolls = await this.rolls(s);
    const out: RunCheck[] = [];
    for (const p of f.paths) {
      const at = p.check && checkedAt(p, f.on);
      if (!p.check || !at || out.some((c) => c.at.id === at && c.roll === p.check!.roll)) continue;
      const kind = pathTarget(p)?.kind ?? f.on[0]?.kind;
      const thing = kind ? await this.repos.authoring.get(s, kind as ArtifactKind, at as ArtifactId) : undefined;
      const bands = (await bandsAt(this.repos, s, at)).filter((b) => b.roll === p.check!.roll).map(({ roll: _, ...b }) => b);
      out.push({
        at: { id: at, name: thing ? thingName(kind as never, thing) : "Gone" }, roll: p.check.roll, path: p.kind, bands,
        rolled: rolls.filter((r) => r.at === at && r.roll === p.check!.roll).map((r) => ({
          character: r.character, name: r.name, d20: r.d20, modifier: r.modifier, total: r.total,
          revealed: r.discovery ? { id: r.discovery, name: bands.find((b) => b.discovery.id === r.discovery)?.discovery.name ?? "Gone" } : null,
        })),
      });
    }
    return out;
  }

  /** The GM rolls a check for a character: a d20 and their attribute's modifier (for a skill, the best of its attributes'); one roll per character per check (DR18). */
  @Post("checks/roll")
  @Needs({ changes: true })
  async roll(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const { at, roll, character } = RollCheck.parse(body);
    // Players roll their own dice: a player's character's checks are theirs to roll (F6c), never the GM's.
    const player = (await partyOf(this.repos, s)).members.find((m) => m.character.id === character);
    if (player) throw invalid(`${player.character.name} is a player's character: their player rolls their checks.`);
    const c = await this.repos.authoring.get(s, "character", character as ArtifactId);
    if (!c) throw invalid("There's no such character in this run.");
    if ((await this.rolls(s)).some((r) => r.at === at && r.roll === roll && r.character === character)) throw invalid(`${c.fields.name} has rolled this check already: each character rolls a check once.`);
    const bands = (await bandsAt(this.repos, s, at)).filter((b) => b.roll === roll);
    if (!bands.length) throw invalid("There's no such check here.");
    // Its own values are kept under the creature's field names (null: the creature's); its creature is a link (f3a).
    const own = (c.fields as Record<string, unknown>).attributes as Partial<Record<Attribute, number>> | null | undefined;
    const of_ = c.links.find((l) => l.kind === "creature")?.to;
    const creature = of_ ? await this.repos.authoring.get(s, "creature", of_ as ArtifactId) : undefined;
    const scores = { ...((creature?.fields as Record<string, unknown> | undefined)?.attributes as Record<string, number> | undefined), ...(own ?? {}) } as Record<string, number>;
    const [kind, name] = roll.split(":") as [string, string];
    const of = kind === "skill" ? ATTRIBUTES.filter((a) => SKILLS_BY_ATTRIBUTE[a].includes(name)) : kind === "attribute" ? [name as Attribute] : [];
    const mod = of.length ? Math.max(...of.map((a) => modifier(scores[a] ?? 10))) : 0;
    const d20 = serverDie(20);
    const total = d20 + mod;
    const band = bands.find((b) => total >= b.from && (b.to === null || total <= b.to));
    const story = storyOf((await this.repos.runs.read(s)).map((r) => r.event as RunEvent));
    const revealing = band ? await this.revealingFor(s, story, band.discovery.id, [character], character, band.path) : [];
    const reveal = revealing.find((e): e is Revealed => e.type === "DiscoveryRevealed")?.reveal ?? null;
    await this.record(s, [{ type: "CheckRolled", at, roll, character, name: c.fields.name, d20, modifier: mod, total, reveal, discovery: band?.discovery.id ?? null }, ...revealing]);
    return { name: c.fields.name, d20, modifier: mod, total, revealed: band ? band.discovery : null };
  }
}

export const F5E_CONTROLLERS = [RunChecksController];
