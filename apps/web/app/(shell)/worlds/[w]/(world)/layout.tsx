import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "@wanderlust/ui";
import { api, must } from "../../../../../lib/api";
import { place } from "../../../../../lib/scope";
import { worldNav } from "../../../../../lib/nav";
import { shown } from "../../../../../lib/held";
import { RenameButton } from "../../../../../components/F1Controls";
import { AreaBody, AreaHeader, AreaNav } from "../../../../../components/Shell";

/** A world's own pages (U2): its navigation, and a header with Rename and Versions. */
export default async function WorldArea({ children, params }: { children: ReactNode; params: Promise<{ w: string }> }) {
  const { w } = await params, p = await place(w), world = (await api()).world(w);
  const [counts, lists] = await Promise.all([world.counts(), world.holds.lists().then(must)]), holds = shown(lists), items = worldNav(w, holds);
  // A level's map has the whole view.
  const flush = [`/worlds/${w}/things/*/map`];
  return (
    <AreaBody flushOn={flush} nav={<AreaNav label="World" title={p.worldName} subtitle="World" back={{ label: "All worlds", href: "/worlds" }} items={items} hideOn={flush} counts={{ ...(counts.ok ? { media: counts.value.media ?? 0, campaigns: counts.value.campaigns ?? 0 } : {}), ...Object.fromEntries(holds.map((l) => [`holds-${l.key}`, l.things.length])) }} />}>
      <AreaHeader
        crumbs={p.worldName}
        items={items}
        fallback={p.worldName}
        hideOn={flush}
        actions={<><RenameButton level={{ worldId: w }} name={p.worldName} /><Link href={`/worlds/${w}/versions`} className={buttonClasses("ghost")}>Versions</Link></>}
      />
      {children}
    </AreaBody>
  );
}
