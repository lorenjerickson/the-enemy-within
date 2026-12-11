import Link from "next/link";
import type { ReactNode } from "react";
import { place } from "../../../../../lib/scope";

/** A campaign inside its world's pages: its name, and tabs Items · Runs (G4). */
export default async function CampaignLayout({ children, params }: { children: ReactNode; params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  const p = await place(w, c);
  return (
    <>
      <h2 className="campaign-title">{p.campaignName}</h2>
      <nav className="tabs">
        <Link href={`/worlds/${w}/campaigns/${c}/items`}>Items</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/runs`}>Runs</Link>
      </nav>
      {children}
    </>
  );
}
