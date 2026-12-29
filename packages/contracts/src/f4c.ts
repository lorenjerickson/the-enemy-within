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
/**
 * W3b (Loren, 2026-12-22: "flickering refers generally to any effect that causes a light source to be anything other
 * than a steady glow"): a light's effects, stacked. On/off: on `bias` of the time (0 to 1), changing `rate` times a
 * second. Brightness: dims by up to `amount` (0 to 1; it never goes past the light's set range), a new change `frequency`
 * times a second, each taking `duration` seconds. Temperature: moves to one of `colours`, the same way.
 */
export const LightEffect = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("onoff"), bias: z.number().min(0).max(1), rate: z.number().min(0.01).max(20) }),
  z.object({ kind: z.literal("brightness"), amount: z.number().min(0).max(1), frequency: z.number().min(0.01).max(20), duration: z.number().min(0).max(60) }),
  z.object({ kind: z.literal("temperature"), colours: z.array(z.string().regex(/^#[0-9a-fA-F]{6}$/)).min(1).max(8), frequency: z.number().min(0.01).max(20), duration: z.number().min(0).max(60) }),
]);
export type LightEffect = z.infer<typeof LightEffect>;
/** The old app's flicker, as one brightness effect: dims by up to 45%, a new draw every 120 ms, at once. */
export const OLD_FLICKER: LightEffect = { kind: "brightness", amount: 0.45, frequency: 1000 / 120, duration: 0 };
/** A light's effects as stored: its list, or, saved before W3b, its old flicker flag as one brightness effect (and F8's importer). */
export const effectsFrom = (raw: { effects?: unknown; flicker?: unknown }): LightEffect[] =>
  Array.isArray(raw.effects) ? (raw.effects as LightEffect[]) : raw.flicker === true ? [OLD_FLICKER] : [];

export const LightFields = z.object({
  level: Id,
  kind: LightKind,
  at: Spot,
  radius: Size,
  /** Cones: the way it shines, in degrees clockwise from east, and how wide. */
  angle: z.number().min(-360).max(360),
  spread: z.number().min(1).max(360),
  /** W3: how it fades with distance, 0 (soft, an even glow) to 24 (sharp, a bright core like a candle); 8 is a lamp. */
  falloff: z.number().min(0).max(24),
  /** A colour like #ffd27f. */
  colour: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  /** W3b: its flicker, in order; the last temperature effect wins. Empty for a steady glow. */
  effects: z.array(LightEffect).max(8),
  /** Whether it's on when a run starts. */
  on: z.boolean(),
  /** For scripts to find it by ("" for none). */
  name: z.string().trim().max(120),
});
export type LightFields = z.infer<typeof LightFields>;
export const Light = z.object({ id: Id, fields: LightFields, revision: Revision, origin: Origin });
export type Light = z.infer<typeof Light>;
export const CreateLight = z.object({ fields: LightFields.partial({ kind: true, radius: true, angle: true, spread: true, falloff: true, colour: true, effects: true, on: true, name: true }) });
export type CreateLight = z.infer<typeof CreateLight>;
export const ChangeLight = z.object({ fields: LightFields.omit({ level: true }).partial() });
export type ChangeLight = z.infer<typeof ChangeLight>;
export const LIGHT_DEFAULTS = { kind: "point", radius: 20, angle: 0, spread: 60, falloff: 8, colour: "#ffd27f", effects: [], on: true, name: "" } as const satisfies Partial<Omit<LightFields, "effects">> & { effects: readonly never[] };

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
  /** One of: a creature of the world's, one of the campaign's characters, or something in one of World's lists. */
  creature: Id.nullable(), character: Id.nullable(), thing: Id.nullable(),
});
export type PlacementFields = z.infer<typeof PlacementFields>;
export const Placement = z.object({ id: Id, fields: PlacementFields, revision: Revision, origin: Origin, of: z.string().nullable() });
export type Placement = z.infer<typeof Placement>;
export const CreatePlacement = z.object({ fields: PlacementFields.partial({ name: true, creature: true, character: true, thing: true }) });
export const ChangePlacement = z.object({ fields: PlacementFields.omit({ level: true }).partial() });
export const PLACEMENT_DEFAULTS = { name: "", creature: null, character: null, thing: null } as const;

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

// ---- F4f: terrain, hazards and triggers ----

/** Where a terrain, hazard or trigger is, in feet: a circle, a rectangle, or (triggers only) a tripwire or a thing at a spot. */
export const AreaShape = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("circle"), at: Spot, radius: z.number().positive().max(10000) }),
  z.object({ kind: z.literal("rect"), a: Spot, b: Spot }),
  z.object({ kind: z.literal("line"), a: Spot, b: Spot }),
  z.object({ kind: z.literal("thing"), at: Spot }),
]);
export type AreaShape = z.infer<typeof AreaShape>;

/** Traits the rules know: terrain has them, a hazard can give them. */
export const TerrainTrait = z.enum(["difficult", "deep", "slippery", "flammable", "frozen", "impassable", "obscures"]);
export type TerrainTrait = z.infer<typeof TerrainTrait>;
export const TRAIT_LABELS: Record<TerrainTrait, string> = {
  difficult: "Difficult (slows movement)", deep: "Deep", slippery: "Slippery", flammable: "Flammable", frozen: "Frozen",
  impassable: "Impassable", obscures: "Obscures sight",
};

