import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { runScopeOf } from "@/lib/runScope";

/** A run (P5b-3; docs/work-areas.md): its lobby for players, and for its GM its overview, characters and sessions. */
export default async function RunLayout({ children, params }: { children: ReactNode; params: Promise<{ world: string; campaign: string; run: string }> }) {
  await connection();
  await requireUser();
  const scope = runScopeOf(await params); // a run that's there, in that campaign and world (else 404)
  // Its pages still read Run 1's game state until P5b-7d-6 makes every read take its run: another run's address would
  // show Run 1's game, so only Run 1 opens until then (a safety stop, not a default).
  if (scope.runId !== 1) notFound();
  return <>{children}</>;
}
