import { z } from "zod";
import { AssetId, CampaignId, DiscoveryId, LevelId, LightId, LocationId, MapEffectId, SecretId, StructureId, WorldId } from "./ids.ts";
import { Look } from "./basics.ts";
import { Owner } from "./ownership.ts";

/**
 * Places and maps. A world defines them; for the things play changes (a door opened, a light switched off, a secret
 * revealed), each campaign keeps an overlay with that thing's state (docs/domain-ownership.md).
 */

const Colour = z.string(); // #rrggbb

/** A place, nested in another (a room in a house in a town). */
export const Location = z.object({ id: LocationId, worldId: WorldId, parentId: LocationId.nullable(), name: z.string(), description: z.string() });
export type Location = z.infer<typeof Location>;

export const MapLayer = z.enum(["base", "background", "map", "grid", "templates", "tiles", "structure", "tokens", "secrets", "triggers", "hazards", "sounds", "lighting", "effects", "notes", "controls"]);
export type MapLayer = z.infer<typeof MapLayer>;
export const MapBackground = z.object({
  mode: z.enum(["color", "texture"]),
  color: Colour,
  image: z.string().nullable(),
  fit: z.enum(["fill", "tile"]),
  padding: z.object({ top: z.number(), right: z.number(), bottom: z.number(), left: z.number() }),
});
export type MapBackground = z.infer<typeof MapBackground>;
export const MapImage = z.object({ image: z.string().nullable(), perspective: z.enum(["overhead", "scenic", "portrait"]) });
export type MapImage = z.infer<typeof MapImage>;
export const MapGrid = z.object({
  size: z.number(), // pixels per square (gridless: per unit of distance)
  color: Colour,
  offsetX: z.number(),
  offsetY: z.number(),
  gridless: z.boolean().optional(), // no grid: things sit anywhere, distances are straight lines
});
export type MapGrid = z.infer<typeof MapGrid>;
export const TemplateColors = z.object({ movement: Colour, aoe: Colour, vision: Colour });
export type TemplateColors = z.infer<typeof TemplateColors>;

/** One of a location's maps (its floors and levels). */
export const Level = z.object({
  id: LevelId,
  locationId: LocationId,
  name: z.string(),
  position: z.number(), // higher = further up
  background: MapBackground,
  mapImage: MapImage,
  grid: MapGrid,
  templateColors: TemplateColors,
  illumination: z.number().min(0).max(1), // overall light, 0 (dark) .. 1 (full)
  figureHeight: z.number(), // portrait maps: grid cells a 1.8 m figure stands
  hideWalls: z.boolean(), // the GM hides wall lines from their own view (players never see them)
  hidden: z.array(MapLayer), // layers the GM has hidden in the editor
});
export type Level = z.infer<typeof Level>;

/** A wall, door, window, stairs, or a link to another level. */
export const StructureKind = z.enum(["wall", "door", "window", "stairs", "staircase"]);
export type StructureKind = z.infer<typeof StructureKind>;
export const Structure = z.object({
  id: StructureId,
  levelId: LevelId,
  kind: StructureKind,
  x1: z.number(), y1: z.number(), x2: z.number(), y2: z.number(),
  targetLevelId: LevelId.nullable(), // a level link's other end
  name: z.string().nullable(), // doors: for scripts
  lockDc: z.number(), // doors: what picking the lock needs
});
export type Structure = z.infer<typeof Structure>;
/** A door's state in one campaign. */
export const StructureState = z.object({ campaignId: CampaignId, structureId: StructureId, open: z.boolean(), locked: z.boolean() });
export type StructureState = z.infer<typeof StructureState>;

