import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClasses } from "@wanderlust/ui";
import { api } from "../../../../../lib/api";
import { place } from "../../../../../lib/scope";
import { worldNav } from "../../../../../lib/nav";
import { RenameButton } from "../../../../../components/F1Controls";
import { AreaBody, AreaHeader, AreaNav } from "../../../../../components/Shell";

/** A world's own pages (U2): its navigation in U0's order, and a header with Rename and Versions. */
export default async function WorldArea({ children, params }: { children: ReactNode; params: Promise<{ w: string }> }) {
  const { w } = await params;
  const p = await place(w);
  const items = worldNav(w);
  const counts = await (await api()).world(w).counts();
  return (
    <AreaBody nav={<AreaNav label="World" title={p.worldName} subtitle="World" back={{ label: "All worlds", href: "/worlds" }} items={items} counts={counts.ok ? counts.value : undefined} />}>
      <AreaHeader
        crumbs={p.worldName}
        items={items}
        fallback={p.worldName}
        actions={<><RenameButton level={{ worldId: w }} name={p.worldName} /><Link href={`/worlds/${w}/versions`} className={buttonClasses("ghost")}>Versions</Link></>}
      />
      {children}
    </AreaBody>
  );
}
