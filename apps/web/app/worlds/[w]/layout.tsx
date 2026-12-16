import Link from "next/link";
import type { ReactNode } from "react";
import { place } from "../../../lib/scope";
import { noteOpened } from "../../f1-actions";
import { RenameButton } from "../../../components/F1Controls";

/** A world's pages (G3): its name as the heading, and tabs Items · Creatures (F2d) · Professions (F2e) · Effects (F2a) · Actions (F2b) · Scripts (F2f) · Maps (F4a) · Media (G6) · Campaigns · Versions. */
export default async function WorldLayout({ children, params }: { children: ReactNode; params: Promise<{ w: string }> }) {
  const { w } = await params;
  const p = await place(w);
  await noteOpened({ worldId: w });
  return (
    <main className="wide">
      <p className="crumbs"><Link href="/">Home</Link></p>
      <h1>{p.worldName} <RenameButton level={{ worldId: w }} name={p.worldName} /></h1>
      <nav className="tabs">
        <Link href={`/worlds/${w}/items`}>Items</Link>
        <Link href={`/worlds/${w}/creatures`}>Creatures</Link>
        <Link href={`/worlds/${w}/professions`}>Professions</Link>
        <Link href={`/worlds/${w}/effects`}>Effects</Link>
        <Link href={`/worlds/${w}/actions`}>Actions</Link>
        <Link href={`/worlds/${w}/scripts`}>Scripts</Link>
        <Link href={`/worlds/${w}/maps`}>Maps</Link>
        <Link href={`/worlds/${w}/discoveries`}>Discoveries</Link>
        <Link href={`/worlds/${w}/objectives`}>Objectives</Link>
        <Link href={`/worlds/${w}/media`}>Media</Link>
        <Link href={`/worlds/${w}/campaigns`}>Campaigns</Link>
        <Link href={`/worlds/${w}/versions`}>Versions</Link>
      </nav>
      {children}
    </main>
  );
}
