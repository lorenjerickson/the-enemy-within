import { z } from "zod";
import { ActionId, CampaignId, EffectId, ItemId, LevelId, StructureId, TokenId, TriggerId } from "./ids.ts";
import { AreaShape, Attribute, Look, TargetCount, TargetWho } from "./basics.ts";
import { EquipSlot } from "./catalog.ts";
import { Effect } from "./effects.ts";
import { AreaFires, Hazard, TriggerOutcome } from "./hazards.ts";
import { Status } from "./tokens.ts";

/**
 * Round plans: what each token plans to do in the six seconds of a round (rounds are simultaneous: everyone plans,
 * then the round plays out), and improvisations (a player's own idea, settled with the GM). Live play.
 */

/** The actions on the Actions panel. */
export const PlayerAction = z.enum(["move", "dash", "evade", "pursue", "follow", "attack", "use", "interact", "assist", "hide", "search", "improvise", "shake", "refit", "wait", "dodge"]);
export type PlayerAction = z.infer<typeof PlayerAction>;

/** An action's area: its shape and size (feet), the save everyone caught rolls, and whether it stays on the map. */
export const AreaSpec = z.object({
  shape: AreaShape,
  ft: z.number(), // circle: radius; cone and line: length
  dc: z.number(),
  save: Attribute,
  half: z.boolean(), // a save halves the damage (else none)
  minutes: z.number().optional(), // stays on the map this long (a round is 0.1)
  look: Look.optional(),
  fires: z.array(AreaFires).optional(),
  at: z.literal("self").optional(), // a circle centred where its user stands
});
export type AreaSpec = z.infer<typeof AreaSpec>;

/** What an action leaves on whoever uses it and on its target, and for how long. */
export const ActionStatuses = z.object({ self: Status.optional(), target: Status.optional(), minutes: z.number() });
export type ActionStatuses = z.infer<typeof ActionStatuses>;

/** Who an action is for and how many: friendlies, enemies or anyone; one, exactly N, up to N, or all. */
export const Targeting = z.object({ who: TargetWho, count: TargetCount, n: z.number() });
export type Targeting = z.infer<typeof Targeting>;

/**
 * An action as an actor can use it now (one of its capabilities): from its gear, professions or kind, with its range in
 * squares, its area, what it leaves on whom, and who it's for.
 */
export const UsableAction = z.object({
  item: z.object({ id: ItemId, where: z.enum(["hand", "worn", "belt", "pack"]), container: ItemId.optional() }).optional(), // an item's action: which item, and where it is
  id: ActionId,
  name: z.string(),
  seconds: z.number(),
  range: z.number(), // squares (1: within reach)
  attack: z.string().nullable(),
  damage: z.string().nullable(),
  roll: z.enum(["normal", "advantage", "disadvantage"]),
  area: AreaSpec.optional(),
  statuses: ActionStatuses.optional(),
  self: z.boolean().optional(), // only on themselves: planned without a target
  targets: z.enum(["self", "others", "anyone"]).optional(),
  targeting: Targeting.optional(),
  description: z.string().optional(),
  damageType: z.string().optional(),
  kind: z.enum(["action", "bonus", "reaction", "free"]).optional(),
});
export type UsableAction = z.infer<typeof UsableAction>;

const Named = <T extends z.ZodType>(id: T) => z.object({ id, name: z.string() });
const Cell = z.object({ col: z.number(), row: z.number() });

/** A refit: what goes into a slot (and what comes out), the other hand emptied for a two-handed item, a plain Attack's reach. */
export const Refit = z.object({ slot: EquipSlot, item: Named(ItemId), from: Named(ItemId).nullable(), clears: EquipSlot.optional(), reach: z.number().optional() });
export type Refit = z.infer<typeof Refit>;
/** Putting something away: out of a slot or a pack, into a worn container (a belt: at hand from then on). */
export const Put = z.object({ item: Named(ItemId), slot: EquipSlot.optional(), from: Named(ItemId).optional(), into: Named(ItemId), belt: z.boolean() });
export type Put = z.infer<typeof Put>;
/** Dice a player threw with the plan, for a step (in the order the round rolls them). */
export const StepDice = z.object({ hit: z.array(z.number()).optional(), damage: z.array(z.number()).optional(), check: z.array(z.number()).optional() });
export type StepDice = z.infer<typeof StepDice>;

