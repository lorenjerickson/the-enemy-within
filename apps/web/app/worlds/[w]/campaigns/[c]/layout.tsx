import Link from "next/link";
import type { ReactNode } from "react";
import { place } from "../../../../../lib/scope";
import { noteOpened } from "../../../../f1-actions";
import { RenameButton } from "../../../../../components/F1Controls";

/** A campaign inside its world's pages: its name, and tabs Items · Runs (G4) · Versions (F1). */
export default async function CampaignLayout({ children, params }: { children: ReactNode; params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  const p = await place(w, c);
  await noteOpened({ worldId: w, campaignId: c });
  return (
    <>
      <h2 className="campaign-title">{p.campaignName} <RenameButton level={{ worldId: w, campaignId: c }} name={p.campaignName ?? ""} /></h2>
      <nav className="tabs">
        <Link href={`/worlds/${w}/campaigns/${c}/items`}>Items</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/creatures`}>Creatures</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/characters`}>Characters</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/players`}>Players</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/professions`}>Professions</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/effects`}>Effects</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/actions`}>Actions</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/scripts`}>Scripts</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/maps`}>Maps</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/discoveries`}>Discoveries</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/objectives`}>Objectives</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/runs`}>Runs</Link>
        <Link href={`/worlds/${w}/campaigns/${c}/versions`}>Versions</Link>
      </nav>
      {children}
    </>
  );
}
