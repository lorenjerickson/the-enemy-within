import { z } from "zod";
import { EquipSlot, ItemType } from "./catalog.ts";

/**
 * What an artifact can be (G0d D9, D14: the database keeps the kind as an enum). Every authored thing is an artifact
 * of one of these kinds, with its fields in revisions and its references in links (D14a). Map parts are G0b M38's.
 * A new kind is a decision recorded in the spec, then a migration that adds it to the enum.
 */
export const ARTIFACT_KINDS = [
  // the catalogue (G0b M18–M26)
  "item",
  "creature",
  "effect",
  "action",
  "profession",
  "rank",
  "script",
  "media",
  // characters and relationships (M27, M32)
  "character",
  "faction",
  // maps (M36–M38)
  "location",
  "level",
  "structure",
  "tile",
  "light",
  "map_effect",
  "sound",
  "note",
  "control",
  "placement",
  "trigger",
  "hazard",
  "terrain",
  "party_start",
  "discovery_placement",
  // the story (M42–M48)
  "story",
  "discovery",
  "assertion",
  "objective",
  // what a world holds of its system's own entities, as its World entity says
  "thing",
] as const;

export const ArtifactKind = z.enum(ARTIFACT_KINDS);
export type ArtifactKind = z.infer<typeof ArtifactKind>;

/** Kinds that can't be overlaid in a layer above the one that made them (G0b M42, G0d D9). */
export const NOT_OVERLAID: readonly ArtifactKind[] = ["discovery", "objective"];

/** Who wrote an artifact or a revision (G0b M3). */
export const AuthorRole = z.enum(["gm", "player"]);
export type AuthorRole = z.infer<typeof AuthorRole>;

/** The three layers an artifact or link can live in (G0b M13). */
export const LayerKind = z.enum(["world", "campaign", "run"]);
export type LayerKind = z.infer<typeof LayerKind>;

/** An account's roles (G0b M1). */
export const AccountRole = z.enum(["player", "gm", "admin", "spectator", "designer"]);
export type AccountRole = z.infer<typeof AccountRole>;

/** A run's status (G0b M9, M11). */
export const RunStatus = z.enum(["set-up", "playing", "ended"]);
export type RunStatus = z.infer<typeof RunStatus>;

/** Anything JSON can hold: what an artifact's fields are made of. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
const JsonValue: z.ZodType<Json> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(JsonValue), z.record(z.string(), JsonValue)]),
);

const ANY_UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** The path of the first identity found anywhere in a JSON value, or undefined (G0d D14a). */
export function identityIn(value: Json, path = ""): string | undefined {
  if (typeof value === "string") return ANY_UUID.test(value) ? path || "(value)" : undefined;
  if (Array.isArray(value)) {
    for (const [i, v] of value.entries()) {
      const found = identityIn(v, `${path}[${i}]`);
      if (found) return found;
    }
    return undefined;
  }
  if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (ANY_UUID.test(k)) return `${path}.${k}`;
      const found = identityIn(v, `${path}.${k}`);
      if (found) return found;
    }
  }
  return undefined;
}

/**
 * An artifact's fields (G0d D9, D14a): values and shapes only, never another artifact's identity: every reference is
 * a link. Each kind's own shape is checked by its Tier 2 slice; this is what every kind shares.
 */
export const ArtifactFields = z.record(z.string(), JsonValue).superRefine((fields, ctx) => {
  const at = identityIn(fields);
  if (at) ctx.addIssue({ code: "custom", message: `fields hold no identities: references are links (D14a), found one at ${at}` });
});
export type ArtifactFields = z.infer<typeof ArtifactFields>;

/** A JSON shape the rules read carries its schema's version (G0d D6). */
export const ShapeVersion = z.number().int().positive();
export type ShapeVersion = z.infer<typeof ShapeVersion>;

/**
 * An item's fields (the worked example of a kind's own shape): a name, and a weight if it has one. Its other fields
 * pass through until the catalogue moves over and gives them shapes.
 */
/** G3 adds type and description; optional, so earlier drafts still read. `image` was G3's picture path: from G6 a
 *  picture is a link of kind "image" to a media asset (D14a), and this field is no longer written. */
