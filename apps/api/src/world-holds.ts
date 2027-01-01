import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Put, Req } from "@nestjs/common";
import { ChangeHeld, CreateHeld, IF_MATCH, ScaleLevel, PlaceFind, PutOn, AddGrant, type AddedGrant, type IsOn, type PlacedFind, type HeldAsks, type HeldList, type HeldThing, type WorldsOwn } from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import { asNow, wasIn, CAMPAIGNS_OWN, inCampaign, isOwn, LIBRARY, WORLDS_OWN, type Own, blanksOf, cantFill, cantPick, filledIn, inputBlank, inLibrary, inLists, isPicked, picksIn, worldLists, worldsOwn, calledIn, goesWith, inNone, startMoved, placementIn, grantsIn, tokenIn, hasIn, LIVES, ownEntities, type Held } from "@wanderlust/engine/system/held-by-world";
import { gatherConditions, vocabularyOf } from "@wanderlust/engine/system/conditions";
import { rescaled } from "@wanderlust/engine/system/level-scale";
import { numberedIn } from "@wanderlust/engine/system/numbered";
import { copiesFor, isTemplate, leftBy, renamed } from "@wanderlust/engine/system/templates";
import { libraryOf } from "@wanderlust/engine/system/library";
import { systemConditions } from "@wanderlust/engine/system/held-conditions";
import { invalid, listMedia, notFound, type AuthoringScope, type FoldedArtifact, type LinkInput, type ReadScope, type Scope, type WorldScope } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, REPOS, type Drafts, type Repos } from "./deps.ts";
import { systemOf, type PlayedSystem } from "./system.ts";

/**
 * What a world holds: its system's World entity says which lists there are and what goes in them, and the GM adds those
 * and fills in their fields. Nothing here knows what any of them is. What one has of another is a link to it (D14a), one
 * for each field and thing, saying where in the field it is. A campaign has a copy of what its version of the world holds
 * (Loren, 2026-12-30): it's read and changed the same way, and what's changed there is the campaign's alone.
 */
type Kept = Held & { revision: number; /** The world's system comes with it: it isn't the world's to change. */ system?: true; /** What it's a copy of. */ source?: string };
/** The system it's played on, as a world sees it or as a campaign does. */
export const systemIn = async (repos: Repos, s: Scope): Promise<PlayedSystem> => { const system = await systemOf(repos, s); return s.level === "world" ? system : { ...system, bundle: inCampaign(system.bundle) }; };
const PICKED = "holds:", ASKED = "asks:", SOURCE = "source";
/** The field a link is what's picked in, if it's one of those. */
const fieldOf = (kind: string) => [PICKED, ASKED].flatMap((p) => (kind.startsWith(p) ? [kind.slice(p.length)] : []))[0];
/**
 * What the system comes with is nothing of the world's: it isn't an artifact, so there's nothing to link to (D14a), and a
 * campaign's copy has the very same one. A field says it's the system's, and which, in a way that no link's identity is written.
 */