export const TerrainFields = z.object({ level: Id, name: Name, shape: AreaShape, traits: z.array(TerrainTrait).max(7) });
export type TerrainFields = z.infer<typeof TerrainFields>;
export const Terrain = z.object({ id: Id, fields: TerrainFields, revision: Revision, origin: Origin });
export type Terrain = z.infer<typeof Terrain>;
export const CreateTerrain = z.object({ fields: TerrainFields.partial({ name: true, traits: true }) });
export const ChangeTerrain = z.object({ fields: TerrainFields.omit({ level: true }).partial() });
export const TERRAIN_DEFAULTS = { name: "", traits: [] } as const;

/** When someone is caught or a trigger fires. */
export const Moment = z.enum(["enter", "start-turn", "end-turn", "end-move", "stay", "leave", "interact"]);
export type Moment = z.infer<typeof Moment>;
export const MOMENT_LABELS: Record<Moment, string> = {
  enter: "Comes in", "start-turn": "Starts a turn in it", "end-turn": "Ends a turn in it", "end-move": "Ends a move in it",
  stay: "Stays in it", leave: "Leaves", interact: "Interacts with it",
};
export const Whom = z.enum(["everyone", "players", "creatures"]);
export const WHOM_LABELS: Record<z.infer<typeof Whom>, string> = { everyone: "Everyone", players: "The players' characters", creatures: "The creatures" };
export const Shown = z.enum(["always", "found", "never"]);

export const HazardFields = z.object({
  level: Id, name: Name, shape: AreaShape, look: EffectLook.nullable(),
  /** Always active, or dormant until set off (by someone, a trigger or a script). */
  start: z.enum(["active", "dormant"]),
  lasts: z.enum(["instant", "rounds", "until-off"]), rounds: z.number().int().min(1).max(1000),
  catches: z.array(Moment.exclude(["end-move", "interact"])).max(5), whom: Whom,
  once: z.boolean(), stops: z.boolean(), shown: Shown,
  damage: z.string().trim().max(60), save: z.object({ ability: z.string().trim().min(1).max(30), dc: z.number().int().min(1).max(40),
    /** F6c3 (Loren: "bring it back"): a made save halves the damage (true) or avoids it (false); hazards made before halve. */
    half: z.boolean().default(true) }).nullable(),
  traits: z.array(TerrainTrait).max(7),
  /** Effects of the world's it gives; a clip heard while it's hidden. */
  effects: z.array(Id).max(20), sound: Id.nullable(),
});
export type HazardFields = z.infer<typeof HazardFields>;
export const Hazard = z.object({ id: Id, fields: HazardFields, revision: Revision, origin: Origin, effectNames: z.array(z.string()) });
export type Hazard = z.infer<typeof Hazard>;
export const CreateHazard = z.object({ fields: HazardFields.partial().required({ level: true, shape: true }) });
export const ChangeHazard = z.object({ fields: HazardFields.omit({ level: true }).partial() });
export const HAZARD_DEFAULTS = {
  name: "", look: null, start: "active", lasts: "until-off", rounds: 1, catches: ["enter"], whom: "everyone", once: false, stops: false,
  shown: "always", damage: "", save: null, traits: [], effects: [], sound: null,
} as const;

/** One outcome of a trigger, in order; what it acts on is `target` (a door, light, map effect, hazard or script). */
export const StepDo = z.enum(["open-door", "close-door", "lock-door", "unlock-door", "light-on", "light-off", "effect-on", "effect-off", "hazard-on", "hazard-off", "script", "reveal", "stop"]);
export type StepDo = z.infer<typeof StepDo>;
export const STEP_LABELS: Record<StepDo, string> = {
  "open-door": "Open a door", "close-door": "Close a door", "lock-door": "Lock a door", "unlock-door": "Unlock a door",
  "light-on": "Switch a light on", "light-off": "Switch a light off", "effect-on": "Switch a map effect on", "effect-off": "Switch a map effect off",
  "hazard-on": "Set off a hazard", "hazard-off": "Switch a hazard off", script: "Run a script", reveal: "Reveal a discovery", stop: "Stop here",
};
/** The kind of thing a step acts on. */
export const STEP_TARGET: Record<StepDo, "structure" | "light" | "map_effect" | "hazard" | "script" | "discovery" | null> = {
  "open-door": "structure", "close-door": "structure", "lock-door": "structure", "unlock-door": "structure",
  "light-on": "light", "light-off": "light", "effect-on": "map_effect", "effect-off": "map_effect",
  "hazard-on": "hazard", "hazard-off": "hazard", script: "script", reveal: "discovery", stop: null,
};
export const TriggerStep = z.object({ do: StepDo, target: Id.nullable() });
export type TriggerStep = z.infer<typeof TriggerStep>;
export const TriggerFields = z.object({
  level: Id, name: Name, shape: AreaShape, fires: z.array(Moment.exclude(["stay", "leave"])).max(5), whom: Whom,
  once: z.boolean(), shown: Shown, steps: z.array(TriggerStep).max(20),
});
export type TriggerFields = z.infer<typeof TriggerFields>;
export const MapTrigger = z.object({ id: Id, fields: TriggerFields, revision: Revision, origin: Origin, stepNames: z.array(z.string()) });
export type MapTrigger = z.infer<typeof MapTrigger>;
export const CreateTrigger = z.object({ fields: TriggerFields.partial().required({ level: true, shape: true }) });
export const ChangeTrigger = z.object({ fields: TriggerFields.omit({ level: true }).partial() });
export const TRIGGER_DEFAULTS = { name: "", fires: ["enter"], whom: "everyone", once: true, shown: "found", steps: [] } as const;
