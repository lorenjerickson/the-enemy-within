import "server-only";
import { notFound } from "next/navigation";
import type { MediaAsset, ScopeRef } from "@wanderlust/contracts";
import { TURN_OF_THE_CENTURY } from "@wanderlust/domain";
import { api, must } from "./api";

/** Where a page is: a world, or a campaign in it, with names for headings and the path its item pages live under. */
export type Place = { scope: ScopeRef; worldName: string; campaignName: string | null; base: string };

export async function place(w: string, c?: string): Promise<Place> {
  const client = await api();
  const me = await must(await client.me());
  const world = me.worlds.find((x) => x.id === w);
  // Worlds on Turn of the Century are kept, and no longer open.
  if (!world || world.systemId === TURN_OF_THE_CENTURY) notFound();
  if (!c) return { scope: { worldId: w, campaignId: null }, worldName: world.name, campaignName: null, base: `/worlds/${w}` };
  const campaign = (await must(await client.world(w).campaigns())).find((x) => x.id === c);
  if (!campaign) notFound();
  return { scope: { worldId: w, campaignId: c }, worldName: world.name, campaignName: campaign.name, base: `/worlds/${w}/campaigns/${c}` };
}

/** Whose pages these are, as it's said at the top left of each, and the way out. */
export const areaOf = (p: Place) => (p.scope.campaignId
  ? { title: p.campaignName ?? "", subtitle: p.worldName, back: { label: `${p.worldName} campaigns`, href: `/worlds/${p.scope.worldId}/campaigns` } }
  : { title: p.worldName, subtitle: "World", back: { label: "All worlds", href: "/worlds" } });

/** Everything in the world's media, with addresses to see or hear it. */
export async function worldMedia(worldId: string): Promise<MediaAsset[]> {
  const r = await (await api()).world(worldId).media.list();
  return r.ok ? r.value.assets : [];
}

/** Where the browser opens the live connection (the API, as the browser reaches it). */
export const liveUrl = () => process.env.API_PUBLIC_URL ?? process.env.API_URL ?? "http://localhost:3001";
