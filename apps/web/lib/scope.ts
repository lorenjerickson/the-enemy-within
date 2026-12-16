import "server-only";
import { notFound } from "next/navigation";
import type { MediaAsset, ScopeRef } from "@wanderlust/contracts";
import { api, must } from "./api";

/** Where a page is: a world, or a campaign in it, with names for headings and the path its item pages live under. */
export type Place = { scope: ScopeRef; worldName: string; campaignName: string | null; base: string };

export async function place(w: string, c?: string, r?: string): Promise<Place> {
  const client = await api();
  const me = await must(await client.me());
  const world = me.worlds.find((x) => x.id === w);
  if (!world) notFound();
  if (!c) return { scope: { worldId: w, campaignId: null }, worldName: world.name, campaignName: null, base: `/worlds/${w}` };
  const campaign = (await must(await client.world(w).campaigns())).find((x) => x.id === c);
  if (!campaign) notFound();
  if (!r) return { scope: { worldId: w, campaignId: c }, worldName: world.name, campaignName: campaign.name, base: `/worlds/${w}/campaigns/${c}` };
  // F3d1: a run of the campaign, for its characters.
  const run = await (await api()).world(w).campaign(c).run(r).view();
  if (!run.ok) notFound();
  return { scope: { worldId: w, campaignId: c, runId: r }, worldName: world.name, campaignName: `${campaign.name}, ${run.value.name}`, base: `/worlds/${w}/campaigns/${c}/runs/${r}` };
}

/** The world's images (G6), for item pictures and the picker; none when the library is off or unreachable. */
export async function worldImages(worldId: string): Promise<MediaAsset[]> {
  const r = await (await api()).world(worldId).media.list({ kind: "image" });
  return r.ok ? r.value.assets : [];
}

/** F4d: the world's audio clips, with addresses to listen to them. */
export async function worldAudio(worldId: string): Promise<MediaAsset[]> {
  const r = await (await api()).world(worldId).media.list({ kind: "audio" });
  return r.ok ? r.value.assets : [];
}

/** The typed client's drafts for a place. */
export async function draftsAt(scope: ScopeRef) {
  const world = (await api()).world(scope.worldId);
  if (!scope.campaignId) return world;
  const campaign = world.campaign(scope.campaignId);
  // F3d1: in a run, everything is read as the run sees it (its campaign version), and its characters are the run's.
  return scope.runId ? { ...campaign, ...campaign.run(scope.runId).drafts } : campaign;
}

/** Where the browser opens the live connection (the API, as the browser reaches it). */
export const liveUrl = () => process.env.API_PUBLIC_URL ?? process.env.API_URL ?? "http://localhost:3001";
