import { connection } from "next/server";
import CreatureForm from "@/app/(app)/_catalogue/bestiary/new/CreatureForm";
import { equippableItems } from "@/app/(app)/campaign/characters/formOptions";
import { templates } from "@/lib/db/campaignCharacters";
import { campaignScopeOf } from "@/lib/runScope";
import type { Where } from "@/lib/where";
import BasedOn from "../BasedOn";
import { submitCampaignCharacter } from "../actions";

/** A new character of the campaign's: first what it's based on, then the sheet, starting from that creature's. */
export default async function NewCampaignCharacter({ params, searchParams }: { params: Promise<Where>; searchParams: Promise<{ from?: string }> }) {
  await connection();
  const scope = campaignScopeOf(await params);
  const all = templates(scope), asked = Number((await searchParams).from);
  const from = all.find((t) => t.id === asked) ?? all.find((t) => t.name.trim().toLowerCase() === "human") ?? all[0];
  if (!from) return <p className="opacity-70">Add a creature to the bestiary first: a character is based on one.</p>;
  const { id: _id, ...data } = from;
  const href = `/world/${scope.worldId}/campaign/${scope.campaignId}`;
  return (
    <div className="space-y-4">
      <form className="flex items-end gap-2">
        <BasedOn templates={all} initial={from.id} name="from" />
        <button className="btn btn-sm">Choose</button>
      </form>
      <CreatureForm
        key={from.id}
        items={equippableItems()}
        initial={{ ...data, name: "", description: "" }}
        action={submitCampaignCharacter.bind(null, scope, null)}
        title="New character"
        submitLabel="Save character"
        template={{ name: from.name, href: `${href}/bestiary/${from.id}` }}
        extra={<input type="hidden" name="based_on" value={from.id} />}
      />
    </div>
  );
}
