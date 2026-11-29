import { z } from "zod";
import { CampaignId, StoryId, UserId, WorldId } from "./ids.ts";

/**
 * Who owns what (docs/domain-ownership.md): World → Campaign → Story → Discovery. One engine, many worlds, many
 * campaigns per world, many stories per campaign.
 */

/** A world: what's built for a setting (its catalogue, maps, media and scripts), the same for every campaign in it. */
export const World = z.object({
  id: WorldId,
  ownerId: UserId, // the GM who created it: only they author it (and see it as GM)
  name: z.string().min(1),
  description: z.string(),
});
export type World = z.infer<typeof World>;

/** A campaign: one group's play in a world (its characters, game time, sessions, map overlays and live play). */
export const Campaign = z.object({
  id: CampaignId,
  worldId: WorldId,
  ownerId: UserId, // the GM running it (its world's owner: GMs run campaigns only in their own worlds)
  name: z.string().min(1),
  description: z.string(),
  gameTime: z.number().nonnegative(), // game minutes since the campaign began
});
export type Campaign = z.infer<typeof Campaign>;

/** A story within a campaign: what its objectives and discoveries advance. */
export const Story = z.object({
  id: StoryId,
  campaignId: CampaignId,
  title: z.string().min(1),
  description: z.string(),
});
export type Story = z.infer<typeof Story>;

/** The owner of something either a world or a campaign can own (media: most is a world's, some a campaign's). */
export const Owner = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("world"), worldId: WorldId }),
  z.object({ kind: z.literal("campaign"), campaignId: CampaignId }),
]);
export type Owner = z.infer<typeof Owner>;
