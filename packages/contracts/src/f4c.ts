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

/**
 * F4d: a level's ambient sounds, positional sounds, notes and controls (D6, D7), on F4c's parts. A clip's or a
 * sound's audio is an audio asset of the world's media, a control's script one of the world's scripts (links).
 * Playing them is F6's.
 */
export const ClipMode = z.enum(["loop", "layer", "event", "manual"]);
export type ClipMode = z.infer<typeof ClipMode>;
export const CLIP_MODE_LABELS: Record<ClipMode, string> = { loop: "Looped in sequence", layer: "Looped together (a layer)", event: "Played by a map event", manual: "Played by hand" };
const Volume = z.number().min(0).max(1);
const Name = z.string().trim().max(120);

export const AmbientFields = z.object({
  level: Id, name: Name, volume: Volume,
  clips: z.array(z.object({ audio: Id, mode: ClipMode })).max(50),
});
export type AmbientFields = z.infer<typeof AmbientFields>;
export const Ambient = z.object({ id: Id, fields: AmbientFields, revision: Revision, origin: Origin, clipUrls: z.array(z.string().nullable()) });
export type Ambient = z.infer<typeof Ambient>;
export const CreateAmbient = z.object({ fields: AmbientFields.partial({ volume: true, clips: true }) });
export const ChangeAmbient = z.object({ fields: AmbientFields.omit({ level: true }).partial() });
export const AMBIENT_DEFAULTS = { volume: 0.6, clips: [] } as const;

export const SoundFields = z.object({ level: Id, audio: Id, at: Spot, reach: Size, volume: Volume, loop: z.boolean(), name: Name });
export type SoundFields = z.infer<typeof SoundFields>;
export const Sound = z.object({ id: Id, fields: SoundFields, revision: Revision, origin: Origin, audioUrl: z.string().nullable() });
export type Sound = z.infer<typeof Sound>;
export const CreateSound = z.object({ fields: SoundFields.partial({ reach: true, volume: true, loop: true, name: true }) });
export const ChangeSound = z.object({ fields: SoundFields.omit({ level: true }).partial() });
export const SOUND_DEFAULTS = { reach: 30, volume: 0.8, loop: true, name: "" } as const;

export const NoteFields = z.object({ level: Id, a: Spot, b: Spot, text: z.string().max(4000) });
export type NoteFields = z.infer<typeof NoteFields>;
export const MapNote = z.object({ id: Id, fields: NoteFields, revision: Revision, origin: Origin });
export type MapNote = z.infer<typeof MapNote>;
export const CreateNote = z.object({ fields: NoteFields.partial({ text: true }) });
export const ChangeNote = z.object({ fields: NoteFields.omit({ level: true }).partial() });
export const NOTE_DEFAULTS = { text: "" } as const;

export const ControlEdge = z.enum(["top", "right", "bottom", "left"]);
export type ControlEdge = z.infer<typeof ControlEdge>;
export const ControlFields = z.object({ level: Id, edge: ControlEdge, label: z.string().trim().min(1).max(60), icon: z.string().max(8), script: Id });
export type ControlFields = z.infer<typeof ControlFields>;
export const MapControl = z.object({ id: Id, fields: ControlFields, revision: Revision, origin: Origin, scriptName: z.string().nullable() });
export type MapControl = z.infer<typeof MapControl>;
export const CreateControl = z.object({ fields: ControlFields.partial({ edge: true, icon: true }) });
export const ChangeControl = z.object({ fields: ControlFields.omit({ level: true }).partial() });
export const CONTROL_DEFAULTS = { edge: "bottom", icon: "" } as const;

/**
 * F4e: where a creature or one of the campaign's characters starts on a level (a placement), and the party's start
 * (a rectangle where the campaign's characters with no placement start). The level, and what's placed, are links.
 */
export const PlacementFields = z.object({
  level: Id, at: Spot, name: Name,
  /** One of: a creature of the world's, or one of the campaign's characters. */
  creature: Id.nullable(), character: Id.nullable(),
});
export type PlacementFields = z.infer<typeof PlacementFields>;
export const Placement = z.object({ id: Id, fields: PlacementFields, revision: Revision, origin: Origin, of: z.string().nullable() });
export type Placement = z.infer<typeof Placement>;
export const CreatePlacement = z.object({ fields: PlacementFields.partial({ name: true, creature: true, character: true }) });
export const ChangePlacement = z.object({ fields: PlacementFields.omit({ level: true }).partial() });
export const PLACEMENT_DEFAULTS = { name: "", creature: null, character: null } as const;

export const PartyStartFields = z.object({ level: Id, a: Spot, b: Spot });
export type PartyStartFields = z.infer<typeof PartyStartFields>;
export const PartyStart = z.object({ id: Id, fields: PartyStartFields, revision: Revision, origin: Origin });
export type PartyStart = z.infer<typeof PartyStart>;
export const CreatePartyStart = z.object({ fields: PartyStartFields });
export const ChangePartyStart = z.object({ fields: PartyStartFields.omit({ level: true }).partial() });

/** F4e: a token as a run records it: where it starts, what it is. */
export const RunToken = z.object({
  id: z.string(), level: Id, at: Spot, name: z.string(),
  of: z.object({ kind: z.enum(["creature", "character"]), id: Id }),
  /** "placement" or "party" (set out in the party's start). */
  from: z.enum(["placement", "party"]),
});
export type RunToken = z.infer<typeof RunToken>;
