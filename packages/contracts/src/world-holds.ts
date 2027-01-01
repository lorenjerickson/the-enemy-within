import { z } from "zod";
import { ConditionDraft } from "./conditions.ts";

/** What a world holds, as its system's World entity says: a list for each it has, what can go in it and what's in it. */
const Plain = z.union([z.string().max(4000), z.number(), z.boolean()]).nullable();
/** The condition a field holds: one of the system's, or one drawn for this alone, and what each of its inputs is given: a value, the id of something the world has, or `self`. */
const Given = z.record(z.string().max(40), Plain);
export const HeldCondition = z.union([z.object({ condition: z.string().max(60), with: Given }).strict(), z.object({ drawn: ConditionDraft, with: Given }).strict()]);
export type HeldCondition = z.infer<typeof HeldCondition>;
/** Points on a map, joined up in order. */
export const HeldLine = z.object({ points: z.array(z.object({ x: z.number(), y: z.number() }).strict()).max(200) }).strict();
export type HeldLine = z.infer<typeof HeldLine>;
/** What's in a field: one value, a list of them, one under each key, a condition, a line, or nothing. */
export const HeldValue = z.union([Plain, HeldCondition, HeldLine, z.array(Plain), z.record(z.string(), Plain)]);
export type HeldValue = z.infer<typeof HeldValue>;
export const HeldBlank = z.object({
  key: z.string(), label: z.string(),
  /** Null when it holds something that can't be filled in here; `holds` says what. */
  type: z.enum(["number", "text", "yes-no", "dice", "choice", "pick", "media", "condition", "position", "area", "line", "color"]).nullable(), holds: z.string(),
  /** One of the app's own, which the app gives a condition's input by itself. */
  app: z.string().optional(),
  /** While it's yes, the line this is on a map as is open. */
  opens: z.literal(true).optional(),
  /** On a door or a window: whether it can be opened at all, or whether it's locked. */
  shuts: z.enum(["openable", "locked"]).optional(),
  /** A field with a yes or no for each value of an enum: which enum, and whether it says what stops the area of what has it. A line stops that when it says yes to one of the same. */
  keyed: z.string().optional(), stopsArea: z.literal(true).optional(),
  /** The area of what has it stops what this says yes to, at its edge. */
  ground: z.literal(true).optional(),
  /** What stops this area besides what its thing says does, each an enum and one of its values. */
  stoppedBy: z.array(z.string()).optional(),
  /** What a light on a level, or the level, has it for. */
  light: z.enum(["fades", "color", "on", "without"]).optional(),
  /** What an effect on a light has it for. */
  effect: z.enum(["rate", "amount", "takes", "colors", "steady"]).optional(),
  /** What a way to another level has it for: the level it's on, the one it leads to, and whether it goes both ways. */
  leads: z.enum(["from", "to", "both"]).optional(),
  /** On Campaign: the level its party starts on, or the area on it. */
  party: z.enum(["level", "area"]).optional(),
  /** What a creature is on a level by; on that, where it is and its picture; and on a character, who controls it. */
  token: z.enum(["token", "position", "art", "control"]).optional(),
  /** What a placement on a level has for what's there and where; what that has for how much it is, of what, and what's said about it; what that has for whom; what reveals a discovery, and to whom; and the discoveries in an item. */
  find: z.enum(["thing", "position", "description", "public", "private", "revealed", "value", "type", "grants", "granted", "recipient", "target", "title", "veracity", "trigger", "discoveries", "when", "audience", "cues", "effect"]).optional(),
  /** What an effect, or a layer of one, has it for. */
  fx: z.enum(["name", "type", "blocks", "blockedBy", "media", "loops", "volume", "fallOff", "intensity", "layers", "shape", "colors", "amount", "life", "sizeAtStart", "sizeAtEnd", "opacityAtStart", "opacityAtEnd", "speed", "direction", "spread", "drag", "spin", "variation", "glows", "middle", "effects"]).optional(),
  /** On a grant's target: each kind of thing a modifier can change, as Modifier Type has it, that a character has. `which`, those every character has; `later`, it's one they'll have by then. */
  targets: z.array(z.object({ type: z.string(), which: z.array(z.object({ value: z.string(), label: z.string() })), later: z.boolean() })).optional(),
  /** What the engine reads it for: a location's levels, or a level's picture, how far across that is, and what's placed on it. */
  place: z.enum(["levels", "picture", "scale", "background", "placed"]).optional(),
  /** A `pick` is the id of one of the world's things that's one of these entities; `from`, which of World's lists have some. `media` is the id of something in the world's media library. */
  from: z.array(z.object({ key: z.string(), label: z.string() })), of: z.array(z.string()),
  choices: z.array(z.string()), many: z.boolean(), keys: z.array(z.string()).nullable(), starts: HeldValue,
});
export type HeldBlank = z.infer<typeof HeldBlank>;
export const HeldThing = z.object({ id: z.string(), /** Which of World's lists it's in; "*" when it was made in another thing's field. */ in: z.string(), is: z.string(), what: z.string(), name: z.string(), revision: z.number().int(), values: z.record(z.string(), HeldValue), /** The system comes with it, so a world has it but can't change it. */ system: z.literal(true).optional(), /** It's of an entity that's copied when it's chosen. */ template: z.literal(true).optional(), /** What it's a copy of. */ source: z.object({ id: z.string(), name: z.string() }).optional(), /** The maps it's placed on. */ onMaps: z.array(z.string()) });
export type HeldThing = z.infer<typeof HeldThing>;
export const HeldList = z.object({ key: z.string(), label: z.string(), /** It's the characters every world and campaign has. */ characters: z.literal(true).optional(), can: z.array(z.object({ id: z.string(), name: z.string(), /** It can be put on a map. */ onMap: z.boolean(), /** Which of what's built on a level it is, or is a kind of. */ structure: z.enum(["door", "window", "wall", "levelTransition"]).optional(), /** It's a danger on a level, or what sets one off. */ danger: z.enum(["hazard", "trigger"]).optional(), /** What it is to find on a level. */ find: z.enum(["item", "loot", "discovery", "knowledge", "objective", "modifier"]).optional(), /** What it does to a light that has it. */ does: z.enum(["dims", "color", "off", "reach", "fades"]).optional(), /** Only its kinds do anything, so one is made of those. */ general: z.literal(true).optional(), blanks: z.array(HeldBlank) })), things: z.array(HeldThing) });
export type HeldList = z.infer<typeof HeldList>;

