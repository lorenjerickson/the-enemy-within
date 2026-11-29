import { z } from "zod";
import { CampaignId, CharacterId, EffectId, HazardId, LevelId, SessionId, StructureId, TokenId, UserId } from "./ids.ts";
import { RollMode } from "./basics.ts";

/**
 * Game nights and rolls. A game session belongs to a campaign: its log, who's in it and who's present. A roll request
 * asks a player to roll for something (players always roll their own saves and checks: Loren); the round in progress is
 * an encounter. Live play, event-sourced from Phase 4.
 */

/** A game night: in its lobby until the GM begins it; running until it ends. */
export const GameSession = z.object({
  id: SessionId,
  campaignId: CampaignId,
  number: z.number().int().positive(), // 1 for the first
  startedAt: z.string(), // when it was opened (ISO date-time)
  gameTime: z.number(), // game minutes as it started
  beganAt: z.string().nullable(), // null: still in its lobby
  endedAt: z.string().nullable(), // null: still running
  startState: z.string().nullable(), // what things were like as it started (for its summary)
  summary: z.string().nullable(), // written from what changed, as it ends
});
export type GameSession = z.infer<typeof GameSession>;
/** A line in a session's log. */
export const SessionEvent = z.object({ sessionId: SessionId, gameTime: z.number(), text: z.string() });
export type SessionEvent = z.infer<typeof SessionEvent>;
/** Someone's part in a session: its GM, or a player the GM removed. */
export const SessionMember = z.object({ sessionId: SessionId, userId: UserId, status: z.enum(["gm", "removed"]) });
export type SessionMember = z.infer<typeof SessionMember>;
/** A player present in a session (checking in every few seconds). */
export const Presence = z.object({ sessionId: SessionId, userId: UserId, lastSeen: z.number() /* ms */ });
export type Presence = z.infer<typeof Presence>;

/** One part of a roll: its dice or number, and where it comes from ("d20", "Agility +2"). */
export const RollPart = z.object({ formula: z.string(), source: z.string() });
export type RollPart = z.infer<typeof RollPart>;
/** A roll to make: what it's for, its parts, advantage or disadvantage, and what happens to the d20. */
export const RollSpec = z.object({
  label: z.string(),
  parts: z.array(RollPart),
  mode: RollMode,
  reroll: z.number().optional(), // a d20 at or below this is rerolled once (the new one kept)
  min: z.number().optional(), // a d20 below this counts as this
});
export type RollSpec = z.infer<typeof RollSpec>;
/** A rolled part: the dice that came up (the kept d20 first) and its value. */
export const RolledPart = RollPart.extend({ dice: z.array(z.number()), dropped: z.number().optional(), value: z.number(), note: z.string().optional() });
export type RolledPart = z.infer<typeof RolledPart>;
export const RollResult = z.object({ total: z.number(), parts: z.array(RolledPart), outcome: z.string(), success: z.boolean() });
export type RollResult = z.infer<typeof RollResult>;

/** What a roll is for (it settles when the player rolls). */
export const RollPurpose = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("pickLock"), doorId: StructureId, dc: z.number() }),
  z.object({ kind: z.literal("search"), dc: z.number(), at: z.object({ col: z.number(), row: z.number() }).optional() }), // at: where they searched from
  z.object({ kind: z.literal("initiative"), levelId: LevelId, tokenId: TokenId }),
  z.object({ kind: z.literal("hide"), levelId: LevelId, tokenId: TokenId, inRound: z.boolean().optional() }),
  z.object({ kind: z.literal("rolloff"), levelId: LevelId, tokenId: TokenId }), // for a contested spot
  z.object({ kind: z.literal("conditionSave"), levelId: LevelId, tokenId: TokenId, key: z.string() }), // against an effect landing mid-round
  z.object({ kind: z.literal("improvise"), id: z.number().int().positive() }),
  z.object({ kind: z.literal("areaSave"), levelId: LevelId, areaId: HazardId, tokenId: TokenId, leaving: z.boolean().optional(), staying: z.boolean().optional() }), // out of a round: a hazard they walked into, stayed in or left
  z.object({ kind: z.literal("landSave"), levelId: LevelId, tokenId: TokenId, source: z.string(), effects: z.array(EffectId) }), // out of a round: effects landing from an item or improvisation
  z.object({ kind: z.literal("hazardSave"), levelId: LevelId, hazardId: HazardId, tokenId: TokenId }), // out of a round: a dormant hazard activated on them
]);
export type RollPurpose = z.infer<typeof RollPurpose>;

/** A roll a player is asked to make, for one of their characters; queued (the first asked first). */
export const RollRequest = z.object({ id: z.number().int().positive(), playerId: UserId, characterId: CharacterId, spec: RollSpec, purpose: RollPurpose, result: RollResult.nullable() });
export type RollRequest = z.infer<typeof RollRequest>;

/** The round in progress on a level: the turn order (by initiative), the round, and who still has to roll initiative. */
export const Encounter = z.object({
  campaignId: CampaignId,
  levelId: LevelId,
  round: z.number().int().positive(),
  turn: z.number().int().nonnegative(),
  order: z.array(z.object({ tokenId: TokenId, initiative: z.number() })),
  waiting: z.array(TokenId),
});
export type Encounter = z.infer<typeof Encounter>;
