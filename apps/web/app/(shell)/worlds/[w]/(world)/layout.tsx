import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "@wanderlust/ui";
import { api, must } from "../../../../../lib/api";
import { place } from "../../../../../lib/scope";
import { worldNav } from "../../../../../lib/nav";
import { RenameButton } from "../../../../../components/F1Controls";
import { AreaBody, AreaHeader, AreaNav, NotOn } from "../../../../../components/Shell";
import { Guide } from "../../../../../components/Guide";
import { BUILD_A_WORLD_TITLE, missingWords, worldPart, worldSteps } from "../../../../../lib/guide";

/** A world's own pages (U2): its navigation in U0's order, and a header with Rename and Versions; W1: the guide on the right. */
export default async function WorldArea({ children, params }: { children: ReactNode; params: Promise<{ w: string }> }) {
  const { w } = await params;
  const p = await place(w);
  const world = (await api()).world(w);
  const [counts, home, holds] = await Promise.all([world.counts(), world.home(), p.ownSystem ? world.holds.lists().then(must) : []]);
  const items = worldNav(w, p.ownSystem, holds);
  // W1: the guide "Build a world", from what the world holds; Continue goes to the first missing thing.
  // W1–W2: the spine's views, laid out as Figma's frames: without the world's navigation and header; Location's
  // map edge to edge.
  const spine = [`/worlds/${w}`, `/worlds/${w}/maps/new`];
  const flush = [`/worlds/${w}/maps/*`, `/worlds/${w}/maps/levels/*/scale`, `/worlds/${w}/maps/levels/*/edit`, `/worlds/${w}/things/*/map`];
  const next = home.ok && home.value.missing[0] ? missingWords(home.value.missing[0], w, home.value.unmapped, home.value.unlit) : null;
  return (
    <>
    <AreaBody spineOn={spine} flushOn={flush} nav={<AreaNav label="World" title={p.worldName} subtitle="World" back={{ label: "All worlds", href: "/worlds" }} items={items} hideOn={[...spine, ...flush]} counts={{ ...(counts.ok ? counts.value : {}), ...Object.fromEntries(holds.map((l) => [`holds-${l.key}`, l.things.length])) }} />}>
      <AreaHeader
        crumbs={p.worldName}
        items={items}
        fallback={p.worldName}
        hideOn={[...spine, ...flush]}
        actions={<><RenameButton level={{ worldId: w }} name={p.worldName} /><Link href={`/worlds/${w}/versions`} className={buttonClasses("ghost")}>Versions</Link></>}
      />
      {children}
    </AreaBody>
    {home.ok && (
      <NotOn paths={[`/worlds/${w}/things/*/map`]}><Guide title={BUILD_A_WORLD_TITLE} part={worldPart} steps={worldSteps(home.value.facts)}
        action={next ? <Link href={next.href} className={buttonClasses("primary")}>Continue</Link> : undefined} /></NotOn>
    )}
    </>
  );
}
