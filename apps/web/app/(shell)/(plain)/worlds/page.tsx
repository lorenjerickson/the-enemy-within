import Link from "next/link";
import { Card, CardGrid, Chip, EmptyState, PageHeader, buttonClasses } from "@wanderlust/ui";
import { api, must } from "../../../../lib/api";

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The Worlds destination (U3; Figma Worlds · Collection): the GM's worlds as cards, by name, the last opened marked; Create world. */
export default async function Worlds() {
  const { worlds } = await must(await (await api()).dashboard());
  const create = <Link href="/worlds/new" className={buttonClasses("primary")}>Create world</Link>;
  return (
    <div className="flex flex-col gap-5 px-4 pt-5 pb-6 md:px-7">
      <PageHeader title="Worlds" description={plural(worlds.length, "world")} actions={create} />
      {worlds.length === 0 ? (
        <EmptyState title="No worlds yet" glyph="globe">A world holds the places, creatures, items and rules your campaigns are played in. Create one to begin.</EmptyState>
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
