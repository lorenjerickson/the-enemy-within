import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "@wanderlust/ui";
import { worldThings } from "../../../../../../../lib/things";
import { isEffects } from "../../../../../../../lib/effects";
import { shown } from "../../../../../../../lib/held";
import { locationsOf } from "../../../../../../../lib/locations";
import { areaOf, place } from "../../../../../../../lib/scope";
import { campaignNav } from "../../../../../../../lib/nav";
import { RenameButton } from "../../../../../../../components/F1Controls";
import { AreaBody, AreaHeader, AreaNav } from "../../../../../../../components/Shell";

/** A campaign's own pages (U2, Q6): inside its world, with a back link to the world's campaigns. */
export default async function CampaignArea({ children, params }: { children: ReactNode; params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  const p = await place(w, c);
  const { lists, own, all } = await worldThings(p.scope), holds = shown(lists), places = locationsOf(all, own), items = campaignNav(w, c, holds, !!places.root);
  const name = p.campaignName ?? "";
  // A level's map has the whole view.
  const flush = [`/worlds/${w}/campaigns/${c}/things/*/map`];
  // The effects' designer has all of it beside the navigation.
  // A location's page says where it is, and what it is, itself.
  const designing = holds.filter(isEffects).flatMap((l) => [`/worlds/${w}/campaigns/${c}/holds/${l.key}`, `/worlds/${w}/campaigns/${c}/holds/${l.key}/*`]);
  const headed = [...flush, ...designing, `/worlds/${w}/campaigns/${c}/locations`, `/worlds/${w}/campaigns/${c}/locations/*`];
  return (
    <AreaBody flushOn={[...flush, ...designing]} nav={<AreaNav hideOn={flush} label="Campaign" {...areaOf(p)} items={items} counts={{ locations: places.every.length, ...Object.fromEntries(holds.map((l) => [`holds-${l.key}`, l.things.length])) }} />}>
      <AreaHeader
        hideOn={headed}
        crumbs={<><Link href={`/worlds/${w}/campaigns`} className="text-fg-muted no-underline hover:text-fg">{p.worldName}</Link> › {name}</>}
        items={items}
        fallback={name}
        actions={<><RenameButton level={{ worldId: w, campaignId: c }} name={name} /><Link href={`/worlds/${w}/campaigns/${c}/versions`} className={buttonClasses("ghost")}>Versions</Link></>}
      />
      {children}
    </AreaBody>
  );
}