export const ItemFields = z.object({
  name: z.string().min(1),
  type: ItemType.optional(),
  description: z.string().optional(),
  image: z.string().nullable().optional(),
  weight: z.number().nonnegative().optional(),
  value: z.number().int().nonnegative().optional(),
  rarity: z.enum(["mundane", "uncommon", "rare", "legendary", "unique"]).optional(),
  quality: z.enum(["crude", "common", "fine", "exquisite", "masterwork"]).optional(),
  /** F2c: what it holds are its own copies (a name each, and the library name they came from), never identities. */
  effects: z.array(z.object({ from: z.string(), effect: z.object({ name: z.string().min(1) }).catchall(JsonValue), whenUnequipped: z.enum(["ends", "runs"]) })).optional(),
  actions: z.array(z.object({
    from: z.string(),
    action: z.object({ name: z.string().min(1) }).catchall(JsonValue),
    effects: z.array(z.object({ from: z.string(), effect: z.object({ name: z.string().min(1) }).catchall(JsonValue) })),
  })).optional(),
}).catchall(JsonValue);
export type ItemFields = z.infer<typeof ItemFields>;

/**
 * An effect's fields (F2a): a name, its rules as the sentences they were written as (each sentence's filled blanks, the
 * engine's grammar), its duration and lifecycle. Another effect a rule names is a link of kind "effect" (D14a), never
 * an id in the rules. Checked in full by the API's contract; here the name and the rules' shape.
 */
export const EffectFields = z.object({
  name: z.string().min(1),
  rules: z.array(z.record(z.string(), z.union([z.string(), z.number()]))).optional(),
}).catchall(JsonValue);
export type EffectFields = z.infer<typeof EffectFields>;

/**
 * An action's fields (F2b): the frozen app's action, naming the effects it puts on its user or its target (a name, as an
 * effect's rules name effects; links come with copies, F2c). Checked in full by the API's contract; here the name and
 * the effects' shape.
 */
export const ActionFields = z.object({
  name: z.string().min(1),
  effects: z.array(z.object({ name: z.string().min(1), on: z.enum(["self", "target"]) })).optional(),
}).catchall(JsonValue);
export type ActionFields = z.infer<typeof ActionFields>;

const Copies = {
  effects: z.array(z.object({ from: z.string(), effect: z.object({ name: z.string().min(1) }).catchall(JsonValue) })).optional(),
  actions: z.array(z.object({
    from: z.string(),
    action: z.object({ name: z.string().min(1) }).catchall(JsonValue),
    effects: z.array(z.object({ from: z.string(), effect: z.object({ name: z.string().min(1) }).catchall(JsonValue) })),
  })).optional(),
};

/**
 * A creature's fields (F2d): its stat block, the slots it has, and its own copies of effects and actions (as an item's).
 * Its portrait, tokens and the items in its slots are links (kinds "image", "token-overhead", "token-side" and
 * "equip:<slot>"), never fields (D14a). Checked in full by the API's contract; here the name and the copies' shape.
 */
export const CreatureFields = z.object({
  name: z.string().min(1),
  slots: z.array(EquipSlot).optional(),
  ...Copies,
}).catchall(JsonValue);
export type CreatureFields = z.infer<typeof CreatureFields>;

/** A profession's fields (F2e): its ranks point at it (a rank's "profession" link). */
export const ProfessionFields = z.object({ name: z.string().min(1) }).catchall(JsonValue);
export type ProfessionFields = z.infer<typeof ProfessionFields>;

/**
 * A rank's fields (F2e): its modifiers and its own copies of actions. Its profession, the ranks it follows and its
 * starting items are links ("profession", "follows", "starts-with").
 */
export const RankFields = z.object({
  name: z.string().min(1),
  modifiers: z.array(z.object({ target: z.string().min(1), value: z.string().min(1) })).optional(),
  actions: Copies.actions,
}).catchall(JsonValue);
export type RankFields = z.infer<typeof RankFields>;

/** A library script's fields (F2f): its name (unique case aside across the world, D14), what it's for, and its source. */
export const ScriptFields = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
  source: z.string().optional(),
}).catchall(JsonValue);
export type ScriptFields = z.infer<typeof ScriptFields>;

/**
 * A character's fields (F3a, D17): its name, and its own values over its creature's under the creature's field names
 * (null: reads from the creature). Its creature and rank are links ("creature", "rank"); so are its own portrait and
 * tokens, and the items in its slots when its equipment is its own (`slots` set).
 */
export const CharacterFields = z.object({
  name: z.string().min(1),
  slots: z.array(EquipSlot).nullable().optional(),
  effects: Copies.effects.nullable(),
  actions: Copies.actions.nullable(),
}).catchall(JsonValue);
export type CharacterFields = z.infer<typeof CharacterFields>;

