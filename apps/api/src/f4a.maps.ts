import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Patch, Post, Req } from "@nestjs/common";
import {
  ChangeLevel, ChangeLocation, CreateLevel, CreateLocation, IF_MATCH, LEVEL_DEFAULTS,
  type Level, type LevelFields, type Location, type LocationFields, type ScopeRef,
} from "@wanderlust/contracts";
import type { ArtifactId } from "@wanderlust/domain";
import {
  VIEW_SECONDS, getMedia, invalid, mediaKey, notFound,
  type AuthoringScope, type CampaignScope, type FoldedArtifact, type FoldedLink, type ObjectStore, type WorldScope,
} from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { Needs } from "./auth/needs.ts";
import { DRAFTS, OBJECTS, REPOS, type Drafts, type Repos } from "./deps.ts";
import { capital } from "./f2c.items.ts";
import { levelInUse } from "./f4b.structures.ts";
import { partsOn } from "./f4c.parts.ts";

/**
 * F4a's calls: locations and their levels in a world's or a campaign's draft, read in a run as its campaign version
 * has them (packages/contracts/src/f4a.ts, docs/spec/f4-tasks.md). A location's parent and a level's location and map
 * image are links (D14a), checked and read in the scope. Levels are ordered by position, bottom to top: a new level
 * goes above or below another, and the levels past it move up one. A level's map is an image of the world's media,
 * answered with a signed address to show it.
 */

const STORED = ["name", "description", "position", "perspective", "figureHeight", "pixelsPerFoot", "background", "illumination", "mapFeet"] as const;

