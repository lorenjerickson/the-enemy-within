import { z } from "zod";
import { CampaignId, CharacterId, PlacedCreatureId, CreatureId, LevelId, LocationId, TokenId, UserId } from "./ids.ts";
import { Attribute, Boost, ModifierTarget, RollGrant, RollKind } from "./basics.ts";
import { Equipment } from "./catalog.ts";
import { Effect } from "./effects.ts";

/**
 * Placed creatures, tokens and what play puts on them (docs/domain-language.md). A placed creature is one the GM puts in
 * the world from the bestiary (on screen simply a creature); a token is an individual's (a character's or a creature's) single placement in a campaign; statuses,
 * hiding, standing orders and walks are live play (event-sourced from Phase 4).
 */

/** A position on a map, in grid units (a token's corner is its col, row; its centre is col + 0.5, row + 0.5). */
export const Point = z.object({ x: z.number(), y: z.number() });
export type Point = z.infer<typeof Point>;

/**
 * Where a token is: the location, the level within it, and the cell on that level (col, row; its centre is col + 0.5,
 * row + 0.5). One value, moved as one: crossing a level link changes the level (and maybe the location) and the cell
 * together. The level must be one of the location's (checked where levels are known: the map's repository).
 */
export const MapPosition = z.object({ locationId: LocationId, levelId: LevelId, col: z.number(), row: z.number() });
export type MapPosition = z.infer<typeof MapPosition>;

/** Whose side a token is on. */
export const Allegiance = z.enum(["party", "hostile", "neutral"]);
export type Allegiance = z.infer<typeof Allegiance>;

/** Health now, its maximum (rolled once from a health formula), and temporary health (lost first): the words scripts use. */
export const Health = z.object({ current: z.number(), maximum: z.number(), temporary: z.number() });
export type Health = z.infer<typeof Health>;

/** An individual: a character or a creature. Each has exactly one token. */
export const Individual = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("character"), id: CharacterId }),
  z.object({ kind: z.literal("creature"), id: PlacedCreatureId }),
]);
export type Individual = z.infer<typeof Individual>;

/**
 * A placed creature: one the GM puts in the world from the bestiary (the rat in the cellar) while building it: where it
 * starts, whose side it's on. Its state in each campaign is a PlacedCreatureState.
 */
export const PlacedCreature = z.object({ id: PlacedCreatureId, creatureId: CreatureId, start: MapPosition, allegiance: Allegiance.nullable() /* null: by its creature */ });
export type PlacedCreature = z.infer<typeof PlacedCreature>;

/** How a placed creature is doing in one campaign. */
export const PlacedCreatureState = z.object({
  campaignId: CampaignId,
  placedCreatureId: PlacedCreatureId,
  health: Health.nullable(), // null: not rolled yet (from its creature's formula the first time it's needed)
  equipment: Equipment.nullable(), // null: its creature's
  allegiance: Allegiance.nullable(),
});
export type PlacedCreatureState = z.infer<typeof PlacedCreatureState>;

/**
 * A token: an individual's single placement in a campaign's world: where it is (and, from its individual, how it's
 * drawn). No rules, no capabilities: that's the actor's (worked out by the engine, never stored). One per individual per
 * campaign.
 */
export const Token = z.object({ id: TokenId, campaignId: CampaignId, individual: Individual, position: MapPosition });
export type Token = z.infer<typeof Token>;

/** A token in the round being played: feet moved so far, who it has selected. Live play. */
export const TokenInPlay = z.object({ tokenId: TokenId, moved: z.number(), target: TokenId.nullable() });
export type TokenInPlay = z.infer<typeof TokenInPlay>;

/** What happens to the dice: reroll at or below, a minimum, a wider critical range, no criticals against them. */
export const RollTweak = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("reroll"), roll: RollKind, at: z.number() }),
  z.object({ kind: z.literal("minroll"), roll: RollKind, min: z.number() }),
  z.object({ kind: z.literal("crit"), range: z.number() }),
  z.object({ kind: z.literal("nocrit") }),
]);
export type RollTweak = z.infer<typeof RollTweak>;

/** What an action (or gear, a profession) leaves on someone for a while: boosts, roll grants, settings, caps, dice tweaks, effects. */
export const Status = z.object({
  source: z.string(), // the action's name
  boosts: z.array(Boost),
  grants: z.array(RollGrant),
  effects: z.array(Effect).optional(), // effects it puts on them (these run on by rounds, apart from the status)
  sets: z.array(z.object({ target: ModifierTarget, value: z.number(), plus: Attribute.optional(), unit: z.string().optional() })).optional(), // becomes at least
  factors: z.array(z.object({ target: ModifierTarget, factor: z.number() })).optional(), // multiplied
  caps: z.array(z.object({ target: ModifierTarget, value: z.number(), unit: z.string().optional() })).optional(), // at most
  tweaks: z.array(RollTweak).optional(),
});
export type Status = z.infer<typeof Status>;

/** Live play on tokens. */
export const TokenStatus = z.object({ tokenId: TokenId, ends: z.number() /* game minutes */, status: Status });
export type TokenStatus = z.infer<typeof TokenStatus>;
/** Hidden (Hide), with the Stealth total a Search has to beat. */
export const Hidden = z.object({ tokenId: TokenId, stealth: z.number() });
export type Hidden = z.infer<typeof Hidden>;
/** Out of a round: following, pursuing or evading another token whenever it moves. */
export const StandingOrder = z.object({ tokenId: TokenId, targetId: TokenId, mode: z.enum(["follow", "pursue", "evade"]) });
export type StandingOrder = z.infer<typeof StandingOrder>;
/** A walk out of a round, for every browser to animate: the route, how fast, when each point was reached. */
export const Walk = z.object({ tokenId: TokenId, levelId: LevelId, route: z.array(Point), by: UserId.nullable(), at: z.number() /* ms */, fps: z.number(), times: z.array(z.number()).nullable() }); // within one level
export type Walk = z.infer<typeof Walk>;
