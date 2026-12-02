import { z } from "zod";
import { AssetId, CampaignId, CharacterId, DiscoveryId, HazardId, LevelId, LightId, LocationId, MapVfxId, SecretId, StructureId, TokenId, TriggerId } from "./ids.ts";
import { Attribute, Look } from "./basics.ts";
import { Effect, WhenEnds } from "./effects.ts";
import { Owner } from "./ownership.ts";
import { Point } from "./tokens.ts";

/**
 * Hazards and map triggers: places on a map that do something to whoever is in them (claude/hazards-design.md), and
 * zones that make things happen. Each is defined once (by the GM in the world, or left by play in a campaign) and its
 * state in a campaign is an overlay: deactivated, activated on whom, found…
 *
 * **Activate** means one thing (Loren, 2026-11-27): an inactive hazard becomes active, and a dormant one (a trap) goes
 * off at once on whoever is in it. **Deactivate**: it stops, with its look and sound.
 */

/** A shape on a map, in grid units: a circle, cone or line from an origin (dir: radians, size: radius or length), or a rectangle. */
export const AreaAt = z.object({
  shape: z.enum(["circle", "cone", "line", "rect"]),
  origin: Point,
  dir: z.number(),
  size: z.number(), // grid units (a rectangle: half its longer side)
  w: z.number().optional(), // a rectangle's width and height
  h: z.number().optional(),
});
export type AreaAt = z.infer<typeof AreaAt>;

/** Where something covers: the location, the level within it, and its shape on that level, as one value (like a token's position). */
export const MapArea = z.object({ locationId: LocationId, levelId: LevelId, area: AreaAt });
export type MapArea = z.infer<typeof MapArea>;

/** When an area catches someone: coming into it, starting a round in it, ending a round in it, staying in it, leaving it. */
export const AreaFires = z.enum(["enter", "start", "end", "inside", "leave"]);
export type AreaFires = z.infer<typeof AreaFires>;
/** Who it's for (anyone, the party, their enemies) and how often (once, then spent; once for each creature; every time). */
export const ForWhom = z.enum(["", "party", "hostile"]);
export type ForWhom = z.infer<typeof ForWhom>;
export const HowOften = z.enum(["once", "each", "always"]);
export type HowOften = z.infer<typeof HowOften>;
/** What the place itself does to moving through it. */
export const Trait = z.enum(["frozen", "impassable", "deep"]);
export type Trait = z.infer<typeof Trait>;

/** A hazard: one tool for traps, clouds, fire, wards and weather. */
export const Hazard = z.object({
  id: HazardId,
  owner: Owner, // drawn by the GM in the world, or left in a campaign by play (a fire wall, spilt oil)
  by: TokenId.nullable().optional(), // left by whose action
  name: z.string(),
  place: MapArea,
  ends: z.number(), // game minutes (far off: until removed)
  // Activation
  activation: z.enum(["always", "dormant"]).default("always"), // always active unless deactivated, or dormant until activated
  activatedBy: z.array(z.enum(["enter", "start", "end"])).default([]), // dormant: what someone does that activates it (coming into it…)
  activatedByTrigger: z.boolean().default(false), // dormant: a map trigger can activate it
  activeFor: z.enum(["instant", "time", "untilOff"]).default("instant"), // once activated: an instant, a while, until deactivated
  activeMinutes: z.number().optional(), // "time": how long
  activatesWhen: z.string().optional(), // a script condition: activated as it becomes true
  deactivatesWhen: z.string().optional(),
  // Whom it catches, and how
  fires: z.array(AreaFires).default(["end"]),
  who: ForWhom.default(""),
  often: HowOften.default("always"),
  stops: z.boolean().default(false), // stops whoever activates it
  // What it does
  damage: z.string().nullable(),
  damageType: z.string().optional(), // a damage type (fire, poison…); also its kind of harm for lingering
  save: Attribute,
  dc: z.number(), // its save's DC (99: no save)
  half: z.boolean(), // a save halves the damage (else negates it)
  effects: z.array(Effect).optional(), // effects on whoever it catches (its own copies)
  effectsWhenEnds: WhenEnds.optional(), // what they do once someone leaves it (E6-4): end at once, or run their own duration. Optional only until E6-4d-2 (seam)
  lingers: z.boolean().default(false), // its harm builds while they stay, and keeps landing after they leave
  buildUp: z.number().default(1),
  decay: z.number().default(2),
  flammable: z.boolean().default(false), // fire reaching it sets it burning
  obscures: z.boolean().default(false), // fog, smoke: no one sees further than 15 ft into it
  traits: z.array(Trait).default([]), // as defined (play can change them: see HazardState)
  // How it's seen and heard
  visibility: z.enum(["shown", "hidden", "gm"]).default("shown"), // always; once found or seen activating; never (GM only)
  findDc: z.number().default(14), // hidden: a Search beating this finds it
  look: Look,
  noLook: z.boolean().default(false), // an outline only (a pit)
  sound: AssetId.optional(), // loops while it's on
  soundHidden: z.boolean().default(false), // heard even before it's found
});
export type Hazard = z.infer<typeof Hazard>;