export const Light = z.object({
  id: LightId,
  levelId: LevelId,
  kind: z.enum(["point", "directional"]),
  x: z.number(), y: z.number(), // grid units; a cell's centre is col + 0.5
  radius: z.number(), // cells
  angle: z.number(), spread: z.number(), // degrees, directional only
  flicker: z.boolean(),
  name: z.string(),
});
export type Light = z.infer<typeof Light>;
export const LightState = z.object({ campaignId: CampaignId, lightId: LightId, on: z.boolean() });
export type LightState = z.infer<typeof LightState>;

/** Rain, fog, fire… on a map: over all of it, or in a rectangle. */
export const MapEffect = z.object({
  id: MapEffectId,
  levelId: LevelId,
  kind: Look,
  x: z.number().nullable(), y: z.number().nullable(), w: z.number().nullable(), h: z.number().nullable(), // none: the whole map
  intensity: z.number().min(0).max(1), // as it starts
  name: z.string(),
});
export type MapEffect = z.infer<typeof MapEffect>;
export const MapEffectState = z.object({ campaignId: CampaignId, mapEffectId: MapEffectId, on: z.boolean(), intensity: z.number().min(0).max(1) });
export type MapEffectState = z.infer<typeof MapEffectState>;

/** A secret on a map, found by searching. Which discovery it reveals is the campaign's (discoveries belong to its stories). */
export const Secret = z.object({ id: SecretId, levelId: LevelId, x: z.number(), y: z.number(), name: z.string(), text: z.string() });
export type Secret = z.infer<typeof Secret>;
export const SecretState = z.object({ campaignId: CampaignId, secretId: SecretId, revealed: z.boolean(), discoveryId: DiscoveryId.nullable() });
export type SecretState = z.infer<typeof SecretState>;

/** A tile placed on a map (an image from the media). */
export const MapTile = z.object({ id: z.number().int().positive(), levelId: LevelId, assetId: AssetId, col: z.number(), row: z.number(), cols: z.number(), rows: z.number() });
export type MapTile = z.infer<typeof MapTile>;
/** The GM's sticky note on a map. */
export const MapNote = z.object({ id: z.number().int().positive(), levelId: LevelId, x: z.number(), y: z.number(), w: z.number(), h: z.number(), text: z.string() });
export type MapNote = z.infer<typeof MapNote>;
/** A button on a map's edge that runs a script. */
export const MapControl = z.object({ id: z.number().int().positive(), levelId: LevelId, edge: z.enum(["top", "right", "bottom", "left"]), icon: z.string(), label: z.string(), script: z.string() });
export type MapControl = z.infer<typeof MapControl>;
/** Where the party arrives on a level. */
export const PartyStart = z.object({ levelId: LevelId, x: z.number(), y: z.number(), w: z.number(), h: z.number() });
export type PartyStart = z.infer<typeof PartyStart>;

/** Media: an image or a sound, owned by a world or a campaign. */
export const Asset = z.object({
  id: AssetId,
  owner: Owner,
  name: z.string(),
  type: z.enum(["image", "audio"]),
  usage: z.enum(["item", "creature", "token", "background", "map", "tile", "ambient"]),
  url: z.string(),
});
export type Asset = z.infer<typeof Asset>;

/** A level's ambient sound: a playlist of clips, each looped in turn, layered, played on an event or by hand. */
export const AmbientClip = z.object({ id: z.number().int().positive(), assetId: AssetId, mode: z.enum(["loop", "layer", "event", "manual"]) });
export type AmbientClip = z.infer<typeof AmbientClip>;
export const AmbientSound = z.object({ id: z.number().int().positive(), levelId: LevelId, name: z.string(), volume: z.number().min(0).max(1), clips: z.array(AmbientClip) });
export type AmbientSound = z.infer<typeof AmbientSound>;
/** A sound placed on a map, heard within its radius. */
export const PositionalSound = z.object({ id: z.number().int().positive(), levelId: LevelId, assetId: AssetId, x: z.number(), y: z.number(), radius: z.number(), volume: z.number().min(0).max(1), loop: z.boolean() });
export type PositionalSound = z.infer<typeof PositionalSound>;
