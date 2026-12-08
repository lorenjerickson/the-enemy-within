"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { CampaignScope } from "@tew/services/scope";
import { parseCreatureForm } from "@/lib/creatureForm";
import { saveCampaignCharacter } from "@/lib/db/campaignCharacters";
import { checkCampaignScope } from "@/lib/runScope";

/** Saves one of the campaign's characters (new when `id` is null), as an instance of the creature chosen as its base. */
export async function submitCampaignCharacter(bound: CampaignScope, id: number | null, formData: FormData) {
  const scope = await checkCampaignScope(bound);
  saveCampaignCharacter(scope, id, Number(formData.get("based_on")), await parseCreatureForm(formData));
  revalidatePath("/world/[world]/campaign/[campaign]", "layout");
  redirect(`/world/${scope.worldId}/campaign/${scope.campaignId}/characters`);
}
