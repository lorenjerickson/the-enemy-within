import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "@wanderlust/ui";
import { api, must } from "../../../../../../../lib/api";
import { holdsOf } from "../../../../../../../lib/things";
import { shown } from "../../../../../../../lib/held";
import { place } from "../../../../../../../lib/scope";
import { campaignNav } from "../../../../../../../lib/nav";
import { RenameButton } from "../../../../../../../components/F1Controls";
import { AreaBody, AreaHeader, AreaNav } from "../../../../../../../components/Shell";

/** A campaign's own pages (U2, Q6): inside its world, with a back link to the world's campaigns. */
export default async function CampaignArea({ children, params }: { children: ReactNode; params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  const p = await place(w, c);
  const holds = p.ownSystem ? shown(await (await holdsOf(p.scope)).lists().then(must)) : [], items = campaignNav(w, c, holds);
  const counts = await (await api()).world(w).campaign(c).counts();
  const name = p.campaignName ?? "";
  return (
    <AreaBody nav={<AreaNav label="Campaign" title={name} subtitle={p.worldName} back={{ label: `${p.worldName} campaigns`, href: `/worlds/${w}/campaigns` }} items={items} counts={{ ...(counts.ok ? counts.value : {}), ...Object.fromEntries(holds.map((l) => [`holds-${l.key}`, l.things.length])) }} />}>
      <AreaHeader
        crumbs={<><Link href={`/worlds/${w}/campaigns`} className="text-fg-muted no-underline hover:text-fg">{p.worldName}</Link> › {name}</>}
        items={items}
        fallback={name}
        actions={<><RenameButton level={{ worldId: w, campaignId: c }} name={name} /><Link href={`/worlds/${w}/campaigns/${c}/versions`} className={buttonClasses("ghost")}>Versions</Link></>}
      />
      {children}
    </AreaBody>
  );
}
