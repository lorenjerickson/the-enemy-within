import { Body, Controller, Get, Inject, Param, Post, Req } from "@nestjs/common";
import {
  AssignObjective, RetractReveal, RevealDiscovery, SettleObjective,
  type Grant, type ObjectiveState, type Reveal, type RevealHow,
} from "@wanderlust/contracts";
import type { ArtifactId, ArtifactKind } from "@wanderlust/domain";
import type { RevealGiven, RunEvent } from "@wanderlust/engine/run";
import { invalid, newId, notFound, type FoldedArtifact, type RunScope } from "@wanderlust/services";
import { RunsGateway } from "./runs.gateway.ts";
import { RUN_QUEUE, type RunQueue } from "./runs.queue.ts";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { REPOS, type Repos } from "./deps.ts";
import { discoveryFieldsOf, thingName } from "./f5a.discoveries.ts";
import { objectiveFieldsOf } from "./f5b.objectives.ts";

/**
 * F5e1's calls (docs/spec/f5-tasks.md F5e): the run's GM reveals a discovery to characters by hand, which records what
 * each grant gave whom (decision 2), assigns the objectives it grants and settles those it completes (decision 3);
 * retracts a reveal from characters; assigns and settles objectives. All run events, GM-only (decision 1).
 */

type Revealed = Extract<RunEvent, { type: "DiscoveryRevealed" }>;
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
    @Inject(REPOS) private readonly repos: Repos,
    @Inject(RUN_QUEUE) private readonly queue: RunQueue,
    @Inject(RunsGateway) private readonly gateway: RunsGateway,
  ) {}
  private scope = (req: unknown) => signed(req).scope as RunScope;
  private async story(s: RunScope) {
    return storyOf((await this.repos.runs.read(s)).map((r) => r.event as RunEvent));
  }
  private async record(s: RunScope, events: RunEvent[]) {
    const appended = await this.queue.run(s.runId, s.userId, events[0]!.type, () =>
      this.repos.runs.append(s, { idempotencyKey: newId(), decide: (st) => (st.status === "ended" ? { ok: false, reason: "run-ended", message: "This run has ended." } : { ok: true, events }) }));
    await this.gateway.published(s, appended);
  }
  /** The run's characters, by id, and the party: the characters the campaign's players made. */
  private async cast(s: RunScope) {
    const all = new Map((await this.repos.authoring.list(s, "character")).map((c) => [c.id as string, c.fields.name]));
    const party = (await this.repos.scopes.campaignPlayers(s as never)).flatMap((p) => (p.characterId && all.has(p.characterId) ? [p.characterId as string] : []));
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
      // Players' characters join runs with F7; until then the whole party is everyone it's revealed to.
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

export const F5E_CONTROLLERS = [RunRevealsController];
