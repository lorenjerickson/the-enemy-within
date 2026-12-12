import Link from "next/link";
import type { ReactNode } from "react";
import { place } from "../../../lib/scope";

/** A world's pages (G3): its name as the heading, and tabs Items · Media (G6) · Campaigns · Versions. */
export default async function WorldLayout({ children, params }: { children: ReactNode; params: Promise<{ w: string }> }) {
  const { w } = await params;
  const p = await place(w);
  return (
    <main className="wide">
      <p className="crumbs"><Link href="/">Home</Link></p>
      <h1>{p.worldName}</h1>
      <nav className="tabs">
        <Link href={`/worlds/${w}/items`}>Items</Link>
        <Link href={`/worlds/${w}/media`}>Media</Link>
        <Link href={`/worlds/${w}/campaigns`}>Campaigns</Link>
        <Link href={`/worlds/${w}/versions`}>Versions</Link>
      </nav>
      {children}
    </main>
  );
}
