import { z } from "zod";
import { Origin, Revision } from "./base.ts";

/**
 * F4a's contracts: locations and their levels, in a world or one campaign (docs/spec/f4-tasks.md, M36–M37). Locations
 * are a hierarchy (a parent is never itself or inside it); each has levels, ordered bottom to top. A level's map is an
 * uploaded image from the world's media, drawn as it is; the GM sets its scale by eye, as pixels of the image per
 * foot, and everything measured on it is in feet (no grid). A location's parent, a level's location and its map image
 * are references: links (D14a), given here as ids and resolved in the scope. Zod only.
 */

const Id = z.uuid();

export const LocationFields = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(4000),
  /** The location it's inside, or none: a top-level location. */
  parent: Id.nullable(),
});
export type LocationFields = z.infer<typeof LocationFields>;

/** A location as the API answers it; `levels` names its levels bottom to top. */
export const Location = z.object({
  id: Id, fields: LocationFields, revision: Revision, origin: Origin,
  levels: z.array(z.object({ id: Id, name: z.string() })),
});
export type Location = z.infer<typeof Location>;

export const CreateLocation = z.object({ fields: LocationFields });
export type CreateLocation = z.infer<typeof CreateLocation>;
export const ChangeLocation = z.object({ fields: LocationFields.partial() });
export type ChangeLocation = z.infer<typeof ChangeLocation>;

/** How a level is drawn and measured (M36): from above, side-on, or a picture with nothing to measure. */
export const Perspective = z.enum(["overhead", "portrait", "scenic"]);
export type Perspective = z.infer<typeof Perspective>;

export const LevelFields = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().max(4000),
  /** The location it's a level of. */
  location: Id,
  /** Where it sits among its location's levels: higher is further up. */
  position: z.number().int(),
  perspective: Perspective,
  /** Portrait maps: how tall a person stands, in feet, sizing side-on tokens. */
  figureHeight: z.number().min(0.5).max(100),
  /** An image of the world's media, or none (the background colour over 100 ft by 100 ft). */
  map: Id.nullable(),
  /** The map image's scale, set by the GM with the scale marker; none until it's set. */
  pixelsPerFoot: z.number().positive().max(10000).nullable(),
  /** A colour like #1f2937, shown around and behind the map. */
  background: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  /** Overall light, 0 (dark) to 1 (full). */
  illumination: z.number().min(0).max(1),
  /** SYS3: the map's size in feet, as the editor works it out from the image and its scale (none until it's saved). Sight reaches to its far corner. */
  mapFeet: z.object({ width: z.number().positive().max(1_000_000), height: z.number().positive().max(1_000_000) }).nullable().default(null),
});
export type LevelFields = z.infer<typeof LevelFields>;

/** A level as the API answers it, with its map image's address when it has one. */
export const Level = z.object({
  id: Id, fields: LevelFields, revision: Revision, origin: Origin,
  mapUrl: z.string().nullable(),
});
export type Level = z.infer<typeof Level>;

/** A new level goes above or below one of its location's levels (or is the first). */
export const CreateLevel = z.object({
  fields: LevelFields.omit({ position: true }).partial({ description: true, perspective: true, figureHeight: true, map: true, pixelsPerFoot: true, background: true, illumination: true, mapFeet: true }),
  place: z.object({ next: Id, side: z.enum(["above", "below"]) }).nullable(),
});
export type CreateLevel = z.infer<typeof CreateLevel>;
export const ChangeLevel = z.object({ fields: LevelFields.omit({ location: true, position: true }).partial() });
export type ChangeLevel = z.infer<typeof ChangeLevel>;

/** What a new level starts with when the GM doesn't say. */
export const LEVEL_DEFAULTS = {
  description: "", perspective: "overhead", figureHeight: 6, map: null, pixelsPerFoot: null, background: "#1f2937", illumination: 1, mapFeet: null,
} as const satisfies Partial<LevelFields>;
