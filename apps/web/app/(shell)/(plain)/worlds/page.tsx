import Link from "next/link";
import { ListRow, PageHeader } from "@wanderlust/ui";
import { api, must } from "../../../../lib/api";

/** The Worlds destination (U2): the GM's worlds, each opening at its Items. */
export default async function Worlds() {
  const me = await must(await (await api()).me());
  return (
    <div className="mx-auto flex max-w-[56rem] flex-col gap-5 px-4 pt-5 pb-6 md:px-7">
      <PageHeader title="Worlds" description="The worlds you build. Start a new one from Home." />
      <div className="border-t border-line-subtle">
        {me.worlds.length === 0 && <p className="text-body text-fg-muted">No worlds yet.</p>}
        {me.worlds.map((w) => <ListRow key={w.id} link={Link} href={`/worlds/${w.id}/items`} glyph="globe" title={w.name} />)}
      </div>
    </div>
  );
}
