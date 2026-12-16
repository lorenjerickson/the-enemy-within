import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Query, Req } from "@nestjs/common";
import {
  ATTACHABLE, ATTACHABLE_LABELS, Attachable, ChangeDiscovery, MENTION, type Grant, type Veracity, CreateDiscovery, DISCOVERY_DEFAULTS, IF_MATCH,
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

/**
 * F5c: a grant is kept as its id-free part in the fields' `grants`, its veracity (an assertion's) in the GM facet's
 * `veracities`, and what it points at as links `grant:<n>:<role>` (n its place in the list), so two grants never
 * share a link and a statement's `[[names]]` are links too (`grant:<n>:mention`).
 */
type StoredGrant = Record<string, unknown> & { kind: Grant["kind"] };
const G = "grant:";
function grantsOf(f: FoldedArtifact<"discovery">): Grant[] {
  const stored = ((f.fields as Record<string, unknown>).grants as StoredGrant[] | undefined) ?? [];
  const veracities = (f.gmFields?.veracities as (Veracity | null)[] | undefined) ?? [];
  const to = (n: number, role: string) => f.links.find((l) => l.kind === `${G}${n}:${role}`)?.to as string | undefined;
  return stored.flatMap((g, n): Grant[] => {
    const r = g.to as Grant["to"];
    switch (g.kind) {
      case "item": { const item = to(n, "item"); return item ? [{ kind: "item", item, quantity: Number(g.quantity ?? 1), to: r }] : []; }
      case "modifier": return [{ kind: "modifier", target: String(g.target), value: String(g.value), lasts: (g.lasts as never) ?? null, to: r }];
      case "knowledge": { const place = to(n, "place"); return place ? [{ kind: "knowledge", place: { kind: g.placeKind as "location" | "level", id: place }, area: (g.area as never) ?? null, to: r }] : []; }
      case "assertion": {
        const subject = to(n, "subject");
        return [{ kind: "assertion", subject: subject && g.subjectKind ? { kind: String(g.subjectKind), id: subject } : null, statement: String(g.statement), holder: String(g.holder ?? ""), veracity: veracities[n] ?? "truth", to: r }];
      }
      case "objective": { const objective = to(n, "objective"); return objective ? [{ kind: "objective", objective, to: r }] : []; }
    }
  });
}
function storedGrants(grants: Grant[]) {
  return grants.map((g): StoredGrant => {
    switch (g.kind) {
      case "item": return { kind: g.kind, quantity: g.quantity, to: g.to };
      case "modifier": return { kind: g.kind, target: g.target, value: g.value, lasts: g.lasts, to: g.to };
      case "knowledge": return { kind: g.kind, placeKind: g.place.kind, area: g.area, to: g.to };
      case "assertion": return { kind: g.kind, subjectKind: g.subject?.kind ?? null, statement: g.statement.trim(), holder: g.holder.trim(), to: g.to };
      case "objective": return { kind: g.kind, to: g.to };
    }
  });
}
const veracitiesOf = (grants: Grant[]) => grants.map((g) => (g.kind === "assertion" ? g.veracity : null));

function fieldsOf(f: FoldedArtifact<"discovery">): DiscoveryFields {
  const raw = f.fields as Record<string, unknown>;
  return {
    name: f.fields.name,
    text: (raw.text as string | undefined) ?? "",
    gmText: (f.gmFields?.text as string | undefined) ?? "",
    on: f.links.filter((l) => l.kind.startsWith(ON)).map((l) => ({ kind: l.kind.slice(ON.length) as Attachable, id: l.to })),
    grants: grantsOf(f),
  };
}
/** Its links: what it's on, then each grant's (`mentions` are the ids its statements' `[[names]]` resolved to, by grant). */
function linksOf(on: DiscoveryFields["on"], grants: Grant[] = [], mentions: string[][] = []) {
  const out: { kind: string; to: ArtifactId }[] = on.map((t) => ({ kind: `${ON}${t.kind}`, to: t.id as ArtifactId }));
  grants.forEach((g, n) => {
    const put = (role: string, id: string | null | undefined) => id && out.push({ kind: `${G}${n}:${role}`, to: id as ArtifactId });
    if (g.kind === "item") put("item", g.item);
    if (g.kind === "knowledge") put("place", g.place.id);
    if (g.kind === "assertion") put("subject", g.subject?.id);
    if (g.kind === "objective") put("objective", g.objective);
    for (const id of mentions[n] ?? []) put("mention", id);
  });
  return out;
}
/** Everything a discovery writes besides its name: its text, GM facet and links, from whole fields. */
const written = (f: DiscoveryFields, mentions: string[][]) => ({
  fields: { name: f.name.trim(), text: f.text, grants: storedGrants(f.grants) },
  gmFields: { text: f.gmText, veracities: veracitiesOf(f.grants) },
  links: linksOf(f.on, f.grants, mentions),
});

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
    const names: Record<string, string> = {};
    for (const l of f.links.filter((x) => x.kind.startsWith(G))) {
      if (names[l.to]) continue;
      const n = Number(l.kind.split(":")[1]);
      const g = fields.grants[n];
      const role = l.kind.split(":")[2];
      const kind = role === "item" ? "item" : role === "objective" ? "objective" : role === "place" && g?.kind === "knowledge" ? g.place.kind
        : role === "subject" && g?.kind === "assertion" ? g.subject?.kind : null;
      const t = kind ? await this.repos.authoring.get(s, kind as ArtifactKind, l.to) : await this.anything(s, l.to);
      names[l.to] = t ? thingName((kind ?? t.kind) as Attachable, t) : "Gone";
    }
    const completes = (await this.repos.authoring.list(s, "objective"))
      .filter((o) => o.links.some((l) => l.kind === "completed-by" && l.to === f.id)).map((o) => ({ id: o.id as string, name: o.fields.name }));
    return {
      id: f.id, fields, revision: f.base, origin: origin(f), on: await this.named(s, fields.on, ls),
      spot: spot && level ? { id: spot.id, level, levelName: ls.get(level) ?? "" } : null,
      names, completes,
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
  /** The thing with this id, of whichever kind a discovery can be attached to. */
  protected async anything(s: ReadScope, id: string): Promise<FoldedArtifact | undefined> {
    for (const k of ATTACHABLE) {
      const f = await this.repos.authoring.get(s, k as ArtifactKind, id as ArtifactId);
      if (f) return f;
    }
    return undefined;
  }
  /** Each grant's `[[names]]` as the ids of the things they name here; throws `invalid` for a name that's nobody's, or two things'. */
  protected async mentions(s: ReadScope, grants: Grant[]): Promise<string[][]> {
    const wanted = grants.map((g) => (g.kind === "assertion" ? [...g.statement.matchAll(MENTION)].map((m) => m[1]!.trim()) : []));
    if (!wanted.some((w) => w.length)) return wanted.map(() => []);
    const byName = new Map<string, string[]>();
    for (const k of ATTACHABLE) for (const f of await this.repos.authoring.list(s, k as ArtifactKind)) {
      const key = thingName(k, f).toLowerCase();
      byName.set(key, [...(byName.get(key) ?? []), f.id]);
    }
    return wanted.map((names) => [...new Set(names.map((name) => {
      const ids = byName.get(name.toLowerCase()) ?? [];
      if (!ids.length) throw invalid(`Nothing here is called ${name}: check the name in [[${name}]].`);
      if (ids.length > 1) throw invalid(`Two things here are called ${name}: rename one so [[${name}]] names just one.`);
      return ids[0]!;
    }))]);
  }
  /** Throws `invalid` if what a grant points at isn't here. */
  protected async checkGrants(s: ReadScope, grants: Grant[]) {
    const has = async (kind: string, id: string) => !!(await this.repos.authoring.get(s, kind as ArtifactKind, id as ArtifactId));
    for (const g of grants) {
      if (g.kind === "item" && !(await has("item", g.item))) throw invalid("There's no such item here to give.");
      if (g.kind === "knowledge" && !(await has(g.place.kind, g.place.id))) throw invalid(`There's no such ${g.place.kind} here to know.`);
      if (g.kind === "knowledge" && g.area && g.place.kind !== "level") throw invalid("Only part of a level can be known: choose a level for an area.");
      if (g.kind === "objective" && !(await has("objective", g.objective))) throw invalid("There's no such objective here to assign.");
      if (g.kind === "assertion" && g.subject && (!Attachable.safeParse(g.subject.kind).success || !(await has(g.subject.kind, g.subject.id))))
        throw invalid("There's no such thing here for the assertion to be about.");
    }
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
    await this.checkGrants(s, f.grants);
    return this.mentions(s, f.grants);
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
    const w = written(f, await this.check(s, f, null));
    const made = await this.worded(f.name, () => this.repos.authoring.create(s, {
      kind: "discovery", fields: w.fields as never, gmFields: w.gmFields, links: w.links,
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
    const w = written(f, await this.check(s, f, id));
    const revised = await this.worded(f.name, () => this.repos.authoring.revise(s, "discovery", id as ArtifactId, ifMatch(req), {
      fields: w.fields as never, gmFields: w.gmFields, links: w.links,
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
    const w = written(f, await this.check(s, f, null));
    const id = newId();
    await this.record(s, { type: "RunDiscoveryWritten", id, made: true, ...w });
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
    const w = written(f, await this.check(s, f, id));
    await this.record(s, { type: "RunDiscoveryWritten", id, made: false, ...w });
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