/** A hazard's state in one campaign. */
export const HazardState = z.object({
  campaignId: CampaignId,
  hazardId: HazardId,
  deactivated: z.boolean(),
  found: z.boolean(),
  activatedOn: z.array(TokenId), // whom it has activated on
  seenBy: z.array(CharacterId), // characters who saw it activate (they see it now)
  activeUntil: z.number().nullable(), // activated: active until this game time
  spent: z.boolean(), // a "once" hazard that has activated: gone from the map
  traits: z.array(Trait), // now (a frozen pond thawed by fire is deep again)
  whenHeld: z.object({ activates: z.boolean().optional(), deactivates: z.boolean().optional() }), // how its script conditions stood at the last check
});
export type HazardState = z.infer<typeof HazardState>;

/** What a map trigger does when it fires. */
export const TriggerOutcome = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("door"), door: StructureId, to: z.enum(["open", "close", "lock", "unlock"]) }),
  z.object({ kind: z.literal("light"), light: LightId, on: z.boolean() }),
  z.object({ kind: z.literal("vfx"), vfx: MapVfxId, on: z.boolean() }), // a placed VFX (rain, fog…)
  z.object({ kind: z.literal("secret"), secret: SecretId }), // revealed to the players
  z.object({ kind: z.literal("discovery"), discovery: DiscoveryId }), // into the party's journals
  z.object({ kind: z.literal("hazard"), hazard: HazardId, to: z.enum(["activate", "deactivate"]) }),
  z.object({ kind: z.literal("stop") }), // stops whoever fired it
  z.object({ kind: z.literal("script"), script: z.string() }), // a game script, run on this level
]);
export type TriggerOutcome = z.infer<typeof TriggerOutcome>;

/** A map trigger: a zone that makes things happen when someone comes into it (or Interacts with it: a lever). */
export const MapTrigger = z.object({
  id: TriggerId,
  name: z.string(),
  place: MapArea,
  firesWhen: z.array(AreaFires), // someone comes into it, starts or ends a round in it…
  who: ForWhom,
  often: HowOften,
  outcomes: z.array(TriggerOutcome),
  interact: z.boolean(), // also fires when someone within reach Interacts with it
  visibility: z.enum(["gm", "hidden", "shown"]), // players: never see it; once found; always
  findDc: z.number(),
});
export type MapTrigger = z.infer<typeof MapTrigger>;
/** A map trigger's state in one campaign. */
export const TriggerState = z.object({ campaignId: CampaignId, triggerId: TriggerId, firedFor: z.array(TokenId), found: z.boolean() });
export type TriggerState = z.infer<typeof TriggerState>;