/** World's own fields and what's in them; nothing in a world whose system has no World of its own. Its revision is 0 until it's first saved. */
const Own = z.object({ of: z.object({ id: z.string(), name: z.string(), blanks: z.array(HeldBlank) }), thing: HeldThing });
export const WorldsOwn = z.object({ own: Own.nullable(), /** In a campaign, Campaign's own fields the same way. */ campaign: Own.nullable() });
export type WorldsOwn = z.infer<typeof WorldsOwn>;

/** Where one is made: in one of World's lists, or in a field of another thing, or of the world itself when `thing` is null, or of the campaign itself when it's "campaign"; `under`, when the field has one for each key. */
export const CreateHeld = z.object({ in: z.union([z.string(), z.object({ thing: z.string().nullable(), field: z.string(), under: z.string().nullable() }).strict()]), is: z.string(), values: z.record(z.string(), HeldValue), /** In a field of another thing: a copy of this template, but for these values. */ from: z.string().optional() }).strict();
export type CreateHeld = z.infer<typeof CreateHeld>;
export const ChangeHeld = z.object({ values: z.record(z.string(), HeldValue) }).strict();
export type ChangeHeld = z.infer<typeof ChangeHeld>;
/** How far across a level's picture is, in the system's unit. */
export const ScaleLevel = z.object({ across: z.number().positive().max(1_000_000) }).strict();
export type ScaleLevel = z.infer<typeof ScaleLevel>;

