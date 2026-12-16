import { Body, Controller, Delete, Get, HttpCode, Inject, Patch, Post, Req } from "@nestjs/common";
import {
  AMBIENT_DEFAULTS, CONTROL_DEFAULTS, ChangeAmbient, ChangeControl, ChangeLight, ChangeMapEffect, ChangeNote, ChangeSound, ChangeTile,
  CreateAmbient, CreateControl, CreateLight, CreateMapEffect, CreateNote, CreateSound, CreateTile, EFFECT_DEFAULTS, IF_MATCH, LIGHT_DEFAULTS,
  NOTE_DEFAULTS, SOUND_DEFAULTS,
  type Light, type LightFields, type MapEffect, type MapEffectFields, type ScopeRef, type Tile, type TileFields,
} from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import {
  VIEW_SECONDS, getMedia, invalid, mediaKey, notFound,
  type AuthoringScope, type CampaignScope, type FoldedArtifact, type FoldedLink, type ObjectStore, type WorldScope,
} from "@wanderlust/services";
import type { z } from "zod";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, OBJECTS, REPOS, type Drafts, type Repos } from "./deps.ts";

/**
 * F4c's calls: a level's tiles, lights and map effects in a world's or a campaign's draft, read in a run as its
 * campaign version has them (packages/contracts/src/f4c.ts, docs/spec/f4-tasks.md). The level each is on and a tile's
 * image are links ("level", "image"); the rest are its own fields. One set of routes serves all three: each lists its
 * three paths, and which part it is comes from the path.
 */

type PartKind = "tile" | "light" | "map_effect" | "sound" | "note" | "control";
type Fields = TileFields | LightFields | MapEffectFields | Record<string, unknown>;
type Answer = Tile | Light | MapEffect | Record<string, unknown>;
type Spec = {
  kind: PartKind; path: string; what: string;
  create: z.ZodType<{ fields: Record<string, unknown> }>; change: z.ZodType<{ fields: Record<string, unknown> }>;
  defaults: Record<string, unknown>;
  /** Field names kept in the artifact (the rest are links). */
  stored: readonly string[];
  /** Fields given by links: each name, its link kind, and whether there are many. */
  linked?: { field: string; link: string; many?: (f: Record<string, unknown>) => string[] }[];
  /** F4d: sounds of one kind (positional, or ambient playlists) share the "sound" artifact kind, told apart by a field. */
  marked?: { field: string; value: boolean };
  /** Fields that are stored another way (an ambient sound's clips: "clip" links in order, their modes in "modes"). */
  toStored?: (f: Record<string, unknown>) => Record<string, unknown>;
  fromStored?: (raw: Record<string, unknown>, links: FoldedLink[]) => Record<string, unknown>;
};
type Clip = { audio: string; mode: string };
const SPECS: Spec[] = [
  { kind: "tile", path: "tiles", what: "tile", create: CreateTile as never, change: ChangeTile as never, defaults: { rotation: 0 }, stored: ["x", "y", "width", "height", "rotation", "order"], linked: [{ field: "image", link: "image" }] },
  { kind: "light", path: "lights", what: "light", create: CreateLight as never, change: ChangeLight as never, defaults: LIGHT_DEFAULTS, stored: ["kind", "at", "radius", "angle", "spread", "colour", "flicker", "on", "name"] },
  { kind: "map_effect", path: "map-effects", what: "map effect", create: CreateMapEffect as never, change: ChangeMapEffect as never, defaults: EFFECT_DEFAULTS, stored: ["look", "area", "intensity", "on", "name"] },
  // F4d
  { kind: "sound", path: "ambient", what: "ambient sound", create: CreateAmbient as never, change: ChangeAmbient as never, defaults: AMBIENT_DEFAULTS, stored: ["name", "volume"],
    marked: { field: "ambient", value: true }, linked: [{ field: "clips", link: "clip", many: (f) => ((f.clips ?? []) as Clip[]).map((c) => c.audio) }],
    toStored: (f) => ("clips" in f ? { modes: ((f.clips ?? []) as Clip[]).map((c) => c.mode) } : {}),
    fromStored: (raw, links) => { const modes = (raw.modes ?? []) as string[]; return { clips: pick(links, "clip").map((audio, i) => ({ audio, mode: modes[i] ?? "loop" })) }; } },
  { kind: "sound", path: "sounds", what: "sound", create: CreateSound as never, change: ChangeSound as never, defaults: SOUND_DEFAULTS, stored: ["at", "reach", "volume", "loop", "name"],
    marked: { field: "ambient", value: false }, linked: [{ field: "audio", link: "audio" }] },
  { kind: "note", path: "notes", what: "note", create: CreateNote as never, change: ChangeNote as never, defaults: NOTE_DEFAULTS, stored: ["a", "b", "text"] },
  { kind: "control", path: "controls", what: "control", create: CreateControl as never, change: ChangeControl as never, defaults: CONTROL_DEFAULTS, stored: ["edge", "label", "icon"], linked: [{ field: "script", link: "script" }] },
];
const paths = (shape: (p: string) => string) => SPECS.map((s) => shape(s.path));
/** Which part a call is for, from its path's segments. */
function specOf(req: unknown): Spec {
  const segments = String((req as { path?: string; url?: string }).path ?? (req as { url?: string }).url ?? "").split("?")[0].split("/");
  const s = SPECS.find((x) => segments.includes(x.path));
  if (!s) throw notFound();
  return s;
}

