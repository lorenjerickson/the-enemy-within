import { z } from "zod";
import { Origin, Revision } from "./base.ts";
import { Spot } from "./f4b.ts";

/**
 * F4c's contracts: a level's tiles, lights and map effects (docs/spec/f4-tasks.md, D4, D5, M38), each in feet from the
 * map's top-left corner like F4b's structures. The level each is on and a tile's image are links (D14a), given here as
 * ids. What they do in play (a light switched on or off, fire burning, fog cutting sight) is F6's: these are their
 * starting values. Zod only.
 */

const Id = z.uuid();
const Feet = z.number().min(-10000).max(10000);
const Size = z.number().positive().max(10000);

export const TileFields = z.object({
  level: Id,
  /** An image of the world's media. */
  image: Id,
  x: Feet, y: Feet, width: Size, height: Size,
  /** A turn clockwise, in degrees. */
  rotation: z.number().min(-360).max(360),
  /** Its place among the level's tiles: higher is drawn on top. */
  order: z.number().int(),
});
export type TileFields = z.infer<typeof TileFields>;
export const Tile = z.object({ id: Id, fields: TileFields, revision: Revision, origin: Origin, imageUrl: z.string().nullable() });
export type Tile = z.infer<typeof Tile>;
export const CreateTile = z.object({ fields: TileFields.partial({ rotation: true, order: true }) });
export type CreateTile = z.infer<typeof CreateTile>;
export const ChangeTile = z.object({ fields: TileFields.omit({ level: true }).partial() });
export type ChangeTile = z.infer<typeof ChangeTile>;

/** A point light shines all round; a cone shines one way, `spread` degrees wide. */
export const LightKind = z.enum(["point", "cone"]);
export type LightKind = z.infer<typeof LightKind>;
export const LightFields = z.object({
  level: Id,
  kind: LightKind,
  at: Spot,
  radius: Size,
  /** Cones: the way it shines, in degrees clockwise from east, and how wide. */
  angle: z.number().min(-360).max(360),
  spread: z.number().min(1).max(360),
  /** A colour like #ffd27f. */
  colour: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  flicker: z.boolean(),
  /** Whether it's on when a run starts. */
  on: z.boolean(),
  /** For scripts to find it by ("" for none). */
  name: z.string().trim().max(120),
});
export type LightFields = z.infer<typeof LightFields>;
export const Light = z.object({ id: Id, fields: LightFields, revision: Revision, origin: Origin });
export type Light = z.infer<typeof Light>;
export const CreateLight = z.object({ fields: LightFields.partial({ kind: true, radius: true, angle: true, spread: true, colour: true, flicker: true, on: true, name: true }) });
export type CreateLight = z.infer<typeof CreateLight>;
export const ChangeLight = z.object({ fields: LightFields.omit({ level: true }).partial() });
export type ChangeLight = z.infer<typeof ChangeLight>;
export const LIGHT_DEFAULTS = { kind: "point", radius: 20, angle: 0, spread: 60, colour: "#ffd27f", flicker: false, on: true, name: "" } as const satisfies Partial<LightFields>;

/** The frozen app's looks. */
export const EffectLook = z.enum(["rain", "snow", "wind", "fog", "clouds", "fire", "lightning", "poison", "acid", "necrotic", "radiant", "psychic", "force", "oil"]);
export type EffectLook = z.infer<typeof EffectLook>;
export const MapEffectFields = z.object({
  level: Id,
  look: EffectLook,
  /** A rectangle between two corners, or none: the whole map. */
  area: z.object({ a: Spot, b: Spot }).nullable(),
  intensity: z.number().min(0).max(1),
  on: z.boolean(),
  name: z.string().trim().max(120),
});
export type MapEffectFields = z.infer<typeof MapEffectFields>;
export const MapEffect = z.object({ id: Id, fields: MapEffectFields, revision: Revision, origin: Origin });
export type MapEffect = z.infer<typeof MapEffect>;
export const CreateMapEffect = z.object({ fields: MapEffectFields.partial({ area: true, intensity: true, on: true, name: true }) });
export type CreateMapEffect = z.infer<typeof CreateMapEffect>;
export const ChangeMapEffect = z.object({ fields: MapEffectFields.omit({ level: true }).partial() });
export type ChangeMapEffect = z.infer<typeof ChangeMapEffect>;
export const EFFECT_DEFAULTS = { area: null, intensity: 0.5, on: true, name: "" } as const satisfies Partial<MapEffectFields>;
