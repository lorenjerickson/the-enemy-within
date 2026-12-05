import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { services } from "@/lib/services";

/** A run (P5b-3; docs/work-areas.md): its lobby for players, and for its GM its overview, characters and sessions. */
export default async function RunLayout({ children, params }: { children: ReactNode; params: Promise<{ world: string; campaign: string; run: string }> }) {
  await connection();
  await requireUser();
  const p = await params;
  const run = services.worlds.run(Number(p.run)), campaign = services.worlds.campaign(Number(p.campaign));
  // Until run ownership reaches storage (P5b-5) there's only World 1 › Campaign 1 › Run 1.
  if (!run || !campaign || run.id !== 1 || run.campaignId !== campaign.id || campaign.worldId !== Number(p.world)) notFound();
  return <>{children}</>;
}