const pick = (links: FoldedLink[], kind: string) => links.filter((l) => l.kind === kind).map((l) => l.to as string);
const origin = (f: { overlaid: boolean; origin: string }) => (f.overlaid ? "changed-here" : f.origin === "campaign" ? "campaign" : "world") as Tile["origin"];
const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};
const ref = (s: AuthoringScope): ScopeRef => ({ worldId: s.worldId, campaignId: s.level === "campaign" ? s.campaignId : null });

function fieldsOf(sp: Spec, f: FoldedArtifact<PartKind>): Fields {
  const raw = f.fields as Record<string, unknown>;
  const own = Object.fromEntries(sp.stored.map((k) => [k, raw[k] ?? sp.defaults[k] ?? (k === "order" ? 0 : null)]));
  const linked = Object.fromEntries((sp.linked ?? []).filter((l) => !l.many).map((l) => [l.field, pick(f.links, l.link)[0] ?? ""]));
  return { ...own, ...linked, ...(sp.fromStored?.(raw, f.links) ?? {}), level: pick(f.links, "level")[0] ?? "" } as Fields;
}
const linksOf = (sp: Spec, f: Record<string, unknown>) => [
  { kind: "level", to: f.level as ArtifactId },
  ...(sp.linked ?? []).flatMap((l) => (l.many ? l.many(f) : [f[l.field] as string]).map((to) => ({ kind: l.link, to: to as ArtifactId }))),
];
const onLevel = (f: FoldedArtifact<PartKind>, levelId: string) => pick(f.links, "level")[0] === levelId;
/** Whether an artifact of the spec's kind is one of its parts (F4d's two kinds of sound). */
const ofSpec = (sp: Spec, f: FoldedArtifact<PartKind>) => !sp.marked || Boolean((f.fields as Record<string, unknown>)[sp.marked.field]) === sp.marked.value;

