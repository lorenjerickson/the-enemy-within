import { z } from "zod";
import { CampaignId, CharacterId, DiscoveryId, ItemId, LevelId, LocationId, ObjectiveId, StoryId } from "./ids.ts";

/**
 * A campaign's stories (World → Campaign → Story → Discovery): what the party can learn (discoveries) and what it's
 * asked to do (objectives), the party's journals, and the story's own state: ON triggers scripts leave waiting, game
 * vars, timers. Game time is the campaign's (Campaign.gameTime).
 */

/** The GM knows whether a discovery is a truth, a rumour or a belief; the party never does. */
export const DiscoveryKind = z.enum(["truth", "rumor", "belief"]);
export type DiscoveryKind = z.infer<typeof DiscoveryKind>;

/** Where a discovery is found: at a location, from a character, on an item. */
export const FoundWith = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("location"), id: LocationId }),
  z.object({ kind: z.literal("character"), id: CharacterId }),
  z.object({ kind: z.literal("item"), id: ItemId }),
]);
export type FoundWith = z.infer<typeof FoundWith>;

export const Discovery = z.object({
  id: DiscoveryId,
  storyId: StoryId,
  title: z.string(),
  text: z.string(),
  kind: DiscoveryKind,
  foundWith: FoundWith.nullable(),
  objectiveId: ObjectiveId.nullable(), // the objective it advances
  found: z.boolean(),
  reveal: z.string(), // how it's found
  revealSkill: z.string().nullable(), // a skill check to find it…
  revealDc: z.number().nullable(), // …and its difficulty
  onFound: z.string(), // a game script run when the party finds it
});
export type Discovery = z.infer<typeof Discovery>;

/** How two discoveries relate. */
export const DiscoveryLink = z.object({ from: DiscoveryId, to: DiscoveryId, relation: z.enum(["contradicts", "reinforces"]) });
export type DiscoveryLink = z.infer<typeof DiscoveryLink>;

export const ObjectiveStatus = z.enum(["open", "succeeded", "failed"]);
export type ObjectiveStatus = z.infer<typeof ObjectiveStatus>;

export const Objective = z.object({
  id: ObjectiveId,
  storyId: StoryId,
  characterIds: z.array(CharacterId), // whom it's for (none: the whole party)
  title: z.string(),
  description: z.string(),
  success: z.string(), // what counts as success…
  successWithinDays: z.number().nullable(), // …and in how many days
  successCheck: z.string(), // a game script that says when it has succeeded
  failure: z.string(),
  failureCheck: z.string(),
  reward: z.string(),
  rewardDiscoveryId: DiscoveryId.nullable(),
  rewardScript: z.string(),
  penalty: z.string(),
  penaltyAfterDays: z.number().nullable(),
  penaltyScript: z.string(),
  status: ObjectiveStatus,
  revealed: z.boolean(), // the party knows about it
  detailsRevealed: z.boolean(),
});
export type Objective = z.infer<typeof Objective>;

/** An entry in a character's journal: a discovery or objective of a story, with the player's own notes. */
export const JournalEntry = z.object({
  id: z.number().int().positive(),
  campaignId: CampaignId,
  characterId: CharacterId,
  discoveryId: DiscoveryId.nullable(),
  objectiveId: ObjectiveId.nullable(),
  title: z.string(),
  text: z.string(),
  notes: z.string(),
  created: z.number(), // game time
});
export type JournalEntry = z.infer<typeof JournalEntry>;

/** A value a script keeps (game.vars, or watched by an ON trigger). */
export const VarValue = z.union([z.number(), z.string(), z.boolean(), z.null()]);
export type VarValue = z.infer<typeof VarValue>;
export const GameVars = z.object({ campaignId: CampaignId, vars: z.record(z.string(), VarValue) });
export type GameVars = z.infer<typeof GameVars>;

/** An ON trigger a script left waiting: it goes off as its condition becomes true. */
export const ScriptTrigger = z.object({
  id: z.number().int().positive(),
  campaignId: CampaignId,
  prelude: z.array(z.string()), // WITH lines naming what it refers to
  condition: z.string(),
  action: z.string(),
  watches: z.record(z.string(), VarValue), // watched WITH names and their values at the last check
  levelId: LevelId.nullable(), // the map level it was made on (game.locations.current)
  created: z.number(), // game time
  heldAtLastCheck: z.boolean(), // it goes off as this turns true
  fired: z.number().nullable(), // game time it last went off
  error: z.string().nullable(),
});
export type ScriptTrigger = z.infer<typeof ScriptTrigger>;

/** A timer a script started (game.calendar.timers). */
export const Timer = z.object({ campaignId: CampaignId, name: z.string(), started: z.number() /* game minutes */, duration: z.number().nullable() /* minutes until it expires; null: never */ });
export type Timer = z.infer<typeof Timer>;