/** One step of a plan: a move (or a Dash), or an action with whatever it needs. */
export const PlanStep = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("move"), to: Cell, feet: z.number(), run: z.number().optional() /* a Dash, at this running speed (ft/s) */ }),
  z.object({
    kind: z.literal("action"),
    action: PlayerAction,
    target: Named(TokenId).optional(),
    use: UsableAction.optional(), // the action used (Aimed shot…)
    aim: Cell.optional(), // aimed at a spot (an area, or a shot at the ground)
    seconds: z.number().optional(), // Evade / Pursue for so long (none: the rest of the round)
    swap: Refit.optional(),
    put: Put.optional(),
    improv: z.object({ id: z.number().int().positive(), name: z.string(), seconds: z.number(), cost: z.enum(["action", "bonus", "free"]) }).optional(),
    dice: StepDice.optional(),
    picks: z.array(Named(TokenId)).optional(), // the targets chosen (several, or which of those in an area)
    door: Named(StructureId).extend({ open: z.boolean() }).optional(), // Interact with a door (open: how it was when planned)
    thing: Named(TriggerId).optional(), // Interact with a lever, a switch (a map trigger)
    hurried: z.boolean().optional(), // a Hide after slipping into a blind spot while seen
  }),
]);
export type PlanStep = z.infer<typeof PlanStep>;

/** A token's plan for this round: its steps, whether it's ready, and its dice (not rolled, rolling, rolled). */
export const RoundPlan = z.object({ campaignId: CampaignId, levelId: LevelId, tokenId: TokenId, steps: z.array(PlanStep), ready: z.boolean(), rolled: z.union([z.literal(0), z.literal(1), z.literal(2)]) });
export type RoundPlan = z.infer<typeof RoundPlan>;

/** An improvisation's template: a circle, a rectangle or a line, sized in feet. */
export const Template = z.discriminatedUnion("shape", [
  z.object({ shape: z.literal("circle"), ft: z.number() }),
  z.object({ shape: z.literal("rect"), ft: z.number(), ft2: z.number() }),
  z.object({ shape: z.literal("line"), ft: z.number() }),
]);
export type Template = z.infer<typeof Template>;

/** What a placed area does: a hazard's settings, lasting `minutes` (0: until removed), with catalogue effects to copy on. */
export const PlacedHazardSettings = Hazard.omit({ id: true, owner: true, place: true, ends: true, conditions: true }).partial().extend({ minutes: z.number(), effectIds: z.array(EffectId).optional() });
export type PlacedHazardSettings = z.infer<typeof PlacedHazardSettings>;

/** How an improvisation plays out: described, a script, map changes, an effect on someone, or a hazard placed. */
export const ImproviseOutcome = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("narrative"), text: z.string() }),
  z.object({ kind: z.literal("script"), script: z.string() }),
  z.object({ kind: z.literal("map"), outcomes: z.array(TriggerOutcome) }),
  z.object({ kind: z.literal("effect"), effect: EffectId, on: z.enum(["self", "target"]), target: TokenId.optional(), copy: Effect.optional() }),
  z.object({ kind: z.literal("area"), template: Template, settings: PlacedHazardSettings }),
]);
export type ImproviseOutcome = z.infer<typeof ImproviseOutcome>;

/** The roll an improvisation needs: a skill check, a save or a plain ability roll, against a DC. */
export const ImproviseRoll = z.union([z.object({ type: z.literal("check"), skill: z.string(), dc: z.number() }), z.object({ type: z.enum(["save", "ability"]), attribute: z.string(), dc: z.number() })]);
export type ImproviseRoll = z.infer<typeof ImproviseRoll>;

/** What the GM settled: its name on the plan, what it costs, the roll, what happens on success and on failure. */
export const Agreed = z.object({
  name: z.string(),
  cost: z.enum(["action", "bonus", "free"]),
  seconds: z.number(),
  roll: ImproviseRoll.nullable(),
  success: ImproviseOutcome,
  failure: ImproviseOutcome.optional(),
  go: z.boolean().optional(), // a template to place: the GM has gone ahead with where it was put
});
export type Agreed = z.infer<typeof Agreed>;

/** A player's own idea: asked, agreed by the GM, missed (the GM places where it lands), done or dropped. */
export const Improvisation = z.object({
  id: z.number().int().positive(),
  campaignId: CampaignId,
  levelId: LevelId,
  tokenId: TokenId,
  intent: z.string(),
  status: z.enum(["asked", "agreed", "missed", "done", "dropped"]),
  agreed: Agreed.optional(),
  rolled: z.object({ total: z.number(), natural: z.number() }).optional(),
  placed: z.object({ x: z.number(), y: z.number() }).optional(), // where its template was put
});
export type Improvisation = z.infer<typeof Improvisation>;
