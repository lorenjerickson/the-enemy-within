import Link from "next/link";
import { api, must } from "../../../../../../lib/api";
import { ActionForm } from "../../../../../../components/ActionForm";
import { newCampaign } from "../../../../../drafts-actions";
import { UpdatePanel } from "../../../../../../components/F1Controls";
import { Button, Card, CardGrid, Chip, EmptyState, Icon, Input, LibraryToolbar } from "@wanderlust/ui";

/**
 * A world's campaigns as cards (Loren, 2026-12-11; U3, Q5): the name, the version it plays, and Update. The image is a crop of the level where play begins, else
 * the top-level location, else a solid background; maps arrive with F4, so for now it's always the background.
 */
export default async function Campaigns({ params }: { params: Promise<{ w: string }> }) {
  const { w } = await params;
  const campaigns = await must(await (await api()).world(w).campaigns());
  const create = (
    <ActionForm action={newCampaign.bind(null, w)} className="flex items-center gap-2 [&_fieldset]:m-0 [&_fieldset]:flex [&_fieldset]:gap-2 [&_fieldset]:border-0 [&_fieldset]:p-0">
      <Input name="name" placeholder="Campaign name" aria-label="Campaign name" required maxLength={120} className="w-56" />
      <Button kind="primary" type="submit" icon="plus">New campaign</Button>
    </ActionForm>
  );
  return (
    <section className="flex flex-col gap-4">
      <LibraryToolbar>{create}</LibraryToolbar>
      {campaigns.length === 0 ? (
        <EmptyState title="No campaigns yet" glyph="book">A campaign plays this world with a party: its own characters, discoveries and runs. Name one above to begin.</EmptyState>
      ) : (
        <CardGrid label="Campaigns">
          {campaigns.map((c) => (
            <Card
              key={c.id}
              link={Link}
              href={`/worlds/${w}/campaigns/${c.id}/items`}
              placeholder={<Icon name="book" className="size-8" />}
              title={c.name}
              description={c.pinnedVersion ? `Plays version ${c.pinnedVersion} of this world.` : "Not pinned to a version yet."}
              chips={c.latestVersion && c.pinnedVersion !== c.latestVersion ? <Chip tone="amber">Version {c.latestVersion} available</Chip> : undefined}
              actions={<UpdatePanel level={{ worldId: w, campaignId: c.id }} pinned={c.pinnedVersion} latest={c.latestVersion} />}
            />
          ))}
        </CardGrid>
      )}
    </section>
  );
}