const SYSTEMS = /^system:([0-9a-f]{8})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{4})([0-9a-f]{12})$/;
const each = (v: unknown, to: (s: string) => string): unknown => (typeof v === "string" ? to(v) : Array.isArray(v) ? v.map((x) => each(x, to)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, each(x, to)])) : v);
const asSystems = (v: unknown, its: Set<string>) => each(v, (s) => { const kept = `system:${s.replaceAll("-", "")}`; return its.has(s) && SYSTEMS.test(kept) ? kept : s; });
const keptOf = (a: FoldedArtifact<"thing">): Kept => {
  const values = each(a.fields.values, (s) => SYSTEMS.test(s) ? s.replace(SYSTEMS, "$1-$2-$3-$4-$5") : s) as Record<string, unknown>;
  const picked: Record<string, unknown> = {}, lists = new Map<string, { n: number; to: string }[]>();
  for (const l of a.links) if (l.kind.startsWith(PICKED)) {
    const key = l.kind.slice(PICKED.length), { at, list } = l.attrs as { at: string[]; list: boolean };
    if (!at.length) { picked[key] = l.to; continue; }
    if (list) { lists.set(key, [...(lists.get(key) ?? []), ...at.map((k) => ({ n: Number(k), to: l.to }))]); continue; }
    const into = (picked[key] ??= {}) as Record<string, unknown>;
    for (const k of at) into[k] = l.to;
  }
  // The world and a campaign can each have put one at the same place in a list: it has both.
  // What the system comes with is kept beside those, by its place too: it's nothing of the world's to link to.
  for (const [key, all] of lists) { const its = values[key]; picked[key] = [...all, ...(Array.isArray(its) ? its.flatMap((to, n) => (typeof to === "string" ? [{ n, to }] : [])) : [])].sort((x, y) => x.n - y.n).map((x) => x.to); }
  for (const [key, v] of Object.entries(picked)) { const its = values[key]; if (v && typeof v === "object" && !Array.isArray(v) && its && typeof its === "object") picked[key] = { ...its, ...v }; }
  // What a condition is given, beside the values it's given.
  const asked: Record<string, unknown> = {}, given = (c: unknown) => (c && typeof c === "object" ? (c as { with?: object }).with : undefined);
  for (const l of a.links) if (l.kind.startsWith(ASKED)) {
    const key = l.kind.slice(ASKED.length), c = asked[key] ?? values[key];
    if (given(c)) asked[key] = { ...(c as object), with: { ...given(c), ...Object.fromEntries((l.attrs as { at: string[] }).at.map((k) => [k, l.to])) } };
  }
  return { id: a.id, in: a.fields.in, is: a.fields.is, values: { ...values, ...picked, ...asked }, revision: a.base, source: a.links.find((l) => l.kind === SOURCE)?.to };
};
/** What's picked, as the links to keep. */
const linksOf = (system: PlayedSystem, is: string, values: Record<string, unknown>, its: Set<string>): LinkInput[] => {
  const by = new Map<string, { kind: string; to: ArtifactId; attrs: { at: string[]; list: boolean } }>();
  for (const { key, id, at, asks } of picksIn(system.bundle, is, values)) {
    if (its.has(id)) continue;
    const l = by.get(key + "|" + id) ?? { kind: (asks ? ASKED : PICKED) + key, to: id as ArtifactId, attrs: { at: [], list: Array.isArray(values[key]) } };
    if (at !== null) l.attrs.at.push(at);
    by.set(key + "|" + id, l);
  }
  return [...by.values()];
};
/** What a world holds, or a campaign's own copy of it, or that copy as it was published for a run, as it's kept, and what's in the world's media library, which its campaigns share: all of it, whether or not its system still has a place for it. */
export const heldIn = async (repos: Repos, s: ReadScope): Promise<Kept[]> => {
  const world = s.level === "world" ? s : ((await repos.scopes.prove((await repos.scopes.world(s)).gmUserId, { worldId: s.worldId }, "gm")) as WorldScope);
  const [things, media, { bundle }] = await Promise.all([repos.authoring.list(s, "thing"), listMedia(repos.authoring, repos.media, world), systemIn(repos, s)]);
  return [...things.map((t) => asNow(bundle, keptOf(t))), ...media.map((m) => ({ ...inLibrary(m.id, m.name), revision: 0 })), ...libraryOf(bundle).map((h) => ({ ...h, revision: 0, system: true as const }))];
};

const nameOf = (system: PlayedSystem, h: Held) => (isOwn(h) ? worldsOwn(system.bundle, h.in as Own)?.name : undefined) ?? calledIn(system.bundle, h);
const view = (system: PlayedSystem, h: Kept, all: Kept[], onMaps: string[] = []): HeldThing =>
  ({ id: h.id, is: h.is, onMaps, what: isOwn(h) ? nameOf(system, h) : ownEntities(system.bundle).find((c) => c.id === h.is)?.name ?? "",
    in: isOwn(h) || inNone(system.bundle, [h]).length ? LIVES : h.in, name: nameOf(system, h), revision: h.revision, values: filledIn(system.bundle, h.is, h.values, all) as HeldThing["values"],
    ...(h.system ? { system: true as const } : {}), ...(isTemplate(system.bundle, h.is) ? { template: true as const } : {}), ...sourceOf(system, h, all) });
/** What it was made from, while the world still has that. */
const sourceOf = (system: PlayedSystem, h: Kept, all: Kept[]): Pick<HeldThing, "source"> => { const from = h.source && all.find((x) => x.id === h.source); return from ? { source: { id: from.id, name: nameOf(system, from) } } : {}; };
const ref = (s: AuthoringScope) => ({ worldId: s.worldId, campaignId: s.level === "campaign" ? s.campaignId : null });
const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};

