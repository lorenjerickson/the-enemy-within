import type { RunAddress } from "@wanderlust/contracts";

// A run's links, shared by server pages and client components (a "use client" module's plain functions can't be
// called from the server: "Attempted to call sessionHref() from the server").
export const sessionHref = (run: RunAddress, n: number) => `/worlds/${run.worldId}/campaigns/${run.campaignId}/runs/${run.runId}/sessions/${n}`;
export const playHref = (run: RunAddress) => `/play/${run.worldId}/${run.campaignId}/${run.runId}`;