class PartsRoutes {
  constructor(protected readonly repos: Repos, protected readonly drafts: Drafts, protected readonly store: ObjectStore | null) {}
  protected scope = (req: unknown) => signed(req).scope as AuthoringScope;
  protected param = (req: unknown, name: string) => String((req as { params: Record<string, string> }).params[name]);
  protected announce(s: AuthoringScope, kind: PartKind, id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind, id, revision }, removed });
  }
  protected async view(s: AuthoringScope, sp: Spec, f: FoldedArtifact<PartKind>): Promise<Answer> {
    const fields = fieldsOf(sp, f);
    const base = { id: f.id, fields, revision: f.base, origin: origin(f) };
    const url = async (id: unknown) => (id && this.store ? await this.store.viewUrl(mediaKey(s.worldId, id as ArtifactId), VIEW_SECONDS) : null);
    const x = fields as Record<string, unknown>;
    if (sp.kind === "tile") return { ...base, imageUrl: await url(x.image) } as Answer;
    if (sp.path === "sounds") return { ...base, audioUrl: await url(x.audio) };
    if (sp.path === "ambient") return { ...base, clipUrls: await Promise.all(((x.clips ?? []) as { audio: string }[]).map((c) => url(c.audio))) };
    if (sp.kind === "control") {
      const script = x.script ? await this.repos.authoring.get(s, "script", x.script as ArtifactId) : null;
      return { ...base, scriptName: script ? String((script.fields as Record<string, unknown>).name) : null };
    }
    return base as Answer;
  }
  protected async media(s: AuthoringScope, id: unknown, kind: "image" | "audio") {
    const m = id ? await getMedia(this.repos.authoring, this.repos.media, s as WorldScope, id as ArtifactId) : null;
    return m?.kind === kind;
  }
  protected async check(s: AuthoringScope, sp: Spec, f: Record<string, unknown>) {
    if (!(await this.repos.authoring.get(s, "level", f.level as ArtifactId))) throw invalid("There's no such level here.");
    if (sp.kind === "tile" && !(await this.media(s, f.image, "image"))) throw invalid("A tile's picture is an image of the world's media: choose one.");
    if (sp.path === "sounds" && !(await this.media(s, f.audio, "audio"))) throw invalid("A sound plays a clip of the world's media: choose one.");
    if (sp.path === "ambient") {
      const clips = (f.clips ?? []) as Clip[];
      if (new Set(clips.map((c) => c.audio)).size < clips.length) throw invalid("A clip is in an ambient sound once.");
      for (const c of clips) if (!(await this.media(s, c.audio, "audio"))) throw invalid("An ambient sound's clips are clips of the world's media: choose them there.");
    }
    if (sp.kind === "control" && !(f.script && (await this.repos.authoring.get(s, "script", f.script as ArtifactId)))) throw invalid("A control runs one of the world's scripts: choose one.");
    if (sp.kind === "map_effect" && f.area) {
      const { a, b } = f.area as { a: { x: number; y: number }; b: { x: number; y: number } };
      if (a.x === b.x || a.y === b.y) throw invalid("A map effect's area needs a width and a height (or no area: the whole map).");
    }
  }

  @Get(paths((p) => `levels/:id/${p}`))
  async list(@Req() req: unknown) {
    const s = this.scope(req), sp = specOf(req), id = this.param(req, "id");
    if (!(await this.repos.authoring.get(s, "level", id as ArtifactId))) throw notFound();
    const all = (await this.repos.authoring.list(s, sp.kind)).filter((f) => onLevel(f, id) && ofSpec(sp, f));
    const views = await Promise.all(all.map((f) => this.view(s, sp, f)));
    return sp.kind === "tile" ? (views as Tile[]).sort((a, b) => a.fields.order - b.fields.order) : views;
  }

  @Get(paths((p) => `${p}/:id`))
  async get(@Req() req: unknown) {
    const s = this.scope(req), sp = specOf(req);
    const f = await this.repos.authoring.get(s, sp.kind, this.param(req, "id") as ArtifactId);
    if (!f || !ofSpec(sp, f)) throw notFound();
    return this.view(s, sp, f);
  }

  @Post(paths((p) => p))
  @Needs({ changes: true })
  async create(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req), sp = specOf(req);
    const f: Record<string, unknown> = { ...sp.defaults, ...sp.create.parse(body).fields };
    if (sp.kind === "tile" && f.order === undefined) {
      const on = (await this.repos.authoring.list(s, "tile")).filter((x) => onLevel(x, f.level as string));
      f.order = on.length ? Math.max(...on.map((x) => Number((x.fields as Record<string, unknown>).order ?? 0))) + 1 : 0;
    }
    await this.check(s, sp, f);
    const own = { ...Object.fromEntries(sp.stored.map((k) => [k, f[k]])), ...(sp.toStored?.(f) ?? {}), ...(sp.marked ? { [sp.marked.field]: sp.marked.value } : {}) };
    const made = await this.repos.authoring.create(s, { kind: sp.kind, fields: own as never, links: linksOf(sp, f) });
    this.announce(s, sp.kind, made.id, made.base);
    return this.view(s, sp, made);
  }

  @Patch(paths((p) => `${p}/:id`))
  @Needs({ changes: true })
  async change(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req), sp = specOf(req), id = this.param(req, "id") as ArtifactId;
    const changes = sp.change.parse(body).fields;
    const current = await this.repos.authoring.get(s, sp.kind, id);
    if (!current) throw notFound();
    const f = { ...fieldsOf(sp, current), ...changes } as Record<string, unknown>;
    await this.check(s, sp, f);
    const revised = await this.repos.authoring.revise(s, sp.kind, id, ifMatch(req), {
      fields: { ...Object.fromEntries(sp.stored.filter((k) => k in changes).map((k) => [k, f[k]])), ...(sp.toStored?.(changes) ?? {}) } as never,
      ...((sp.linked ?? []).some((l) => l.field in changes) ? { links: linksOf(sp, f) } : {}),
    });
    this.announce(s, sp.kind, revised.id, revised.base);
    return this.view(s, sp, revised);
  }

  @Delete(paths((p) => `${p}/:id`))
  @HttpCode(204)
  @Needs({ changes: true })
  async remove(@Req() req: unknown) {
    const s = this.scope(req), sp = specOf(req), id = this.param(req, "id") as ArtifactId;
    const base = ifMatch(req);
    if (!(await this.repos.authoring.get(s, sp.kind, id))) throw notFound();
    await this.repos.authoring.remove(s, sp.kind, id, base);
    this.announce(s, sp.kind, id, base + 1, true);
  }
}

