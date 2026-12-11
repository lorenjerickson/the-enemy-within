import type { ReactNode } from "react";
import { place } from "../../../../../lib/scope";

/** A campaign inside its world's pages: its name, and what it's pinned to. */
export default async function CampaignLayout({ children, params }: { children: ReactNode; params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  const p = await place(w, c);
  return (
    <>
      <h2 className="campaign-title">{p.campaignName}</h2>
      {children}
    </>
  );
}
