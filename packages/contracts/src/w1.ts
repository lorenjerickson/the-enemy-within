import { z } from "zod";

/**
 * W1's API contracts (docs/figma-journeys.md, "Proposed: the first code slice"): the shared systems a new world can be
 * played on, and World home: the world, its system and what it holds, with what a first campaign still needs.
 */
const Count = z.number().int().nonnegative();

/** GET /systems: the platform's shared systems, each with one line on what it is (New world's "Played on"). */
export const SharedSystem = z.object({ id: z.string(), name: z.string(), line: z.string() });
export type SharedSystem = z.infer<typeof SharedSystem>;

/** GET /worlds/:w/home: what World home shows. The guide's progress is worked out from `facts` (domain spine.ts). */
export const WorldHome = z.object({
  id: z.uuid(),
  name: z.string(),
  system: z.object({ id: z.string(), name: z.string() }),
  facts: z.object({
    hasSystem: z.boolean(),
    ownSystem: z.boolean(),
    locations: Count,
    locationsWithoutMap: Count,
    locationsLit: Count,
    charactersAndCreatures: Count,
    characterCreation: Count,
    items: Count,
    discoveries: Count,
  }),
  /** The first location still without a map, so World home can name it and open it ("Harbour Ward has no map yet"); W2: `level` when its map is uploaded but has no scale yet. */
  unmapped: z.object({ id: z.string(), name: z.string(), level: z.string().nullable().optional() }).nullable(),
  /** W2: the first mapped location with no light yet, and the level its map is on ("Harbour Ward has no lighting yet"). */
  unlit: z.object({ id: z.string(), name: z.string(), level: z.string() }).nullable(),
  /** What a first campaign still needs, the first first (domain worldMissing). */
  missing: z.array(z.enum(["location", "map", "lighting", "inhabitants", "characterCreation"])),
});
export type WorldHome = z.infer<typeof WorldHome>;

/** GET /worlds/:w/home/lists (V3b): what the world's GM chooses from, from the world's system, not the code. */
export const WorldLists = z.object({
  damageTypes: z.array(z.string()),
  durations: z.array(z.string()),
  modifierTargets: z.array(z.tuple([z.string(), z.array(z.tuple([z.string(), z.string()]))])),
  /** V4a: how the world's system measures, and one token's space in its unit (the map's scale step asks for it). */
  measurement: z.object({ measures: z.enum(["imperial", "metric"]), unit: z.string(), weightUnit: z.string(), tokenSpace: z.number().nullable() }),
});
export type WorldLists = z.infer<typeof WorldLists>;

export const W1_ROUTES = {
  systems: { method: "GET", path: "/systems", body: null, answer: z.array(SharedSystem) },
  worldHome: { method: "GET", path: "/worlds/:w/home", body: null, answer: WorldHome },
  worldLists: { method: "GET", path: "/worlds/:w/home/lists", body: null, answer: WorldLists },
} as const;