/** Why a level can't go yet because of its tiles, lights or map effects (F4c), or null. */
export async function partsOn(repos: Pick<Repos, "authoring">, s: AuthoringScope, levelId: string): Promise<string | null> {
  const counts = await Promise.all(SPECS.map(async (sp) => [sp.what, (await repos.authoring.list(s, sp.kind)).filter((f) => onLevel(f, levelId) && ofSpec(sp, f)).length] as const));
  const on = counts.filter(([, n]) => n > 0).map(([what, n]) => `${n === 1 ? (/^[aeiou]/.test(what) ? "an" : "a") : n} ${what}${n === 1 ? "" : "s"}`);
  if (!on.length) return null;
  const list = on.length === 1 ? on[0] : `${on.slice(0, -1).join(", ")} and ${on[on.length - 1]}`;
  return `it still has ${list} on it: remove ${counts.reduce((t, [, n]) => t + n, 0) === 1 ? "it" : "them"} first`;
}

@Controller("worlds/:w")
export class WorldPartsController extends PartsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts, @Inject(OBJECTS) store: ObjectStore | null) {
    super(repos, drafts, store);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignPartsController extends PartsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts, @Inject(OBJECTS) store: ObjectStore | null) {
    super(repos, drafts, store);
  }

  /** Back to the world's: the campaign's change to it is dropped. */
  @Delete(paths((p) => `${p}/:id/overlay`))
  @Needs({ changes: true })
  async revert(@Req() req: unknown) {
    const s = this.scope(req), sp = specOf(req);
    const back = await this.repos.authoring.revert(s as CampaignScope, sp.kind, this.param(req, "id") as ArtifactId, ifMatch(req));
    this.announce(s, sp.kind, back.id, back.base);
    return this.view(s, sp, back);
  }
}

/** Read as a run sees it (its pinned campaign version); the store refuses writes here. */
@Controller("worlds/:w/campaigns/:c/runs/:r")
export class RunPartsController extends PartsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts, @Inject(OBJECTS) store: ObjectStore | null) {
    super(repos, drafts, store);
  }
}

export const F4C_CONTROLLERS = [WorldPartsController, CampaignPartsController, RunPartsController];
