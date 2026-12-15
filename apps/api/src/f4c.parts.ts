import { Body, Controller, Delete, Get, HttpCode, Inject, Patch, Post, Req } from "@nestjs/common";
import {
  ChangeLight, ChangeMapEffect, ChangeTile, CreateLight, CreateMapEffect, CreateTile, EFFECT_DEFAULTS, IF_MATCH, LIGHT_DEFAULTS,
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

type PartKind = "tile" | "light" | "map_effect";
type Fields = TileFields | LightFields | MapEffectFields;
type Answer = Tile | Light | MapEffect;
type Spec = {
  kind: PartKind; path: "tiles" | "lights" | "map-effects"; what: string;
  create: z.ZodType<{ fields: Record<string, unknown> }>; change: z.ZodType<{ fields: Record<string, unknown> }>;
  defaults: Record<string, unknown>;
  /** Field names kept in the artifact (the rest are links). */
  stored: readonly string[];
};
const SPECS: Spec[] = [
  { kind: "tile", path: "tiles", what: "tile", create: CreateTile as never, change: ChangeTile as never, defaults: { rotation: 0 }, stored: ["x", "y", "width", "height", "rotation", "order"] },
  { kind: "light", path: "lights", what: "light", create: CreateLight as never, change: ChangeLight as never, defaults: LIGHT_DEFAULTS, stored: ["kind", "at", "radius", "angle", "spread", "colour", "flicker", "on", "name"] },
  { kind: "map_effect", path: "map-effects", what: "map effect", create: CreateMapEffect as never, change: ChangeMapEffect as never, defaults: EFFECT_DEFAULTS, stored: ["look", "area", "intensity", "on", "name"] },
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
  return { ...own, level: pick(f.links, "level")[0] ?? "", ...(sp.kind === "tile" ? { image: pick(f.links, "image")[0] ?? "" } : {}) } as Fields;
}
const linksOf = (sp: Spec, f: Record<string, unknown>) => [
  { kind: "level", to: f.level as ArtifactId },
  ...(sp.kind === "tile" ? [{ kind: "image", to: f.image as ArtifactId }] : []),
];
const onLevel = (f: FoldedArtifact<PartKind>, levelId: string) => pick(f.links, "level")[0] === levelId;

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
    if (sp.kind !== "tile") return base as Answer;
    const image = (fields as TileFields).image;
    return { ...base, imageUrl: image && this.store ? await this.store.viewUrl(mediaKey(s.worldId, image as ArtifactId), VIEW_SECONDS) : null } as Answer;
  }
  protected async check(s: AuthoringScope, sp: Spec, f: Record<string, unknown>) {
    if (!(await this.repos.authoring.get(s, "level", f.level as ArtifactId))) throw invalid("There's no such level here.");
    if (sp.kind === "tile") {
      const m = await getMedia(this.repos.authoring, this.repos.media, s as WorldScope, f.image as ArtifactId);
      if (!m || m.kind !== "image") throw invalid("A tile's picture is an image of the world's media: choose one.");
    }
    if (sp.kind === "map_effect" && f.area) {
      const { a, b } = f.area as { a: { x: number; y: number }; b: { x: number; y: number } };
      if (a.x === b.x || a.y === b.y) throw invalid("A map effect's area needs a width and a height (or no area: the whole map).");
    }
  }

  @Get(paths((p) => `levels/:id/${p}`))
  async list(@Req() req: unknown) {
    const s = this.scope(req), sp = specOf(req), id = this.param(req, "id");
    if (!(await this.repos.authoring.get(s, "level", id as ArtifactId))) throw notFound();
    const all = (await this.repos.authoring.list(s, sp.kind)).filter((f) => onLevel(f, id));
    const views = await Promise.all(all.map((f) => this.view(s, sp, f)));
    return sp.kind === "tile" ? (views as Tile[]).sort((a, b) => a.fields.order - b.fields.order) : views;
  }

  @Get(paths((p) => `${p}/:id`))
  async get(@Req() req: unknown) {
    const s = this.scope(req), sp = specOf(req);
    const f = await this.repos.authoring.get(s, sp.kind, this.param(req, "id") as ArtifactId);
    if (!f) throw notFound();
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
    const made = await this.repos.authoring.create(s, { kind: sp.kind, fields: Object.fromEntries(sp.stored.map((k) => [k, f[k]])) as never, links: linksOf(sp, f) });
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
      fields: Object.fromEntries(sp.stored.filter((k) => k in changes).map((k) => [k, f[k]])) as never,
      ...("image" in changes ? { links: linksOf(sp, f) } : {}),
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
  const counts = await Promise.all(SPECS.map(async (sp) => [sp.what, (await repos.authoring.list(s, sp.kind)).filter((f) => onLevel(f, levelId)).length] as const));
  const on = counts.filter(([, n]) => n > 0).map(([what, n]) => `${n === 1 ? "a" : n} ${what}${n === 1 ? "" : "s"}`);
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
