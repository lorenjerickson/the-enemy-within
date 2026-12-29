import "server-only";
import { notFound } from "next/navigation";
import type { MediaAsset, ScopeRef } from "@wanderlust/contracts";
import { TURN_OF_THE_CENTURY } from "@wanderlust/domain";
import { api, must } from "./api";

/** Where a page is: a world, or a campaign in it, with names for headings and the path its item pages live under. */
export type Place = { scope: ScopeRef; worldName: string; campaignName: string | null; base: string; /** The world is on a system of the designer's own. */ ownSystem: boolean };

export async function place(w: string, c?: string, r?: string): Promise<Place> {
  const client = await api();
  const me = await must(await client.me());
  const world = me.worlds.find((x) => x.id === w);
  if (!world) notFound();
  const ownSystem = world.systemId !== TURN_OF_THE_CENTURY;
  if (!c) return { scope: { worldId: w, campaignId: null }, worldName: world.name, campaignName: null, base: `/worlds/${w}`, ownSystem };
  const campaign = (await must(await client.world(w).campaigns())).find((x) => x.id === c);
  if (!campaign) notFound();
  if (!r) return { scope: { worldId: w, campaignId: c }, worldName: world.name, campaignName: campaign.name, base: `/worlds/${w}/campaigns/${c}`, ownSystem };
  // F3d1: a run of the campaign, for its characters.
  const run = await (await api()).world(w).campaign(c).run(r).view();
  if (!run.ok) notFound();
  return { scope: { worldId: w, campaignId: c, runId: r }, worldName: world.name, campaignName: `${campaign.name}, ${run.value.name}`, base: `/worlds/${w}/campaigns/${c}/runs/${r}`, ownSystem };
}

/** A world's page of Turn of the Century's own things. In a world on another system there isn't one. */
export async function centuryPlace(w: string): Promise<Place> {
  const p = await place(w);
  if (p.ownSystem) notFound();
  return p;
}

/** The world's images (G6), for item pictures and the picker; none when the library is off or unreachable. */
export async function worldImages(worldId: string): Promise<MediaAsset[]> {
  const r = await (await api()).world(worldId).media.list({ kind: "image" });
  return r.ok ? r.value.assets : [];
}

/** Everything in the world's media, with addresses to see or hear it. */
export async function worldMedia(worldId: string): Promise<MediaAsset[]> {
  const r = await (await api()).world(worldId).media.list();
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
