import { Controller, Get, Inject, Req } from "@nestjs/common";
import type { SharedSystem, WorldHome, WorldLists } from "@wanderlust/contracts";
import { turnOfTheCentury } from "@wanderlust/engine/system/bundles";
import { worldListsOf } from "@wanderlust/engine/system/designer";
import { worldMissing, type WorldFacts } from "@wanderlust/domain";
import { invalid, type FoldedLink, type WorldScope } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { REPOS, type Repos } from "./deps.ts";
import { theSystem } from "./system.ts";

/**
 * W1 (docs/figma-journeys.md, the first code slice): the shared systems a new world is played on, and World home.
 * The one line on each system is kept here until system designers write their own (SD1); it moves into the bundle then.
 */
export const SHARED_SYSTEMS: SharedSystem[] = [
  { id: theSystem.id, name: theSystem.name, line: "Investigation and peril at the turn of the 1900s." },
];

/** A shared system's id, or a 400 naming the ones there are. */
export function sharedSystem(id: string): SharedSystem {
  const s = SHARED_SYSTEMS.find((x) => x.id === id);
  if (!s) throw invalid(`There's no shared system "${id}". The shared systems: ${SHARED_SYSTEMS.map((x) => x.name).join(", ")}.`);
  return s;
}

const linkTo = (links: FoldedLink[], kind: string) => links.find((l) => l.kind === kind)?.to as string | undefined;

@Controller("systems")
export class SystemsController {
  @Get()
  list(): SharedSystem[] {
    return SHARED_SYSTEMS;
  }
}

@Controller("worlds/:w/home")
export class WorldHomeController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  /** The world's GM: the world, its system, what it holds (each as its own list counts it) and what's missing. */
  @Get()
  async home(@Req() req: unknown): Promise<WorldHome> {
    const s = signed(req).scope as WorldScope;
    const list = this.repos.authoring.list.bind(this.repos.authoring);
    const [world, locations, levels, lights, creatures, professions, items, discoveries] = await Promise.all([
      this.repos.scopes.world(s), list(s, "location"), list(s, "level"), list(s, "light"), list(s, "creature"), list(s, "profession"), list(s, "item"), list(s, "discovery"),
    ]);
    // W2: a location has its map once one of its levels has a map image and its scale; it's lit once that level has a light.
    const lit = new Set(lights.map((l) => linkTo(l.links, "level")).filter(Boolean));
    const mapLevel = new Map<string, string>();
    const litLocations = new Set<string>();
    const unscaled = new Map<string, string>(); // a location's level whose map is uploaded but not measured yet
    for (const l of levels) {
      const at = linkTo(l.links, "location");
      if (!at || !linkTo(l.links, "map")) continue;
      if (!(l.fields as { pixelsPerFoot?: unknown }).pixelsPerFoot) { if (!unscaled.has(at)) unscaled.set(at, l.id); continue; }
      if (!mapLevel.has(at)) mapLevel.set(at, l.id);
      if (lit.has(l.id)) litLocations.add(at);
    }
    const system = SHARED_SYSTEMS.find((x) => x.id === world.systemId);
    const facts: WorldFacts = {
      hasSystem: !!world.systemId,
      locations: locations.length,
      locationsWithoutMap: locations.filter((l) => !mapLevel.has(l.id)).length,
      locationsLit: litLocations.size,
      // A world's characters are its creatures until the campaign brings its own (characters live in campaigns).
      charactersAndCreatures: creatures.length,
      characterCreation: professions.length,
      items: items.length,
      discoveries: discoveries.length,
    };
    const named = (l: { fields: unknown }) => String((l.fields as { name?: unknown }).name ?? "A location");
    const first = locations.find((l) => !mapLevel.has(l.id));
    const unmapped = first ? { id: first.id, name: named(first), level: unscaled.get(first.id) ?? null } : null;
    const dark = locations.find((l) => mapLevel.has(l.id) && !litLocations.has(l.id));
    const unlit = dark ? { id: dark.id, name: named(dark), level: mapLevel.get(dark.id)! } : null;
    return { id: world.id, name: world.name, system: { id: world.systemId, name: system?.name ?? world.systemId }, facts, unmapped, unlit, missing: worldMissing(facts) };
  }
}

@Controller("worlds/:w/home/lists")
export class WorldListsController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  /** V3b: what the GM chooses from, from the world's system. Every world plays on Turn of the Century until V8. */
  @Get()
  async lists(@Req() req: unknown): Promise<WorldLists> {
    const world = await this.repos.scopes.world(signed(req).scope as WorldScope);
    const bundles: Record<string, unknown> = { [turnOfTheCentury.system.id]: turnOfTheCentury };
    return worldListsOf((bundles[world.systemId] ?? turnOfTheCentury) as never);
  }
}

export const W1_CONTROLLERS = [SystemsController, WorldHomeController, WorldListsController];
