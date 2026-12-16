import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query, Req } from "@nestjs/common";
import {
  ATTACHABLE_LABELS, Attachable, ChangeDiscovery, CreateDiscovery, DISCOVERY_DEFAULTS, IF_MATCH,
  type AttachableThing, type AttachedName, type Discovery, type DiscoveryFields, type ScopeRef,
} from "@wanderlust/contracts";
import type { ArtifactId, ArtifactKind } from "@wanderlust/domain";
import type { RunEvent } from "@wanderlust/engine/run";
import {
  invalid, newId, notFound, ServiceError,
  type AuthoringScope, type FoldedArtifact, type ReadScope, type RunScope,
} from "@wanderlust/services";
import { RunsGateway } from "./runs.gateway.ts";
import { RUN_QUEUE, type RunQueue } from "./runs.queue.ts";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, REPOS, type Drafts, type Repos } from "./deps.ts";

/**
 * F5a's calls: discoveries in a world's or a campaign's draft, and a run's own (the GM's, made by the run's events),
 * (packages/contracts/src/f5a.ts, docs/spec/f5-tasks.md). The players' text is a field; the GM's text is the GM-only
 * facet, so a player's read never carries it. What a discovery is attached to are links `on:<kind>` (DR13), in order.
 * A discovery is changed only where it was made (Q16): the store refuses it in a campaign, and these routes in a run.
 * A discovery's spot on a level is a map part (f4c.parts.ts, "discovery-spots").
 */

const ON = "on:";
const origin = (f: { origin: string }) => (f.origin === "world" ? "world" : f.origin === "campaign" ? "campaign" : "run") as Discovery["origin"];
const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};
const ref = (s: ReadScope): ScopeRef => ({ worldId: s.worldId, campaignId: s.level === "world" ? null : s.campaignId, ...(s.level === "run" ? { runId: s.runId } : {}) });
const PARTS = new Set<string>(["structure", "control", "trigger", "hazard", "placement", "terrain", "note", "sound", "light", "map_effect"]);

/** A thing's name as the GM reads it: its name, a control's label, a note's opening words, or what it is. */
export function thingName(kind: Attachable, f: FoldedArtifact): string {
  const x = f.fields as Record<string, unknown>;
  const name = typeof x.name === "string" ? x.name.trim() : "";
  if (name) return name;
  if (kind === "control" && typeof x.label === "string" && x.label.trim()) return x.label.trim();
  if (kind === "note" && typeof x.text === "string" && x.text.trim()) return x.text.trim().slice(0, 40);
  if (kind === "structure" && typeof x.kind === "string") return `A ${x.kind}`;
  return `An unnamed ${ATTACHABLE_LABELS[kind].toLowerCase()}`;
}

function fieldsOf(f: FoldedArtifact<"discovery">): DiscoveryFields {
  const raw = f.fields as Record<string, unknown>;
  return {
    name: f.fields.name,
    text: (raw.text as string | undefined) ?? "",
    gmText: (f.gmFields?.text as string | undefined) ?? "",
    on: f.links.filter((l) => l.kind.startsWith(ON)).map((l) => ({ kind: l.kind.slice(ON.length) as Attachable, id: l.to })),
  };
}
const linksOf = (on: DiscoveryFields["on"]) => on.map((t) => ({ kind: `${ON}${t.kind}`, to: t.id as ArtifactId }));

/** What the routes of each scope share: reading, naming what a discovery's on, and the checks. */
class Discoveries {
  constructor(protected readonly repos: Repos) {}

