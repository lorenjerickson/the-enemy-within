"use server";

import { requireGm } from "@/lib/auth";
import { revalidateWorld } from "@/lib/where";
import { pinCampaign, publishWorld } from "@/lib/db/versions";

/** Publishes the world as it is now as its next version (P5b-7a; docs/work-areas.md, "Versions and pins"). */
export async function publishWorldVersion(worldId: number) {
  await requireGm();
  publishWorld(Number(worldId));
  revalidateWorld();
}

/** Builds the campaign on a published version of its world: all of it (P5b-7a). */
export async function updateCampaignPin(campaignId: number, version: number) {
  await requireGm();
  pinCampaign(Number(campaignId), Number(version));
  revalidateWorld();
}