/** A media asset's fields (G6, D22b): what it is; its bytes are in object storage and never change. */
export const MediaFields = z.object({
  name: z.string().min(1),
  kind: z.enum(["image", "audio", "video"]),
  use: z.enum(["portrait", "token", "background", "map", "tile", "ambient", "other"]),
  contentType: z.string().min(1),
  bytes: z.number().int().positive(),
});
export type MediaFields = z.infer<typeof MediaFields>;

/** A location's fields (F4a, M37): the location it's inside is a link ("parent"). */
export const LocationFields = z.object({ name: z.string().min(1) }).catchall(JsonValue);
export type LocationFields = z.infer<typeof LocationFields>;

/**
 * A level's fields (F4a, M36–M37): where it sits among its location's levels (higher is further up) and its look. Its
 * location and its map image are links ("location", "map"); its scale is pixels of that image per foot, null until set.
 */
export const LevelFields = z.object({
  name: z.string().min(1),
  position: z.number().int().optional(),
  perspective: z.enum(["overhead", "portrait", "scenic"]).optional(),
  figureHeight: z.number().positive().optional(),
  pixelsPerFoot: z.number().positive().nullable().optional(),
  background: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  illumination: z.number().min(0).max(1).optional(),
}).catchall(JsonValue);
export type LevelFields = z.infer<typeof LevelFields>;

const MapSpot = z.object({ x: z.number(), y: z.number() });
/**
 * A structure's fields (F4b, D3, M38): a wall, door, window or level link on one level, its two ends in feet from the
 * map's top-left corner (a link is the rectangle between them). Its level and the level a link leads to are links
 * ("level", "leads-to"); a door's name, open, locked and lock DC are its own. That the ends differ is the API's check.
 */
export const StructureFields = z.object({
  kind: z.enum(["wall", "door", "window", "link"]),
  a: MapSpot,
  b: MapSpot,
  name: z.string().optional(),
  open: z.boolean().optional(),
  locked: z.boolean().optional(),
  lockDc: z.number().int().min(1).optional(),
}).catchall(JsonValue);
export type StructureFields = z.infer<typeof StructureFields>;

/** A tile's fields (F4c, D4): an image of the world's media (link "image") placed and sized in feet, turned, ordered. */
export const TileFields = z.object({
  x: z.number(), y: z.number(), width: z.number().positive(), height: z.number().positive(),
  rotation: z.number().optional(), order: z.number().int().optional(),
}).catchall(JsonValue);
export type TileFields = z.infer<typeof TileFields>;
/** A light's fields (F4c, D5): a point light or a cone at a spot, its reach in feet, and how it starts. */
export const LightFields = z.object({
  kind: z.enum(["point", "cone"]), at: MapSpot, radius: z.number().positive(),
  angle: z.number().optional(), spread: z.number().optional(), colour: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  flicker: z.boolean().optional(), on: z.boolean().optional(), name: z.string().optional(),
}).catchall(JsonValue);
export type LightFields = z.infer<typeof LightFields>;
/** A map effect's fields (F4c, D5): a look over the whole map or a rectangle, its intensity, and how it starts. */
export const MapEffectFields = z.object({
  look: z.string().min(1), area: z.object({ a: MapSpot, b: MapSpot }).nullable().optional(),
  intensity: z.number().min(0).max(1).optional(), on: z.boolean().optional(), name: z.string().optional(),
}).catchall(JsonValue);
export type MapEffectFields = z.infer<typeof MapEffectFields>;
/**
 * F4d: a sound (a positional sound at a spot, its audio a link "audio"; or, marked ambient, a level's playlist, its
 * clips' audio links "clip" and their modes here), a note, a control (link "script").
 */
