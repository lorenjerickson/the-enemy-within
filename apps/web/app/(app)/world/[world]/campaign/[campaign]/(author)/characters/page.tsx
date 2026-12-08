import Link from "next/link";
import { connection } from "next/server";
import FilterableList from "@/app/(app)/FilterableList";
import { campaignCharacters } from "@/lib/db/campaignCharacters";
import { campaignScopeOf } from "@/lib/runScope";
import type { Where } from "@/lib/where";

/** The campaign's own characters (P5b-7d-2b-3): the GM's named characters, as every run starts them. */
export default async function CampaignCharacters({ params }: { params: Promise<Where> }) {
  await connection();
  const scope = campaignScopeOf(await params);
  const base = `/world/${scope.worldId}/campaign/${scope.campaignId}/characters`;
  return (
    <section className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Characters</h2>
        <Link href={`${base}/new`} className="btn btn-primary btn-sm">Add character</Link>
      </div>
      <p className="text-sm opacity-80">The campaign&apos;s own characters. Each run gets them as they are in the version it plays; what happens to them in a run stays in that run.</p>
      <FilterableList empty="No characters yet." entries={campaignCharacters(scope).map((c) => ({ id: c.id, href: `${base}/${c.id}`, name: c.name, description: c.description, image: c.image, type: c.type, note: `based on ${c.basedOnName}` }))} />
    </section>
  );
}
