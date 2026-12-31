import { byName } from "@wanderlust/contracts";
import { Controller, Get, Inject, Req } from "@nestjs/common";
import type { SharedSystem, WorldHome, WorldLists } from "@wanderlust/contracts";
import { worldListsOf } from "@wanderlust/engine/system/designer";
import { worldMissing, type UserId, type WorldFacts } from "@wanderlust/domain";
import { invalid, type FoldedLink, type WorldScope } from "@wanderlust/services";
import { signed } from "./auth/guard.ts";
import { REPOS, type Repos } from "./deps.ts";
import { systemOf, theSystem } from "./system.ts";
import { StartWorldController } from "./worlds.start.ts";

/**
 * W1 (docs/figma-journeys.md, the first code slice): the shared systems a new world is played on, and World home.
 * The one line on each system is kept here until system designers write their own (SD1); it moves into the bundle then.
 */
export const SHARED_SYSTEMS: SharedSystem[] = [
  { id: theSystem.id, name: theSystem.name, line: "Investigation and peril at the turn of the 1900s." },
];

/** The systems someone can play a world on: their own. Turn of the Century isn't offered (Loren, 2026-12-30: "get rid TotC"); what's left of it here goes next. */
export async function playable(repos: Repos, me: UserId): Promise<SharedSystem[]> {
  return byName((await repos.systems.mine(me)).map((s) => ({ id: s.id, name: s.name, line: "Your own system, as you last saved it." })));
}

/** A shared system's id or one of their own, or a 400 naming the shared ones. */
export async function systemToPlay(repos: Repos, me: UserId, id: string): Promise<SharedSystem> {
  const s = [...SHARED_SYSTEMS, ...(await playable(repos, me))].find((x) => x.id === id);
  if (!s) throw invalid(`There's no shared system "${id}". The shared systems: ${SHARED_SYSTEMS.map((x) => x.name).join(", ")}.`);
  return s;
}

const linkTo = (links: FoldedLink[], kind: string) => links.find((l) => l.kind === kind)?.to as string | undefined;

@Controller("systems")
export class SystemsController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  @Get()
  list(@Req() req: unknown): Promise<SharedSystem[]> {
    return playable(this.repos, signed(req).account.id);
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
    const [world, locations, levels, lights, creatures, characters, professions, items, discoveries] = await Promise.all([
      this.repos.scopes.world(s), list(s, "location"), list(s, "level"), list(s, "light"), list(s, "creature"), list(s, "character"), list(s, "profession"), list(s, "item"), list(s, "discovery"),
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
    const system = await systemOf(this.repos, s);
    const facts: WorldFacts = {
      hasSystem: !!world.systemId,
      ownSystem: world.systemId !== theSystem.id,
      locations: locations.length,
      locationsWithoutMap: locations.filter((l) => !mapLevel.has(l.id)).length,
      locationsLit: litLocations.size,
      // C1a: the world's own characters and its creatures.
      charactersAndCreatures: characters.length + creatures.length,
      characterCreation: professions.length,
      items: items.length,
      discoveries: discoveries.length,
    };
    const named = (l: { fields: unknown }) => String((l.fields as { name?: unknown }).name ?? "A location");
    const first = locations.find((l) => !mapLevel.has(l.id));
    const unmapped = first ? { id: first.id, name: named(first), level: unscaled.get(first.id) ?? null } : null;
    const dark = locations.find((l) => mapLevel.has(l.id) && !litLocations.has(l.id));
    const unlit = dark ? { id: dark.id, name: named(dark), level: mapLevel.get(dark.id)! } : null;
    return { id: world.id, name: world.name, system: { id: world.systemId, name: system.name }, facts, unmapped, unlit, missing: worldMissing(facts) };
  }
}

@Controller("worlds/:w/home/lists")
export class WorldListsController {
  constructor(@Inject(REPOS) private readonly repos: Repos) {}

  /** V3b: what the GM chooses from, from the world's system. */
  @Get()
  async lists(@Req() req: unknown): Promise<WorldLists> {
    return worldListsOf((await systemOf(this.repos, signed(req).scope as WorldScope)).bundle);
  }
}

export const W1_CONTROLLERS = [SystemsController, WorldHomeController, WorldListsController, StartWorldController];
