import { Controller, Get, Inject, Req } from "@nestjs/common";
import type { SharedSystem, WorldHome } from "@wanderlust/contracts";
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
    const [world, locations, levels, creatures, professions, items, discoveries] = await Promise.all([
      this.repos.scopes.world(s), list(s, "location"), list(s, "level"), list(s, "creature"), list(s, "profession"), list(s, "item"), list(s, "discovery"),
    ]);
    const mapped = new Set(levels.map((l) => linkTo(l.links, "location")).filter(Boolean));
    const system = SHARED_SYSTEMS.find((x) => x.id === world.systemId);
    const facts: WorldFacts = {
      hasSystem: !!world.systemId,
      locations: locations.length,
      locationsWithoutMap: locations.filter((l) => !mapped.has(l.id)).length,
      // A world's characters are its creatures until the campaign brings its own (characters live in campaigns).
      charactersAndCreatures: creatures.length,
      characterCreation: professions.length,
      items: items.length,
      discoveries: discoveries.length,
    };
    const first = locations.find((l) => !mapped.has(l.id));
    const unmapped = first ? { id: first.id, name: String((first.fields as { name?: unknown }).name ?? "A location") } : null;
    return { id: world.id, name: world.name, system: { id: world.systemId, name: system?.name ?? world.systemId }, facts, unmapped, missing: worldMissing(facts) };
  }
}

export const W1_CONTROLLERS = [SystemsController, WorldHomeController];
