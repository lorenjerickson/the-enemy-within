import { z } from "zod";
import { CampaignId, CharacterId, CreatureId, LevelId, LocationId, TokenId, UserId } from "./ids.ts";
import { Attribute, Boost, ModifierTarget, RollGrant, RollKind } from "./basics.ts";
import { Equipment } from "./catalog.ts";
import { Condition } from "./effects.ts";

/**
 * Tokens: who's on a map. A creature the GM places while building the world is a world token, and each campaign keeps
 * where it is now and how it's doing (an overlay); a character's token is the campaign's own. And what play puts on
 * tokens as it goes (statuses, hiding, standing orders, walks): live play, event-sourced from Phase 4.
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

/** Health on a token: now, the most, and temporary health (lost first). */
export const Health = z.object({ current: z.number(), max: z.number(), temp: z.number() });
export type Health = z.infer<typeof Health>;

/** A creature placed in the world: where it starts and whose side it's on. */
export const Token = z.object({ id: TokenId, creatureId: CreatureId, start: MapPosition, allegiance: Allegiance.nullable() /* null: by kind */ });
export type Token = z.infer<typeof Token>;

/** Where a world token is in one campaign, and how it's doing. */
export const TokenState = z.object({
  campaignId: CampaignId,
  tokenId: TokenId,
  position: MapPosition, // where it is now (it may have left the level it started on)
  health: Health.nullable(), // null: not rolled yet (rolled from the creature's formula the first time it's needed)
  moved: z.number(), // feet moved this round
  equipment: Equipment.nullable(), // null: the creature's own
  allegiance: Allegiance.nullable(),
  target: TokenId.nullable(), // who it has selected
});
export type TokenState = z.infer<typeof TokenState>;

/** A character's token: the campaign's own (its health is the character's). */
export const CharacterToken = z.object({
  id: TokenId,
  campaignId: CampaignId,
  characterId: CharacterId,
  position: MapPosition,
  moved: z.number(),
  allegiance: Allegiance.nullable(),
  target: TokenId.nullable(),
});
export type CharacterToken = z.infer<typeof CharacterToken>;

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
  conditions: z.array(Condition).optional(), // effects it puts on them (these run on by rounds, apart from the status)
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
