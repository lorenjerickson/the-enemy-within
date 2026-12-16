import Link from "next/link";
import { Button, Card, CardGrid, Chip, EmptyState, Input, PageHeader } from "@wanderlust/ui";
import { api, must } from "../../../../lib/api";
import { createWorld } from "../../../actions";
import { ActionForm } from "../../../../components/ActionForm";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The Worlds destination (U3; Figma Worlds · Collection): the GM's worlds as cards, the last opened first; Create world. */
export default async function Worlds() {
  const { worlds } = await must(await (await api()).dashboard());
  const create = (
    <ActionForm action={createWorld} className="flex items-center gap-2 [&_fieldset]:m-0 [&_fieldset]:flex [&_fieldset]:gap-2 [&_fieldset]:border-0 [&_fieldset]:p-0">
      <Input name="name" placeholder="World name" aria-label="World name" required maxLength={120} className="w-56" />
      <Button kind="primary" type="submit" icon="plus">Create world</Button>
    </ActionForm>
  );
  return (
    <div className="flex flex-col gap-5 px-4 pt-5 pb-6 md:px-7">
      <PageHeader title="Worlds" description={plural(worlds.length, "world")} actions={create} />
      {worlds.length === 0 ? (
        <EmptyState title="No worlds yet" glyph="globe">A world holds the places, creatures, items and rules your campaigns are played in. Name one above to begin.</EmptyState>
      ) : (
        <CardGrid label="Worlds">
          {worlds.map((w) => (
            <Card
              key={w.id}
              link={Link}
              href={`/worlds/${w.id}`}
              title={w.name}
              glyph="globe"
              description={w.campaigns.length ? `${plural(w.campaigns.length, "campaign")}: ${w.campaigns.map((c) => c.name).join(", ")}` : "No campaigns yet"}
              chips={w.lastOpened ? <Chip tone="teal">Last opened</Chip> : undefined}
            />
          ))}
        </CardGrid>
      )}
    </div>
  );
}
