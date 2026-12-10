import { notFound } from "next/navigation";
import { connection } from "next/server";
import CreatureForm from "@/app/(app)/_catalogue/bestiary/new/CreatureForm";
import { equippableItems } from "@/app/(app)/campaign/characters/formOptions";
import { campaignCharacter, templates } from "@/lib/db/campaignCharacters";
import { campaignScopeOf } from "@/lib/runScope";
import type { Where } from "@/lib/where";
import BasedOn from "../BasedOn";
import { submitCampaignCharacter } from "../actions";

/** One of the campaign's characters: its own values over the creature it's based on (which it may change). */
export default async function EditCampaignCharacter({ params }: { params: Promise<Where & { id: string }> }) {
  await connection();
  const p = await params, scope = campaignScopeOf(p);
  const c = campaignCharacter(scope, Number(p.id));
  if (!c) notFound();
  const { basedOn, basedOnName, ...sheet } = c;
  return (
    <CreatureForm
      items={equippableItems()}
      initial={sheet}
      action={submitCampaignCharacter.bind(null, scope, c.id)}
      title="Edit character"
      submitLabel="Save character"
      template={{ name: basedOnName, href: `/world/${scope.worldId}/campaign/${scope.campaignId}/bestiary/${basedOn}` }}
      extra={<BasedOn templates={templates(scope)} initial={basedOn} />}
    />
  );
}