  protected all = (s: ReadScope) => this.repos.authoring.list(s, "discovery");
  protected async levelNames(s: ReadScope) {
    return new Map((await this.repos.authoring.list(s, "level")).map((l) => [l.id as string, String(l.fields.name)]));
  }
  protected where(f: FoldedArtifact, kind: string, levels: Map<string, string>) {
    if (!PARTS.has(kind)) return null;
    const level = f.links.find((l) => l.kind === "level")?.to;
    return level ? levels.get(level) ?? null : null;
  }
  protected async named(s: ReadScope, on: DiscoveryFields["on"], levels: Map<string, string>): Promise<AttachedName[]> {
    return Promise.all(on.map(async (t) => {
      const f = await this.repos.authoring.get(s, t.kind as ArtifactKind, t.id as ArtifactId);
      return { ...t, name: f ? thingName(t.kind, f) : "Gone", where: f ? this.where(f, t.kind, levels) : null };
    }));
  }
  protected async view(s: ReadScope, f: FoldedArtifact<"discovery">, levels?: Map<string, string>): Promise<Discovery> {
    const ls = levels ?? (await this.levelNames(s));
    const fields = fieldsOf(f);
    const spot = (await this.repos.authoring.list(s, "discovery_placement")).find((x) => x.links.some((l) => l.kind === "discovery" && l.to === f.id));
    const level = spot?.links.find((l) => l.kind === "level")?.to;
    return {
      id: f.id, fields, revision: f.base, origin: origin(f), on: await this.named(s, fields.on, ls),
      spot: spot && level ? { id: spot.id, level, levelName: ls.get(level) ?? "" } : null,
    };
  }
  protected async listView(s: ReadScope, on?: string) {
    const levels = await this.levelNames(s);
    const all = (await this.all(s)).filter((f) => !on || f.links.some((l) => l.kind.startsWith(ON) && l.to === on));
    return Promise.all(all.map((f) => this.view(s, f, levels)));
  }
  protected async attachable(s: ReadScope, kind: string): Promise<AttachableThing[]> {
    const k = Attachable.parse(kind);
    const levels = await this.levelNames(s);
    const things = await this.repos.authoring.list(s, k as ArtifactKind);
    return things.map((f) => ({ kind: k, id: f.id, name: thingName(k, f), where: this.where(f, k, levels) }))
      .sort((a, b) => `${a.where ?? ""} ${a.name}`.localeCompare(`${b.where ?? ""} ${b.name}`));
  }
  /** Throws `invalid` if the name's taken by another discovery here, or what it's on isn't here (or is itself, or twice). */
  protected async check(s: ReadScope, f: DiscoveryFields, id: string | null) {
    const same = (await this.all(s)).find((o) => o.id !== id && o.fields.name.trim().toLowerCase() === f.name.trim().toLowerCase());
    if (same) throw invalid(`There's already a discovery called ${same.fields.name}.`);
    const seen = new Set<string>();
    for (const t of f.on) {
      if (t.id === id) throw invalid("A discovery can't be attached to itself.");
      if (seen.has(t.id)) throw invalid("It's attached to that once already.");
      seen.add(t.id);
      if (!(await this.repos.authoring.get(s, t.kind as ArtifactKind, t.id as ArtifactId)))
        throw invalid(`There's no such ${ATTACHABLE_LABELS[t.kind].toLowerCase()} here to attach it to.`);
    }
  }
}

/** Discoveries in a world's or a campaign's draft: made, changed and removed through authoring. */
class AuthoredDiscoveries extends Discoveries {
  constructor(repos: Repos, protected readonly drafts: Drafts) {
    super(repos);
  }
  protected scope = (req: unknown) => signed(req).scope as AuthoringScope;
  protected announce(s: AuthoringScope, kind: "discovery" | "discovery_placement", id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind, id, revision }, removed });
  }
  /** The store's own refusals, in words: a name held where this scope can't see, or a discovery made elsewhere. */
  protected async worded<T>(name: string, write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (e) {
      if (e instanceof ServiceError && e.reason === "name-taken") throw invalid(`There's already a discovery called ${name.trim()} in this world.`);
      if (e instanceof ServiceError && e.reason === "not-overlaid") throw invalid("That discovery is the world's: a campaign can't change it, but it can add its own that links to it.");
      throw e;
    }
  }

  @Get("discoveries")
  list(@Req() req: unknown, @Query("on") on?: string) {
    return this.listView(this.scope(req), on);
  }

  @Get("discoveries/attachable")
  attach(@Req() req: unknown, @Query("kind") kind: string) {
    return this.attachable(this.scope(req), kind);
  }

  @Get("discoveries/:id")
  async get(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const f = await this.repos.authoring.get(s, "discovery", id as ArtifactId);
    if (!f) throw notFound();
    return this.view(s, f);
  }

  @Post("discoveries")
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const f = { ...DISCOVERY_DEFAULTS, ...CreateDiscovery.parse(body).fields } as DiscoveryFields;
    await this.check(s, f, null);
    const made = await this.worded(f.name, () => this.repos.authoring.create(s, {
      kind: "discovery", fields: { name: f.name.trim(), text: f.text } as never, gmFields: { text: f.gmText }, links: linksOf(f.on),
    }));
    this.announce(s, "discovery", made.id, made.base);
    return this.view(s, made);
  }

  @Patch("discoveries/:id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const s = this.scope(req);
    const changes = ChangeDiscovery.parse(body).fields;
    const current = await this.repos.authoring.get(s, "discovery", id as ArtifactId);
    if (!current) throw notFound();
    const f = { ...fieldsOf(current), ...changes };
    await this.check(s, f, id);
    const revised = await this.worded(f.name, () => this.repos.authoring.revise(s, "discovery", id as ArtifactId, ifMatch(req), {
      fields: { ...(changes.name !== undefined ? { name: f.name.trim() } : {}), ...(changes.text !== undefined ? { text: f.text } : {}) } as never,
      ...(changes.gmText !== undefined ? { gmFields: { text: f.gmText } } : {}),
      ...(changes.on ? { links: linksOf(f.on) } : {}),
    }));
    this.announce(s, "discovery", revised.id, revised.base);
    return this.view(s, revised);
  }

  /** Removes it, and its spot on a map with it. */
  @Delete("discoveries/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    const current = await this.repos.authoring.get(s, "discovery", id as ArtifactId);
    if (!current) throw notFound();
    if (current.origin !== s.level) throw invalid(`That discovery is the ${current.origin}'s: remove it there.`);
    for (const spot of (await this.repos.authoring.list(s, "discovery_placement")).filter((x) => x.links.some((l) => l.kind === "discovery" && l.to === id))) {
      await this.repos.authoring.remove(s, "discovery_placement", spot.id, spot.base);
      this.announce(s, "discovery_placement", spot.id, spot.base + 1, true);
    }
    await this.repos.authoring.remove(s, "discovery", id as ArtifactId, base);
    this.announce(s, "discovery", id, base + 1, true);
  }
}