const pick = (links: FoldedLink[], kind: string) => links.filter((l) => l.kind === kind).map((l) => l.to as string);
const origin = (f: { overlaid: boolean; origin: string }) => (f.overlaid ? "changed-here" : f.origin === "campaign" ? "campaign" : "world") as Level["origin"];
const ifMatch = (req: unknown): number => {
  const raw = ((req as { headers: Record<string, string | undefined> }).headers[IF_MATCH] ?? "").replace(/"/g, "").trim();
  if (!/^\d+$/.test(raw)) throw invalid("Name the revision you changed in If-Match.");
  return Number(raw);
};
const ref = (s: AuthoringScope): ScopeRef => ({ worldId: s.worldId, campaignId: s.level === "campaign" ? s.campaignId : null });

function locationFields(f: FoldedArtifact<"location">): LocationFields {
  const raw = f.fields as Record<string, unknown>;
  return { name: f.fields.name, description: (raw.description as string | undefined) ?? "", parent: pick(f.links, "parent")[0] ?? null };
}

function levelFields(f: FoldedArtifact<"level">): LevelFields {
  const raw = f.fields as Record<string, unknown>;
  const or = <K extends keyof typeof LEVEL_DEFAULTS>(k: K) => (raw[k] ?? LEVEL_DEFAULTS[k]) as LevelFields[K];
  return {
    name: f.fields.name, description: or("description"), location: pick(f.links, "location")[0] ?? "",
    position: (raw.position as number | undefined) ?? 0, perspective: or("perspective"), figureHeight: or("figureHeight"),
    map: pick(f.links, "map")[0] ?? null, pixelsPerFoot: or("pixelsPerFoot"), background: or("background"), illumination: or("illumination"), mapFeet: or("mapFeet"),
  };
}

/** Bottom to top. */
const byPosition = (a: { fields: LevelFields }, b: { fields: LevelFields }) => a.fields.position - b.fields.position || a.fields.name.localeCompare(b.fields.name);

/** Whether `parent` is `id` or inside it: a location can't be put there. */
export function insideItself(id: string, parent: string | null, parents: Map<string, string | null>): boolean {
  for (let at = parent, steps = 0; at && steps <= parents.size; at = parents.get(at) ?? null, steps++) if (at === id) return true;
  return false;
}

class MapsRoutes {
  constructor(protected readonly repos: Repos, protected readonly drafts: Drafts, protected readonly store: ObjectStore | null) {}
  protected scope = (req: unknown) => signed(req).scope as AuthoringScope;
  protected announce(s: AuthoringScope, kind: "location" | "level", id: string, revision: number, removed = false) {
    this.drafts.changed({ ref: { scope: ref(s), kind, id, revision }, removed });
  }
  protected async levels(s: AuthoringScope) {
    return (await this.repos.authoring.list(s, "level")).map((f) => ({ f, fields: levelFields(f) })).sort(byPosition);
  }
  protected async locationView(s: AuthoringScope, f: FoldedArtifact<"location">, levels?: { f: FoldedArtifact<"level">; fields: LevelFields }[]): Promise<Location> {
    const all = levels ?? (await this.levels(s));
    return {
      id: f.id, fields: locationFields(f), revision: f.base, origin: origin(f),
      levels: all.filter((l) => l.fields.location === f.id).map((l) => ({ id: l.f.id, name: l.fields.name })),
    };
  }
  protected async levelView(s: AuthoringScope, f: FoldedArtifact<"level">): Promise<Level> {
    const fields = levelFields(f);
    const mapUrl = fields.map && this.store ? await this.store.viewUrl(mediaKey(s.worldId, fields.map as ArtifactId), VIEW_SECONDS) : null;
    return { id: f.id, fields, revision: f.base, origin: origin(f), mapUrl };
  }

  /** The level as it may be kept; throws `invalid` naming each problem. */
  protected async checkLevel(s: AuthoringScope, f: LevelFields) {
    const problems: string[] = [];
    if (!(await this.repos.authoring.get(s, "location", f.location as ArtifactId))) problems.push("there's no such location here");
    if (f.map) {
      const m = await getMedia(this.repos.authoring, this.repos.media, s as WorldScope, f.map as ArtifactId);
      if (!m || m.kind !== "image") problems.push("the map isn't an image in the world's media");
    }
    if (problems.length) throw invalid(problems.map((p) => `${capital(p)}.`).join(" "));
  }

  @Get("locations")
  async listLocations(@Req() req: unknown) {
    const s = this.scope(req);
    const levels = await this.levels(s);
    const all = await this.repos.authoring.list(s, "location");
    return Promise.all(all.sort((a, b) => a.fields.name.localeCompare(b.fields.name)).map((f) => this.locationView(s, f, levels)));
  }

  @Get("locations/:id")
  async getLocation(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const f = await this.repos.authoring.get(s, "location", id as ArtifactId);
    if (!f) throw notFound();
    return this.locationView(s, f);
  }

  @Post("locations")
  @Needs({ changes: true })
  async createLocation(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const { fields } = CreateLocation.parse(body);
    if (fields.parent && !(await this.repos.authoring.get(s, "location", fields.parent as ArtifactId))) throw invalid("There's no such location here for it to be inside.");
    const made = await this.repos.authoring.create(s, {
      kind: "location", fields: { name: fields.name, description: fields.description } as never,
      links: fields.parent ? [{ kind: "parent", to: fields.parent as ArtifactId }] : [],
    });
    this.announce(s, "location", made.id, made.base);
    return this.locationView(s, made);
  }

  /** A change; changing its parent moves it, but never into itself or a location inside it. */
  @Patch("locations/:id")
  @Needs({ changes: true })
  async changeLocation(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const { fields: changes } = ChangeLocation.parse(body);
    const s = this.scope(req);
    const all = await this.repos.authoring.list(s, "location");
    if (!all.some((l) => l.id === id)) throw notFound();
    if ("parent" in changes) {
      const parent = changes.parent ?? null;
      if (parent && !all.some((l) => l.id === parent)) throw invalid("There's no such location here for it to be inside.");
      const parents = new Map(all.map((l) => [l.id as string, pick(l.links, "parent")[0] ?? null]));
      if (insideItself(id, parent, parents)) throw invalid("A location can't be inside itself or a location inside it.");
    }
    const fields = Object.fromEntries((["name", "description"] as const).filter((k) => k in changes).map((k) => [k, changes[k]]));
    const revised = await this.repos.authoring.revise(s, "location", id as ArtifactId, ifMatch(req), {
      fields: fields as never,
      ...("parent" in changes ? { links: changes.parent ? [{ kind: "parent", to: changes.parent as ArtifactId }] : [] } : {}),
    });
    this.announce(s, "location", revised.id, revised.base);
    return this.locationView(s, revised);
  }

  /** Only an empty location goes: its levels and the locations inside it are moved or removed first. */
  @Delete("locations/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async removeLocation(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    const f = await this.repos.authoring.get(s, "location", id as ArtifactId);
    if (!f) throw notFound();
    const levels = (await this.levels(s)).filter((l) => l.fields.location === id);
    if (levels.length) throw invalid(`${f.fields.name} still has levels (${levels.map((l) => l.fields.name).join(", ")}): remove them first.`);
    const inside = (await this.repos.authoring.list(s, "location")).filter((l) => pick(l.links, "parent")[0] === id);
    if (inside.length) throw invalid(`${f.fields.name} still has locations inside it (${inside.map((l) => l.fields.name).join(", ")}): move or remove them first.`);
    await this.repos.authoring.remove(s, "location", id as ArtifactId, base);
    this.announce(s, "location", id, base + 1, true);
  }

  @Get("levels")
  async listLevels(@Req() req: unknown) {
    const s = this.scope(req);
    return Promise.all((await this.levels(s)).map((l) => this.levelView(s, l.f)));
  }

  @Get("levels/:id")
  async getLevel(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const f = await this.repos.authoring.get(s, "level", id as ArtifactId);
    if (!f) throw notFound();
    return this.levelView(s, f);
  }

  /** A new level, above or below another of its location's (the levels past it move up one), or on top. */
  @Post("levels")
  @Needs({ changes: true })
  async createLevel(@Req() req: unknown, @Body() body: unknown) {
    const s = this.scope(req);
    const { fields: given, place } = CreateLevel.parse(body);
    const siblings = (await this.levels(s)).filter((l) => l.fields.location === given.location);
    let position = siblings.length ? siblings[siblings.length - 1]!.fields.position + 1 : 0;
    if (place) {
      const next = siblings.find((l) => l.f.id === place.next);
      if (!next) throw invalid("There's no such level in that location to put it next to.");
      position = place.side === "above" ? next.fields.position + 1 : next.fields.position;
    }
    const f: LevelFields = { ...LEVEL_DEFAULTS, ...given, position } as LevelFields;
    await this.checkLevel(s, f);
    for (const l of siblings.filter((x) => x.fields.position >= position).reverse()) {
      const moved = await this.repos.authoring.revise(s, "level", l.f.id, l.f.base, { fields: { position: l.fields.position + 1 } as never });
      this.announce(s, "level", moved.id, moved.base);
    }
    const made = await this.repos.authoring.create(s, {
      kind: "level", fields: Object.fromEntries(STORED.map((k) => [k, f[k]])) as never,
      links: [{ kind: "location", to: f.location as ArtifactId }, ...(f.map ? [{ kind: "map", to: f.map as ArtifactId }] : [])],
    });
    this.announce(s, "level", made.id, made.base);
    return this.levelView(s, made);
  }

  @Patch("levels/:id")
  @Needs({ changes: true })
  async changeLevel(@Req() req: unknown, @Param("id") id: string, @Body() body: unknown) {
    const { fields: changes } = ChangeLevel.parse(body);
    const s = this.scope(req);
    const current = await this.repos.authoring.get(s, "level", id as ArtifactId);
    if (!current) throw notFound();
    const f = { ...levelFields(current), ...changes };
    await this.checkLevel(s, f);
    const fields = Object.fromEntries(STORED.filter((k) => k in changes).map((k) => [k, f[k]]));
    const revised = await this.repos.authoring.revise(s, "level", id as ArtifactId, ifMatch(req), {
      fields: fields as never,
      ...("map" in changes ? { links: [{ kind: "location", to: f.location as ArtifactId }, ...(f.map ? [{ kind: "map", to: f.map as ArtifactId }] : [])] } : {}),
    });
    this.announce(s, "level", revised.id, revised.base);
    return this.levelView(s, revised);
  }

  @Delete("levels/:id")
  @HttpCode(204)
  @Needs({ changes: true })
  async removeLevel(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const base = ifMatch(req);
    const level = await this.repos.authoring.get(s, "level", id as ArtifactId);
    if (!level) throw notFound();
    const busy = (await levelInUse(this.repos, s, id)) ?? (await partsOn(this.repos, s, id));
    if (busy) throw invalid(`${level.fields.name} can't be removed yet: ${busy}.`);
    await this.repos.authoring.remove(s, "level", id as ArtifactId, base);
    this.announce(s, "level", id, base + 1, true);
  }
}

@Controller("worlds/:w")
export class WorldMapsController extends MapsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts, @Inject(OBJECTS) store: ObjectStore | null) {
    super(repos, drafts, store);
  }
}

