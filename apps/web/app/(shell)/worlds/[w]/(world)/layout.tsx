import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "@wanderlust/ui";
import { api } from "../../../../../lib/api";
import { areaOf, place } from "../../../../../lib/scope";
import { worldNav } from "../../../../../lib/nav";
import { isEffects } from "../../../../../lib/effects";
import { shown } from "../../../../../lib/held";
import { locationsOf } from "../../../../../lib/locations";
import { worldThings } from "../../../../../lib/things";
import { RenameButton } from "../../../../../components/F1Controls";
import { AreaBody, AreaHeader, AreaNav } from "../../../../../components/Shell";

/** A world's own pages (U2): its navigation, and a header with Rename and Versions. */
export default async function WorldArea({ children, params }: { children: ReactNode; params: Promise<{ w: string }> }) {
  const { w } = await params, p = await place(w), world = (await api()).world(w);
  const [counts, { lists, own, all }] = await Promise.all([world.counts(), worldThings(p.scope)]), holds = shown(lists), places = locationsOf(all, own), items = worldNav(w, holds, !!places.root);
  // A level's map has the whole view.
  const flush = [`/worlds/${w}/things/*/map`];
  // The effects' designer has all of it beside the navigation.
  // A location's page says where it is, and what it is, itself.
  const designing = holds.filter(isEffects).flatMap((l) => [`/worlds/${w}/holds/${l.key}`, `/worlds/${w}/holds/${l.key}/*`]);
  const headed = [...flush, ...designing, `/worlds/${w}/locations`, `/worlds/${w}/locations/*`];
  return (
    <AreaBody flushOn={[...flush, ...designing]} nav={<AreaNav label="World" {...areaOf(p)} items={items} hideOn={flush} counts={{ locations: places.every.length, ...(counts.ok ? { media: counts.value.media ?? 0, campaigns: counts.value.campaigns ?? 0 } : {}), ...Object.fromEntries(holds.map((l) => [`holds-${l.key}`, l.things.length])) }} />}>
      <AreaHeader
        crumbs={p.worldName}
        items={items}
        fallback={p.worldName}
        hideOn={headed}
        actions={<><RenameButton level={{ worldId: w }} name={p.worldName} /><Link href={`/worlds/${w}/versions`} className={buttonClasses("ghost")}>Versions</Link></>}
      />
      {children}
    </AreaBody>
  );
}
