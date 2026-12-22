/**
 * W1: the guide "From nothing to your first session" (docs/quick-start-guides.md, the spine) and its step "Build a
 * world" (GP1–GP6, GP22), worked out from what the GM's worlds hold, never from clicks. A step is done when the data
 * says so; the first required step not done is current; an optional step passed over (a later step is done) is skipped.
 */

/** The system a world is played on (GP1). Worlds made before W1 were all played on it (migration 0020). */
export const TURN_OF_THE_CENTURY = "turn-of-the-century";

export type StepStatus = "done" | "current" | "todo" | "skipped";
export type GuideStep<K extends string = string> = { key: K; status: StepStatus; optional: boolean };

/** What one world holds, as World home counts it. */
export type WorldFacts = {
  /** The world names a system (GP1). */
  hasSystem: boolean;
  locations: number;
  /** Locations with no map (no level) yet. */
  locationsWithoutMap: number;
  /** The world's characters and creatures. */
  charactersAndCreatures: number;
  /** How characters are made here: the world's professions. */
  characterCreation: number;
  items: number;
  discoveries: number;
};

/** The facts of a world that doesn't exist yet (New world, before it's created). */
export const NO_WORLD: WorldFacts = { hasSystem: false, locations: 0, locationsWithoutMap: 0, charactersAndCreatures: 0, characterCreation: 0, items: 0, discoveries: 0 };

/** "Build a world"'s steps, in Figma's order (page 1, frames 1 and 2). */
export const BUILD_A_WORLD = ["system", "location", "illumination", "inhabitants", "items", "lore", "characterCreation"] as const;
export type BuildAWorldStep = (typeof BUILD_A_WORLD)[number];

/** The spine's steps, 0 to 5. */
export const SPINE = ["table", "system", "world", "campaign", "seat", "sessionZero"] as const;
export type SpineStep = (typeof SPINE)[number];

/**
 * Statuses from which steps are done. The current step is the first required step not done, so the guide always points
 * at what World home asks for first; an optional step only becomes current once every required step is done. An
 * optional step passed over (a later step is done) is skipped; one not yet reached is to do.
 */
export function progress<K extends string>(steps: readonly { key: K; done: boolean; optional?: boolean }[]): GuideStep<K>[] {
  const lastDone = steps.reduce((at, s, i) => (s.done ? i : at), -1);
  let current = steps.findIndex((s) => !s.done && !s.optional);
  if (current < 0) current = steps.findIndex((s, i) => !s.done && i > lastDone);
  return steps.map((s, i) => {
    const optional = !!s.optional;
    if (s.done) return { key: s.key, status: "done", optional };
    if (i === current) return { key: s.key, status: "current", optional };
    if (optional && i < lastDone) return { key: s.key, status: "skipped", optional };
    return { key: s.key, status: "todo", optional };
  });
}

/**
 * Lighting a map (illumination) is read from the map editor's levels in a later slice; until then it counts as done
 * once a location has its map, so the guide doesn't stall on a step this slice can't show.
 */
export function worldGuide(w: WorldFacts): GuideStep<BuildAWorldStep>[] {
  const mapped = w.locations > 0 && w.locationsWithoutMap < w.locations;
  const done: Record<BuildAWorldStep, boolean> = {
    system: w.hasSystem,
    location: mapped,
    illumination: mapped,
    inhabitants: w.charactersAndCreatures > 0,
    items: w.items > 0,
    lore: w.discoveries > 0,
    characterCreation: w.characterCreation > 0,
  };
  return progress(BUILD_A_WORLD.map((key) => ({ key, done: done[key], optional: key === "items" || key === "lore" })));
}

/** A world is built for a first campaign when every step that isn't optional is done (the spine, step 2). */
export const worldBuilt = (w: WorldFacts) => worldGuide(w).every((s) => s.optional || s.status === "done");

/**
 * The spine for a GM: the table is on the platform (they're signed in as a GM), a system to play (a world names one),
 * the world built (their most recent world). The campaign, seating the table and session zero come in later slices,
 * so they are to do.
 */
export function spineGuide(world: WorldFacts | null): GuideStep<SpineStep>[] {
  const done: Record<SpineStep, boolean> = {
    table: true,
    system: !!world?.hasSystem,
    world: !!world && worldBuilt(world),
    campaign: false, seat: false, sessionZero: false,
  };
  return progress(SPINE.map((key) => ({ key, done: done[key] })));
}

/** What World home names first, in the order a first campaign needs them. */
export type WorldMissing = "location" | "map" | "inhabitants" | "characterCreation";

export function worldMissing(w: WorldFacts): WorldMissing[] {
  const out: WorldMissing[] = [];
  if (w.locations === 0) out.push("location");
  else if (w.locationsWithoutMap === w.locations) out.push("map"); // none of them has a map yet
  if (w.charactersAndCreatures === 0) out.push("inhabitants");
  if (w.characterCreation === 0) out.push("characterCreation");
  return out;
}