@Controller("worlds/:w/campaigns/:c")
export class CampaignMapsController extends MapsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts, @Inject(OBJECTS) store: ObjectStore | null) {
    super(repos, drafts, store);
  }

  /** Back to the world's location: the campaign's change to it is dropped. */
  @Delete("locations/:id/overlay")
  @Needs({ changes: true })
  async revertLocation(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const back = await this.repos.authoring.revert(s as CampaignScope, "location", id as ArtifactId, ifMatch(req));
    this.announce(s, "location", back.id, back.base);
    return this.locationView(s, back);
  }

  /** Back to the world's level: the campaign's change to it, its look and map image, is dropped. */
  @Delete("levels/:id/overlay")
  @Needs({ changes: true })
  async revertLevel(@Req() req: unknown, @Param("id") id: string) {
    const s = this.scope(req);
    const back = await this.repos.authoring.revert(s as CampaignScope, "level", id as ArtifactId, ifMatch(req));
    this.announce(s, "level", back.id, back.base);
    return this.levelView(s, back);
  }
}

/** Read as a run sees it (its pinned campaign version); the store refuses writes here. */
@Controller("worlds/:w/campaigns/:c/runs/:r")
export class RunMapsController extends MapsRoutes {
  constructor(@Inject(REPOS) repos: Repos, @Inject(DRAFTS) drafts: Drafts, @Inject(OBJECTS) store: ObjectStore | null) {
    super(repos, drafts, store);
  }
}

export const F4A_CONTROLLERS = [WorldMapsController, CampaignMapsController, RunMapsController];