/** Puts something on a level by its token, at a spot, or with nowhere to be takes it off the one it's on. A creature that isn't on one yet is copied; one that was only there is gone when it's taken off, and a character is still in its list. */
export const PutOn = z.object({ level: z.object({ id: z.string(), field: z.string() }).strict(), at: z.object({ x: z.number(), y: z.number() }).strict() }).strict().nullable();
export type PutOn = z.infer<typeof PutOn>;
/** Who that was, as it is now, with its token and its level's; and the level it was on before, when that's another. */
export const IsOn = z.object({ thing: HeldThing, token: HeldThing.nullable(), level: HeldThing.nullable(), left: HeldThing.nullable() });
export type IsOn = z.infer<typeof IsOn>;

/** Puts something to find on a level, all at once: a new one of these, or one the world has, which is copied when it's a template. */
const Spot = z.object({ x: z.number(), y: z.number() }).strict();
export const PlaceFind = z.union([z.object({ at: Spot, is: z.string() }).strict(), z.object({ at: Spot, from: z.string() }).strict()]);
export type PlaceFind = z.infer<typeof PlaceFind>;
/** Its placement, what's there, and what that has of its own. */
export const PlacedFind = z.object({ placement: HeldThing, thing: HeldThing, parts: z.array(HeldThing) });
export type PlacedFind = z.infer<typeof PlacedFind>;
/** Has a discovery grant something, all at once: a new one of these, or one the world has, which is copied when it's a template; and who it goes to, one of what a recipient can be. */
export const AddGrant = z.union([z.object({ to: z.string(), is: z.string() }).strict(), z.object({ to: z.string(), from: z.string() }).strict()]);
export type AddGrant = z.infer<typeof AddGrant>;
/** The discovery with it, the grant, what's granted and what that has. */
export const AddedGrant = z.object({ discovery: HeldThing, grant: HeldThing, thing: HeldThing, parts: z.array(HeldThing) });
export type AddedGrant = z.infer<typeof AddedGrant>;

/** What conditions the world's system has, and how to fill in what an input of each type is given. */
export const HeldAsks = z.object({ conditions: z.array(z.object({ id: z.string(), name: z.string(), inputs: z.array(z.object({ id: z.string(), name: z.string(), type: z.string() })) })), types: z.record(z.string(), HeldBlank) });
export type HeldAsks = z.infer<typeof HeldAsks>;

export const WORLD_HOLDS_ROUTES = {
  holds: { method: "GET", path: "/worlds/:w/holds", body: null, answer: z.array(HeldList) },
  add: { method: "POST", path: "/worlds/:w/holds", body: CreateHeld, answer: HeldThing },
  asks: { method: "GET", path: "/worlds/:w/holds/asks", body: null, answer: HeldAsks },
  loose: { method: "GET", path: "/worlds/:w/holds/loose", body: null, answer: HeldList },
  own: { method: "GET", path: "/worlds/:w/holds/own", body: null, answer: WorldsOwn },
  saveOwn: { method: "PUT", path: "/worlds/:w/holds/own", body: ChangeHeld, answer: HeldThing },
  saveCampaignsOwn: { method: "PUT", path: "/worlds/:w/campaigns/:c/holds/own/campaign", body: ChangeHeld, answer: HeldThing },
  change: { method: "PATCH", path: "/worlds/:w/holds/:id", body: ChangeHeld, answer: HeldThing },
  /** A level measured anew: everything that changed with it, as it is now, the level last. */
  scale: { method: "PUT", path: "/worlds/:w/holds/:id/scale", body: ScaleLevel, answer: z.array(HeldThing) },
  putOn: { method: "PUT", path: "/worlds/:w/holds/:id/on", body: z.object({ on: PutOn }).strict(), answer: IsOn },
  grant: { method: "POST", path: "/worlds/:w/holds/:id/grants", body: AddGrant, answer: AddedGrant },
  place: { method: "POST", path: "/worlds/:w/holds/:id/placements", body: PlaceFind, answer: PlacedFind },
  remove: { method: "DELETE", path: "/worlds/:w/holds/:id", body: null, answer: null },
} as const;