@Controller("worlds/:w")
export class WorldDiscoveriesController extends AuthoredDiscoveries {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignDiscoveriesController extends AuthoredDiscoveries {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts) {
    super(repos, drafts);
  }
}

/**
 * A run's discoveries, for its GM: the world's and the campaign's as the run's version has them, and the run's own,
 * made, changed and removed by the run's events (a run's layer is written only by them, F3d decision 11).
 */
@Controller("worlds/:w/campaigns/:c/runs/:r")
export class RunDiscoveriesController extends Discoveries {
  constructor(
    @Inject(REPOS) repos: Repos,
    @Inject(RUN_QUEUE) private readonly queue: RunQueue,
    @Inject(RunsGateway) private readonly gateway: RunsGateway,
  ) {
    super(repos);
  }
  private scope = (req: unknown) => signed(req).scope as RunScope;
  private async record(s: RunScope, event: RunEvent) {
    const appended = await this.queue.run(s.runId, s.userId, event.type, () =>
      this.repos.runs.append(s, { idempotencyKey: newId(), decide: (st) => (st.status === "ended" ? { ok: false, reason: "run-ended", message: "This run has ended." } : { ok: true, events: [event] }) }));
    await this.gateway.published(s, appended);
  }
  /** One of the run's own: the world's and the campaign's can't be changed in it (Q16). */
  private async own(s: RunScope, id: string) {
    const f = await this.repos.authoring.get(s, "discovery", id as ArtifactId);
    if (!f) throw notFound();
    if (f.origin !== "run") throw invalid(`That discovery is the ${f.origin}'s: a run can't change it, but it can add its own that links to it.`);
    return f;
  }

  @Get("discoveries")
  list(@Req() req: unknown, @Query("on") on?: string) {
    return this.listView(this.scope(req), on);
  }

  @Get("discoveries/attachable")
  attach(@Req() req: unknown, @Query("kind") kind: string) {
    return this.attachable(this.scope(req), kind);
  }

  @Get("discoveries/:id")
  async get(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const f = await this.repos.authoring.get(s, "discovery", id as ArtifactId);
    if (!f) throw notFound();
    return this.view(s, f);
  }

  @Post("discoveries")
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const f = { ...DISCOVERY_DEFAULTS, ...CreateDiscovery.parse(body).fields } as DiscoveryFields;
    await this.check(s, f, null);
    const id = newId();
    await this.record(s, { type: "RunDiscoveryWritten", id, made: true, fields: { name: f.name.trim(), text: f.text }, gmFields: { text: f.gmText }, links: linksOf(f.on) });
    return this.view(s, (await this.repos.authoring.get(s, "discovery", id as ArtifactId))!);
  }

  @Patch("discoveries/:id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const s = this.scope(req);
    const changes = ChangeDiscovery.parse(body).fields;
    const current = await this.own(s, id);
    if (ifMatch(req) !== current.base) throw invalid("Someone changed this discovery since you opened it: look again.");
    const f = { ...fieldsOf(current), ...changes };
    await this.check(s, f, id);
    await this.record(s, { type: "RunDiscoveryWritten", id, made: false, fields: { name: f.name.trim(), text: f.text }, gmFields: { text: f.gmText }, links: linksOf(f.on) });
    return this.view(s, (await this.repos.authoring.get(s, "discovery", id as ArtifactId))!);
  }

  @Delete("discoveries/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const current = await this.own(s, id);
    await this.record(s, { type: "RunDiscoveryRemoved", id, name: current.fields.name });
  }
}

export const F5A_CONTROLLERS = [WorldDiscoveriesController, CampaignDiscoveriesController, RunDiscoveriesController];