@Controller(["worlds/:w/holds", "worlds/:w/campaigns/:c/holds"])
export class WorldHoldsController {
  constructor(@Inject(REPOS) private readonly repos: Repos, @Inject(DRAFTS) private readonly drafts: Drafts) {}
  private scope = (req: unknown) => signed(req).scope as AuthoringScope;
  /** Where each thing is on a map: its placements, and the name of the map each is on. */
  private async placed(s: AuthoringScope) {
    const [placements, levels, locations] = await Promise.all([this.repos.authoring.list(s, "placement"), this.repos.authoring.list(s, "level"), this.repos.authoring.list(s, "location")]);
    const to = (f: { links: { kind: string; to: string }[] } | undefined, kind: string) => f?.links.find((l) => l.kind === kind)?.to;
    return placements.flatMap((p) => {
      const thing = to(p, "thing"), level = levels.find((l) => l.id === to(p, "level")), at = locations.find((l) => l.id === to(level, "location"));
      return thing ? [{ thing, id: p.id, base: p.base, map: [at?.fields.name, level?.fields.name].filter(Boolean).join(", ") }] : [];
    });
  }
  private announce(s: AuthoringScope, id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind: "thing", id, revision }, removed });
  }
  /** The fields to keep, or a 400 that says what's wrong with one. */
  private kept(system: PlayedSystem, h: Held, all: Kept[]) {
    const bad = cantFill(system.bundle, h.is, h.values) ?? cantPick(system.bundle, h, all);
    if (bad) throw invalid(bad);
    // What a condition is given that's in the world is kept as a link, not in it.
    const its = new Set(libraryOf(system.bundle).map((x) => x.id)), given = picksIn(system.bundle, h.is, h.values).filter((p) => p.asks && !its.has(p.id)), alone = (key: string, v: unknown) => { const mine = given.filter((p) => p.key === key), c = v as { with: Record<string, unknown> }; return mine.length ? { ...c, with: Object.fromEntries(Object.entries(c.with).filter(([k]) => !mine.some((p) => p.at === k))) } : v; };
    /** What a field has that the system comes with, each where it is. */
    const fromSystem = (v: unknown): unknown => (typeof v === "string" ? (its.has(v) ? v : undefined) : Array.isArray(v) ? (v.some((x) => its.has(x)) ? v.map((x) => (its.has(x) ? x : null)) : undefined) : v && typeof v === "object" ? ((of) => (Object.keys(of).length ? of : undefined))(Object.fromEntries(Object.entries(v).filter(([, x]) => its.has(x as string)))) : undefined);
    // One that starts with something says when it has nothing.
    const begins = new Set(blanksOf(system.bundle, h.is).filter((b) => isPicked(b) && b.starts !== null).map((b) => b.key));
    const links = linksOf(system, h.is, h.values, its), picks = new Set(blanksOf(system.bundle, h.is).filter(isPicked).map((b) => b.key));
    return { name: nameOf(system, h), links, values: Object.fromEntries(Object.entries(h.values).flatMap(([k, v]) => { const kept = picks.has(k) ? fromSystem(v) ?? (begins.has(k) && !Object.keys((typeof v === "string" ? [v] : v) ?? {}).length ? v : undefined) : alone(k, v); return kept === undefined ? [] : [[k, asSystems(kept, its)]]; })) as Record<string, never>, things: picks, picks: new Set([...picks, ...blanksOf(system.bundle, h.is).filter((b) => b.type === "condition").map((b) => b.key)]) };
  }

  @Get()
  async lists(@Req() req: unknown): Promise<HeldList[]> {
    const s = this.scope(req), [system, held, placed] = await Promise.all([systemIn(this.repos, s), heldIn(this.repos, s), this.placed(s)]);
    return inLists(system.bundle, held).map(({ list, things }) => ({
      key: list.key, label: list.label, ...(list.characters ? { characters: true as const } : {}), can: list.can.map((c) => ({ ...c, blanks: blanksOf(system.bundle, c.id) })),
      things: things.map((t) => view(system, t.held, held, [...new Set(placed.filter((p) => p.thing === t.held.id).map((p) => p.map))])).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)),
    }));
  }

  /** What's in none of World's lists, as one more: what was made where it lives, and every entity something can be. */
  @Get("loose")
  async loose(@Req() req: unknown): Promise<HeldList> {
    const s = this.scope(req), [system, held, placed] = await Promise.all([systemIn(this.repos, s), heldIn(this.repos, s), this.placed(s)]);
    return { key: LIVES, label: "", can: ownEntities(system.bundle).map((c) => ({ ...c, blanks: blanksOf(system.bundle, c.id) })),
      things: inNone(system.bundle, held).map((h) => view(system, h, held, [...new Set(placed.filter((p) => p.thing === h.id).map((p) => p.map))])).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id)) };
  }

  /** The system's conditions, for a field that holds one, and how each thing they or a new one can take is given. */
  @Get("asks")
  async asks(@Req() req: unknown): Promise<HeldAsks> {
    const { bundle } = await systemIn(this.repos, this.scope(req)), b = gatherConditions(bundle), types = vocabularyOf(b).types.map((t) => t.id);
    const conditions = systemConditions(bundle);
    return { conditions, types: Object.fromEntries([...new Set([...types, ...conditions.flatMap((c) => c.inputs.map((i) => i.type))])].map((t) => [t, inputBlank(bundle, { id: "", name: "", type: t })])) };
  }

  /** World's own fields, and in a campaign Campaign's, as they are before anyone fills them in or as they were last saved. */
  @Get("own")
  async own(@Req() req: unknown): Promise<WorldsOwn> {
    const s = this.scope(req), [system, held] = await Promise.all([systemIn(this.repos, s), heldIn(this.repos, s)]);
    const its = (own: Own) => {
      const of = worldsOwn(system.bundle, own);
      if (!of) return null;
      return { of, thing: this.itself(of.blanks, view(system, this.ownIn(held, own, of.id), held)) };
    };
    return { own: its(WORLDS_OWN), campaign: s.level === "campaign" ? its(CAMPAIGNS_OWN) : null };
  }
  /** The world or the campaign with only the fields that are filled in for it itself. */
  private itself = (blanks: { key: string }[], thing: HeldThing): HeldThing => ({ ...thing, values: Object.fromEntries(blanks.flatMap((b) => (b.key in thing.values ? [[b.key, thing.values[b.key]!]] : []))) });
  private ownIn = (held: Kept[], own: Own, is: string): Kept => held.find((h) => h.in === own && h.is === is) ?? { id: "", in: own, is, values: {}, revision: 0 };

  @Put("own")
  @Needs({ changes: true })
  saveOwn(@Req() req: unknown, @Body() body: unknown): Promise<HeldThing> { return this.ownSaved(req, body, WORLDS_OWN); }
  @Put("own/campaign")
  @Needs({ changes: true })
  async saveCampaignsOwn(@Req() req: unknown, @Body() body: unknown): Promise<HeldThing> {
    if (this.scope(req).level !== "campaign") throw notFound();
    return this.ownSaved(req, body, CAMPAIGNS_OWN);
  }
  private async ownSaved(req: unknown, body: unknown, own: Own): Promise<HeldThing> {
    const { values } = ChangeHeld.parse(body), s = this.scope(req), [system, held] = await Promise.all([systemIn(this.repos, s), heldIn(this.repos, s)]), of = worldsOwn(system.bundle, own);
    if (!of) throw notFound();
    const other = Object.keys(values).find((k) => !of.blanks.some((b) => b.key === k));
    if (other) throw invalid(`There's no field called ${other} to fill in.`);
    const now = this.ownIn(held, own, of.id), base = ifMatch(req);
    return this.itself(of.blanks, await (now.id ? this.saved(s, system, held, now.id, base, own === CAMPAIGNS_OWN ? startMoved(system.bundle, filledIn(system.bundle, now.is, now.values, held), values) : values) : this.made(s, system, held, { in: own, is: of.id, values })));
  }

  @Post()
  @Needs({ changes: true })
  async add(@Req() req: unknown, @Body() body: unknown): Promise<HeldThing> {
    const h = CreateHeld.parse(body), s = this.scope(req), [system, all] = await Promise.all([systemIn(this.repos, s), heldIn(this.repos, s)]);
    if (typeof h.in !== "string") return h.from ? this.copyIn(s, system, all, h.in, h.from, h) : this.madeIn(s, system, all, h.in, { is: h.is, values: h.values });
    if (h.from) throw invalid("A copy is made in a field of something, not in one of the world's lists.");
    const at = h.in, list = worldLists(system.bundle).find((l) => l.key === at);
    if (!list) throw invalid("The world's system has no such list on its World.");
    if (!list.can.some((c) => c.id === h.is)) throw invalid(`${list.label} can't have one of those.`);
    return this.made(s, system, all, { ...h, in: at });
  }
  /** One made in a field of another, or of the world or the campaign itself, which has it from then on. */
  private async madeIn(s: AuthoringScope, system: PlayedSystem, all: Kept[], at: { thing: string | null; field: string; under: string | null }, h: Pick<Held, "is" | "values">): Promise<HeldThing> {
    const itself: Own | null = at.thing === null ? WORLDS_OWN : at.thing === CAMPAIGNS_OWN && s.level === "campaign" ? CAMPAIGNS_OWN : null;
    const own = itself ? worldsOwn(system.bundle, itself) : undefined, owner = itself ? own && this.ownIn(all, itself, own.id) : all.find((x) => x.id === at.thing && !isOwn(x) && x.in !== LIBRARY);
    if (!owner) throw notFound();
    const b = (own ? own.blanks : blanksOf(system.bundle, owner.is)).find((x) => x.key === at.field);
    if (b?.type !== "pick") throw invalid("There's no such field to make one in.");
    if (!b.of.includes(h.is)) throw invalid(`${b.label} can't have one of those.`);
    if (b.keys ? !at.under || !b.keys.includes(at.under) : at.under !== null) throw invalid(`Say which of ${b.label} it's for.`);
    const now = filledIn(system.bundle, owner.is, owner.values, all), was = now[b.key], has = b.keys ? (was as Record<string, unknown> | null)?.[at.under!] : b.many ? null : was;
    if (has) throw invalid(`${b.label} already has one. Take it out first.`);
    const having = (id: string) => ({ ...now, [b.key]: b.keys ? { ...(was as object | null), [at.under!]: id } : b.many ? [...((was as unknown[] | null) ?? []), id] : id });
    const mine = Object.keys(now).filter((k) => !own || own.blanks.some((x) => x.key === k)), values = (id: string) => Object.fromEntries(Object.entries(having(id)).filter(([k]) => mine.includes(k)));
    // It has to go there before it's made.
    // A template made here is this one's own, not one for others to be copied from.
    // A character goes with the characters, even when there's a list of creatures that could have it.
    const could = isTemplate(system.bundle, h.is) ? [] : worldLists(system.bundle).filter((l) => l.can.some((c) => c.id === h.is)), list = (could.find((l) => l.characters) ?? could[0])?.key ?? LIVES, bad = cantFill(system.bundle, h.is, h.values) ?? cantPick(system.bundle, { ...owner, values: values("new") }, [...all, { id: "new", in: list, ...h, revision: 0 }]);
    if (bad) throw invalid(bad);
    const made = await this.made(s, system, all, { in: list, ...h }), held = [...all, { id: made.id, in: list, ...h, revision: made.revision }];
    try {
      await (owner.id ? this.saved(s, system, held, owner.id, owner.revision, values(made.id)) : this.made(s, system, held, { in: owner.in, is: owner.is, values: values(made.id) }));
    } catch (e) {
      await this.unmake(s, [made]);
      throw e;
    }
    return made;
  }
  /** A copy of a template in a field of another thing, but for these values: as when it's chosen there, then changed. */
  private async copyIn(s: AuthoringScope, system: PlayedSystem, all: Kept[], at: { thing: string | null; field: string; under: string | null }, from: string, h: Pick<Held, "is" | "values">): Promise<HeldThing> {
    const owner = all.find((x) => x.id === at.thing), of = all.find((x) => x.id === from), b = owner && blanksOf(system.bundle, owner.is).find((x) => x.key === at.field);
    if (!owner || !of) throw notFound();
    if (of.is !== h.is || !isTemplate(system.bundle, of.is)) throw invalid("That isn't a template of one of those.");
    if (b?.type !== "pick" || !b.many) throw invalid("There's no field with several of those to put a copy in.");
    const bad = cantFill(system.bundle, h.is, h.values);
    if (bad) throw invalid(bad);
    const had = (filledIn(system.bundle, owner.is, owner.values, all)[b.key] as string[] | null) ?? [], now = await this.saved(s, system, all, owner.id, owner.revision, { ...owner.values, [b.key]: [...had, from] });
    const held = await heldIn(this.repos, s), copy = held.find((x) => x.id === (now.values[b.key] as string[]).at(-1))!;
    try {
      return await this.saved(s, system, held, copy.id, copy.revision, { ...copy.values, ...h.values });
    } catch (e) {
      await this.saved(s, system, held, owner.id, now.revision, { ...owner.values, [b.key]: had });
      throw e;
    }
  }
  private async unmake(s: AuthoringScope, things: { id: string; revision: number }[]) {
    for (const x of things) if (!("system" in x)) {
      await this.repos.authoring.remove(s, "thing", x.id as ArtifactId, x.revision);
      this.announce(s, x.id, x.revision + 1, true);
    }
  }
  /** Does this with what's to be kept once each template chosen in it is a copy of its own. If it can't be, the copies go again. */
  private async withCopies<T>(s: AuthoringScope, system: PlayedSystem, all: Kept[], h: Held, keep: (values: Held["values"], all: Kept[]) => Promise<T>): Promise<T> {
    this.kept(system, h, all);
    const { values, copies } = copiesFor(system.bundle, all, h), ids = new Map<string, string>(), made: Kept[] = [];
    try {
      for (const c of copies) {
        const own = { in: LIVES, is: c.is, values: renamed(system.bundle, c.is, c.values, ids) }, { name, values: plain, links } = this.kept(system, { id: "", ...own }, [...all, ...made]);
        const x = await this.repos.authoring.create(s, { kind: "thing", fields: { name, in: own.in, is: own.is, values: plain }, links: [...links, ...(all.some((x) => x.id === c.from && x.system) ? [] : [{ kind: SOURCE, to: c.from as ArtifactId }])] }); // what the system comes with is nothing of the world's to link to
        ids.set(c.id, x.id);
        made.push(keptOf(x));
        this.announce(s, x.id, x.base);
      }
      return await keep(renamed(system.bundle, h.is, values, ids), [...all, ...made]);
    } catch (e) {
      await this.unmake(s, made.reverse());
      throw e;
    }
  }
  private async made(s: AuthoringScope, system: PlayedSystem, all: Kept[], h: Omit<Held, "id">): Promise<HeldThing> {
    return this.withCopies(s, system, all, { id: "", ...h }, async (own, all) => {
      const { name, values, links } = this.kept(system, { id: "", ...h, values: own }, all);
      const made = await this.repos.authoring.create(s, { kind: "thing", fields: { name, in: h.in, is: h.is, values }, links });
      this.announce(s, made.id, made.base);
      return view(system, keptOf(made), all);
    });
  }

  @Patch(":id")
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<HeldThing> {
    const { values } = ChangeHeld.parse(body), s = this.scope(req), [system, held] = await Promise.all([systemIn(this.repos, s), heldIn(this.repos, s)]);
    return this.saved(s, system, held, id, ifMatch(req), values);
  }
  private async saved(s: AuthoringScope, system: PlayedSystem, held: Kept[], id: string, base: number, values: Held["values"]): Promise<HeldThing> {
    const now = await this.repos.authoring.get(s, "thing", id as ArtifactId);
    if (!now) throw notFound();
    const was = asNow(system.bundle, keptOf(now)), gone = new Set(wasIn(system.bundle, was.is).map(([, key]) => key));
    return this.withCopies(s, system, held, { ...was, values }, async (own, held) => {
      const next = this.kept(system, { ...was, values: own }, held);
      // What isn't on its form, because the system has no field for it any more, stays as it was; what's gone from the world doesn't.
      const others = now.links.filter((l) => !next.picks.has(fieldOf(l.kind) ?? "") && !gone.has(fieldOf(l.kind) ?? "") && held.some((h) => h.id === l.to)).map(({ kind, to, attrs }) => ({ kind, to, attrs }) as LinkInput);
      const changed = await this.repos.authoring.revise(s, "thing", id as ArtifactId, base, { fields: { name: next.name, values: { ...Object.fromEntries(Object.entries(now.fields.values).filter(([k]) => !gone.has(k) && !next.things.has(k))), ...next.values } }, links: [...others, ...next.links] });
      this.announce(s, changed.id, changed.base);
      // A copy is only for what it was made for, so one that's taken out is gone.
      const left = leftBy(system.bundle, held, was, keptOf(changed));
      await this.unmake(s, held.filter((x) => left.includes(x.id)));
      return view(system, keptOf(changed), held.filter((x) => !left.includes(x.id)));
    });
  }

  /** A level's picture is this far across: what's drawn on it stays where it is on the picture. All of it is changed, or none. */
  @Put(":id/scale")
  @Needs({ changes: true })
  async scale(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<HeldThing[]> {
    const { across } = ScaleLevel.parse(body), s = this.scope(req), base = ifMatch(req), [system, held] = await Promise.all([systemIn(this.repos, s), heldIn(this.repos, s)]), to = rescaled(system.bundle, held, id, across), at = new Map(held.map((h) => [h.id, h]));
    if (!to) throw notFound();
    const done: HeldThing[] = [];
    try {
      // The level first: when someone else changed it meanwhile, nothing else is.
      for (const x of [to.at(-1)!, ...to.slice(0, -1)]) done.push(await this.saved(s, system, held, x.id, x.id === id ? base : at.get(x.id)!.revision, x.values));
    } catch (e) {
      for (const x of done) await this.saved(s, system, held, x.id, x.revision, filledIn(system.bundle, x.is, at.get(x.id)!.values, held));
      throw e;
    }
    return [...done.slice(1), done[0]!];
  }

  /** Puts something on a level by its token, moves it there, or takes it off the one it's on: its token's position is filled in, and the level has it. */
  @Put(":id/on")
  @Needs({ changes: true })
  async putOn(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<IsOn> {
    const on = PutOn.parse((body as { on?: unknown } | null)?.on), s = this.scope(req), system = await systemIn(this.repos, s), { bundle } = system, all = await heldIn(this.repos, s), thing = all.find((x) => x.id === id && !isOwn(x) && x.in !== LIBRARY);
    if (!thing) throw notFound();
    const token = tokenIn(bundle, thing.is), places = (x: Held) => blanksOf(bundle, x.is).filter((b) => b.place === "placed" && b.many), of = (x: Held, key: string, held = all) => ((filledIn(bundle, x.is, x.values, held)[key] as string[] | null) ?? []);
    if (!token) throw invalid("That has no token, so it can't be put on a level.");
    const was = all.flatMap((x) => (isOwn(x) || x.in === LIBRARY ? [] : places(x).filter((b) => of(x, b.key).includes(id)).map((b) => ({ x, key: b.key }))))[0], to = on && all.find((x) => x.id === on.level.id), key = on?.level.field;
    if (on && (!to || !places(to).some((b) => b.key === key && b.of.includes(thing.is)))) throw invalid("That can't be put there.");
    const stays = !!was && !!on && was.x.id === to!.id && was.key === key, seen = (held: Kept[], x: string | undefined) => { const h = held.find((y) => y.id === x); return h ? view(system, h, held) : null; };
    // A copy is only for the level it was made on, so it'd be gone when that lets go of it.
    if (was && on && !stays && inNone(bundle, [thing]).length) throw invalid(`${nameOf(system, thing)} is only on ${nameOf(system, was.x)}.`);
    if (was && !stays) await this.saved(s, system, all, was.x.id, was.x.revision, { ...filledIn(bundle, was.x.is, was.x.values, all), [was.key]: of(was.x, was.key).filter((x) => x !== id) });
    let held = await heldIn(this.repos, s);
    if (on && !stays) { const l = held.find((x) => x.id === to!.id)!; await this.saved(s, system, held, l.id, l.revision, { ...filledIn(bundle, l.is, l.values, held), [key!]: [...of(l, key!, held), id] }); held = await heldIn(this.repos, s); }
    const there = on ? of(held.find((x) => x.id === to!.id)!, key!, held) : [], it = on && !stays ? held.find((x) => x.id === there.at(-1)) : held.find((x) => x.id === id);
    // A second of the same is told apart by a number.
    const name = blanksOf(bundle, thing.is).find((b) => b.key === "name" && b.type === "text" && !b.many && !b.keys);
    if (it && it.id !== id && name) {
      const others = there.filter((x) => x !== it.id).map((x) => nameOf(system, held.find((h) => h.id === x)!)), called = numberedIn(nameOf(system, thing), others);
      if (called !== nameOf(system, it)) await this.saved(s, system, held, it.id, it.revision, { ...filledIn(bundle, it.is, it.values, held), [name.key]: called });
      held = await heldIn(this.repos, s);
    }
    if (it) {
      const now = held.find((x) => x.id === it.id)!, had = held.find((x) => x.id === filledIn(bundle, now.is, now.values, held)[token.key]), at = { [token.position]: on?.at ?? null };
      if (had && (on || filledIn(bundle, had.is, had.values, held)[token.position])) await this.saved(s, system, held, had.id, had.revision, { ...filledIn(bundle, had.is, had.values, held), ...at });
      else if (!had && on) await this.madeIn(s, system, held, { thing: now.id, field: token.key, under: null }, { is: token.is, values: at });
      held = await heldIn(this.repos, s);
    }
    const now = it && held.find((x) => x.id === it.id);
    return { thing: now ? view(system, now, held) : view(system, thing, held), token: now ? seen(held, String(filledIn(bundle, now.is, now.values, held)[token.key])) : null, level: seen(held, to?.id ?? was?.x.id), left: on && was && !stays ? seen(held, was.x.id) : null };
  }

  /** Puts something to find on a level: a new one, or one the world has. All of it, or none. */
  @Post(":id/placements")
  @Needs({ changes: true })
  async place(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<PlacedFind> {
    const { at, ...what } = PlaceFind.parse(body), { of: _, by: placement, ...is } = await this.putIn(this.scope(req), id, what, (bundle, level) => { const p = placementIn(bundle, level); return p && { ...p, with: { [p.position]: at } }; }, true);
    return { placement, ...is };
  }
  /** Has a discovery grant something, and says who it goes to: a new one, or one the world has. All of it, or none. */
  @Post(":id/grants")
  @Needs({ changes: true })
  async grant(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown): Promise<AddedGrant> {
    const { to, ...what } = AddGrant.parse(body), { of: discovery, by: grant, ...is } = await this.putIn(this.scope(req), id, what, (bundle, discovery) => { const g = grantsIn(bundle, discovery); return g && { ...g, with: { [g.recipient]: to } }; });
    return { discovery, grant, ...is };
  }
  /** Something in one of these, a level or a discovery, by a thing that says what it is: a placement or a grant. `by` is that, `with` what else it says, and `of` what has it. */
  private async putIn(s: AuthoringScope, id: string, what: { is: string } | { from: string }, how: (bundle: object, is: string) => { key: string; is: string; thing: string; of: string[]; with: Record<string, unknown> } | undefined, numbered = false): Promise<{ of: HeldThing; by: HeldThing; thing: HeldThing; parts: HeldThing[] }> {
    const system = await systemIn(this.repos, s), { bundle } = system, all = await heldIn(this.repos, s), there = (x: string) => all.find((h) => h.id === x && !isOwn(h) && h.in !== LIBRARY), into = there(id), from = "from" in what ? there(what.from) : undefined;
    if (!into || ("from" in what && !from)) throw notFound();
    const p = how(bundle, into.is), is = from?.is ?? (what as { is: string }).is, filled = (h: Held, held = all) => filledIn(bundle, h.is, h.values, held), ids = (h: Held, key: string, held = all) => (filled(h, held)[key] as string[] | null) ?? [];
    if (!p?.of.includes(is)) throw invalid("That can't be put there.");
    const answer = async (by: string) => {
      const held = await heldIn(this.repos, s), the = (x: unknown) => held.find((h) => h.id === x)!, thing = the(filled(the(by), held)[p.thing]);
      return { of: view(system, the(id), held), by: view(system, the(by), held), thing: view(system, thing, held), parts: [...new Set(hasIn(bundle, thing.is, filled(thing, held)).map((x) => x.id))].flatMap((x) => { const h = the(x); return h && h.in !== LIBRARY ? [view(system, h, held)] : []; }) };
    };
    // There's only one of what isn't a template, so it's moved from the level it's on or the discovery that grants it.
    const was = from && !isTemplate(bundle, from.is) ? all.flatMap((h) => (isOwn(h) || h.in === LIBRARY ? [] : [placementIn(bundle, h.is), grantsIn(bundle, h.is)]).flatMap((k) => (k ? ids(h, k.key).flatMap((x) => { const by = there(x); return by && filled(by)[k.thing] === from.id ? [{ of: h, key: k.key, by }] : []; }) : [])))[0] : undefined;
    if (was?.of.id === id && was.key === p.key) return answer((await this.saved(s, system, all, was.by.id, was.by.revision, { ...filled(was.by), ...p.with })).id);
    const made = from ? null : await this.made(s, system, all, { in: LIVES, is, values: {} }), held = made ? await heldIn(this.repos, s) : all;
    let by: HeldThing;
    try {
      by = await this.madeIn(s, system, held, { thing: id, field: p.key, under: null }, { is: p.is, values: { ...p.with, [p.thing]: from?.id ?? made!.id } as Held["values"] });
    } catch (e) {
      if (made) await this.unmake(s, [made]);
      throw e;
    }
    try {
      if (was) await this.saved(s, system, await heldIn(this.repos, s), was.of.id, was.of.revision, { ...filled(was.of), [was.key]: ids(was.of, was.key).filter((x) => x !== was.by.id) });
      // A second of the same on a level is told apart by a number.
      const now = await heldIn(this.repos, s), it = now.find((h) => h.id === by.values[p.thing])!, name = blanksOf(bundle, is).find((b) => b.key === "name" && b.type === "text" && !b.many && !b.keys);
      if (numbered && from && it.id !== from.id && name) {
        const others = ids(now.find((h) => h.id === id)!, p.key, now).flatMap((x) => { const h = x === by.id ? undefined : now.find((y) => y.id === filled(now.find((z) => z.id === x)!, now)[p.thing]); return h ? [nameOf(system, h)] : []; }), called = numberedIn(nameOf(system, from), others);
        if (called !== nameOf(system, it)) await this.saved(s, system, now, it.id, it.revision, { ...filled(it, now), [name.key]: called });
      }
    } catch (e) {
      const now = await heldIn(this.repos, s), l = now.find((h) => h.id === id)!;
      await this.saved(s, system, now, id, l.revision, { ...filled(l, now), [p.key]: ids(l, p.key, now).filter((x) => x !== by.id) });
      throw e;
    }
    return answer(by.id);
  }

  @Delete(":id")
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req), base = ifMatch(req), [system, all] = await Promise.all([systemIn(this.repos, s), heldIn(this.repos, s)]), [, ...inside] = goesWith(system.bundle, all, id);
    await this.repos.authoring.remove(s, "thing", id as ArtifactId, base);
    this.announce(s, id, base + 1, true);
    // What lives only in it goes with it.
    await this.unmake(s, all.filter((x) => inside.includes(x.id)));
    // None of them is on any map any more either.
    for (const p of (await this.placed(s)).filter((x) => x.thing === id || inside.includes(x.thing))) {
      await this.repos.authoring.remove(s, "placement", p.id, p.base);
      this.drafts.changed({ ref: { scope: ref(s), kind: "placement", id: p.id, revision: p.base + 1 }, removed: true });
    }
  }
}

export const WORLD_HOLDS_CONTROLLERS = [WorldHoldsController];
