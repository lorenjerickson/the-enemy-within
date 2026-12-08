"use server";

import { requireGm } from "@/lib/auth";
import { revalidateWorld } from "@/lib/where";
import { checkRunScope } from "@/lib/runScope";
import type { RunScope } from "@tew/services/scope";
import { pinCampaign, pinRun, publishCampaign, publishWorld } from "@/lib/db/versions";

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

/** Publishes the campaign's own entries and maps as they are now as its next version (P5b-7c). */
export async function publishCampaignVersion(campaignId: number) {
  await requireGm();
  publishCampaign(Number(campaignId));
  revalidateWorld();
}

/** Plays the run from a published version of its campaign: all of it (P5b-7c; what the run's state keeps: P5b-8). */
export async function updateRunPin(bound: RunScope, version: number) {
  await requireGm();
  const scope = await checkRunScope(bound); // bound by its page; checked again (docs/work-areas.md, "Storage and scope rules")
  pinRun(scope.runId, Number(version));
  revalidateWorld();
}
