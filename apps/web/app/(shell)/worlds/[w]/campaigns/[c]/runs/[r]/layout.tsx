import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "@wanderlust/ui";
import { api, must } from "../../../../../../../../lib/api";
import { place } from "../../../../../../../../lib/scope";
import { runNav } from "../../../../../../../../lib/nav";
import { AreaBody, AreaHeader, AreaNav } from "../../../../../../../../components/Shell";

/** A run's pages (U2, Q6): inside its campaign, with Play as their primary action. */
export default async function RunArea({ children, params }: { children: ReactNode; params: Promise<{ w: string; c: string; r: string }> }) {
  const { w, c, r } = await params;
  const p = await place(w, c);
  const run = await must(await (await api()).world(w).campaign(c).run(r).view());
  const items = runNav(w, c, r);
  return (
    <AreaBody nav={<AreaNav label="Run" title={run.name} subtitle={p.campaignName ?? ""} back={{ label: `${p.campaignName} runs`, href: `/worlds/${w}/campaigns/${c}/runs` }} items={items} />}>
      <AreaHeader
        crumbs={<><Link href={`/worlds/${w}/campaigns/${c}/runs`} className="text-fg-muted no-underline hover:text-fg">{p.campaignName}</Link> › {run.name}</>}
        items={items}
        fallback={run.name}
        actions={<Link href={`/play/${w}/${c}/${r}`} className={buttonClasses("primary")}>Play</Link>}
      />
      {children}
    </AreaBody>
  );
}
