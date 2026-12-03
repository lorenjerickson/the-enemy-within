import { z } from "zod";
import { CampaignId, CharacterId, CreatureId, RankId, UserId, WorldId } from "./ids.ts";
import { Health } from "./tokens.ts";
import { Attributes, Movement } from "./basics.ts";
import { CreatureType, Equipment } from "./catalog.ts";

/**
 * Characters (docs/domain-language.md): a person in the story, owned by a player and belonging to one world, carried
 * from campaign to campaign: everything about them is theirs (an emptied quiver stays empty). One campaign at a time;
 * between campaigns they're in the Tavern.
 */
export const Character = z.object({
  id: CharacterId,
  playerId: UserId.nullable(), // null: the GM's own
  worldId: WorldId,
  startedFrom: CreatureId.nullable(), // the creature it was made from, if any
  name: z.string(),
  description: z.string(),
  image: z.string().nullable(), // portrait
  tokenOverhead: z.string().nullable(), // token art from above
  tokenSide: z.string().nullable(), // token art side-on
  height: z.number(), // metres
  type: CreatureType,
  attributes: Attributes,
  equipment: Equipment,
  health: z.string(), // dice rolled for its maximum health
  movement: Movement,
  rankId: RankId.nullable(), // their rank in a profession (it holds every rank before it too)
  tags: z.array(z.string()), // words scripts put on them (tags.add('strong'))
  currentHealth: Health.nullable(), // null until first rolled from `health`
});
export type Character = z.infer<typeof Character>;

/**
 * A character taking part in a campaign: while it's set, they're in that campaign; ended, they're back in the Tavern.
 * Invariants (kept by the repository, and unique indexes in the database): a character is in one campaign at a time; a
 * player has one character per campaign; the campaign is in the character's world.
 */
export const CampaignMembership = z.object({ campaignId: CampaignId, characterId: CharacterId, joined: z.number() /* game minutes */, left: z.number().nullable() });
export type CampaignMembership = z.infer<typeof CampaignMembership>;