export const SoundFields = z.object({
  ambient: z.boolean().optional(), name: z.string().optional(), volume: z.number().min(0).max(1).optional(),
  at: MapSpot.optional(), reach: z.number().positive().optional(), loop: z.boolean().optional(),
  modes: z.array(z.enum(["loop", "layer", "event", "manual"])).optional(),
}).catchall(JsonValue);
export const NoteFields = z.object({ a: MapSpot, b: MapSpot, text: z.string().optional() }).catchall(JsonValue);
/** F4f: terrain, hazards and triggers (a hazard's effects and sound, a trigger's step targets, are links). */
const AreaShapeStored = z.object({ kind: z.enum(["circle", "rect", "line", "thing"]) }).catchall(JsonValue);
export const TerrainFields = z.object({ shape: AreaShapeStored }).catchall(JsonValue);
export const HazardFields = z.object({ shape: AreaShapeStored }).catchall(JsonValue);
export const TriggerFields = z.object({ shape: AreaShapeStored, steps: z.array(z.object({ do: z.string() })).optional() }).catchall(JsonValue);
/** F4e: a placement (links level, and creature or character) and the party's start (links level). */
export const PlacementFields = z.object({ at: MapSpot, name: z.string().optional() }).catchall(JsonValue);
export const PartyStartFields = z.object({ a: MapSpot, b: MapSpot }).catchall(JsonValue);
/** F5a: a discovery (its GM text is its GM-only facet; what it's on are "on" links) and its spot on a level (links level, discovery). */
export const DiscoveryFields = z.object({ name: z.string().min(1), text: z.string().optional() }).catchall(JsonValue);
export const DiscoverySpotFields = z.object({ at: MapSpot }).catchall(JsonValue);
/** F5b: an objective (its GM notes are its GM-only facet; whom it's for, what completes it, its scripts and discoveries are links). */
export const ObjectiveFields = z.object({ name: z.string().min(1), text: z.string().optional(), party: z.boolean().optional() }).catchall(JsonValue);
/**
 * One of the things a world holds: the World field it's in, which of its system's entities it is, and what was filled in,
 * by the keys the entity's fields are read by. `is` is the system's own id for the entity, not another artifact's, so it's
 * the one identity a field may hold. `name`: what it was called when it was last saved, for a list of what changed.
 */
export const ThingFields = z.object({ name: z.string(), in: z.string().min(1), is: z.string().min(1), values: z.record(z.string(), JsonValue) });
export type ThingFields = z.infer<typeof ThingFields>;
export const ControlFields = z.object({ edge: z.enum(["top", "right", "bottom", "left"]), label: z.string().min(1), icon: z.string().optional() }).catchall(JsonValue);

/**
 * Each kind's fields (G1): what the authoring contract is typed by, and what the repositories check. A kind without a
 * shape of its own yet takes the shared one (ArtifactFields); each area gives its kinds theirs as it moves over.
 */
export const ARTIFACT_SHAPES = {
  ...(Object.fromEntries(ARTIFACT_KINDS.map((k) => [k, ArtifactFields])) as { [K in ArtifactKind]: typeof ArtifactFields }),
  item: ItemFields,
  effect: EffectFields,
  action: ActionFields,
  creature: CreatureFields,
  profession: ProfessionFields,
  rank: RankFields,
  script: ScriptFields,
  character: CharacterFields,
  media: MediaFields,
  location: LocationFields,
  level: LevelFields,
  structure: StructureFields,
  tile: TileFields,
  light: LightFields,
  map_effect: MapEffectFields,
  sound: SoundFields,
  note: NoteFields,
  control: ControlFields,
  placement: PlacementFields,
  party_start: PartyStartFields,
  terrain: TerrainFields,
  hazard: HazardFields,
  trigger: TriggerFields,
  discovery: DiscoveryFields,
  discovery_placement: DiscoverySpotFields,
  objective: ObjectiveFields,
  thing: ThingFields,
} satisfies { [K in ArtifactKind]: z.ZodType<Record<string, Json>> };
export type ArtifactShapes = { [K in ArtifactKind]: z.infer<(typeof ARTIFACT_SHAPES)[K]> };
/** The fields of one kind of artifact. */
export type FieldsOf<K extends ArtifactKind> = ArtifactShapes[K];

const issues = (e: z.ZodError) => e.issues.map((i) => `${i.path.join(".") || "fields"}: ${i.message}`).join("; ");
/**
 * Checks fields for a kind: never an identity (D14a), and the kind's shape; `partial` for a change, which sets only
 * some fields. Gives the problems, or undefined if there are none.
 */
export function fieldProblems(kind: ArtifactKind, fields: unknown, partial = false): string | undefined {
  const shared = ArtifactFields.safeParse(kind === "thing" && fields && typeof fields === "object" ? { ...fields, is: "" } : fields);
  if (!shared.success) return issues(shared.error);
  const shape = ARTIFACT_SHAPES[kind];
  const own = (partial && shape instanceof z.ZodObject ? shape.partial() : shape).safeParse(fields);
  return own.success ? undefined : issues(own.error);
}
