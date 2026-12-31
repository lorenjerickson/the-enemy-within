"use server";
import { revalidatePath } from "next/cache";
import type { CampaignCard } from "@wanderlust/contracts";
import { api } from "../lib/api";
import type { Outcome } from "./actions";

/** Publishing a world, and its campaigns: each goes through the typed client with the person's token. */
const message = (e: { error: string; message: string }) => (e.error === "invalid" ? "Please check what you entered." : e.message);

export type Answer<T> = { ok: true; value: T } | { ok: false; message: string };

export async function publish(worldId: string, _: Outcome, f: FormData): Promise<Outcome> {
  const r = await (await api()).world(worldId).publish(String(f.get("note") ?? "").trim() || null);
  if (!r.ok) return { error: message(r.error) };
  revalidatePath(`/worlds/${worldId}`, "layout");
  return { done: `Published version ${r.value.number}.` };
}

export async function newCampaign(worldId: string, _: Outcome, f: FormData): Promise<Outcome> {
  const name = String(f.get("name") ?? "").trim();
  if (!name) return { error: "Please give the campaign a name." };
  const r = await (await api()).world(worldId).newCampaign(name);
  if (!r.ok) return { error: message(r.error) };
  revalidatePath(`/worlds/${worldId}`, "layout");
  return { done: `${r.value.name} is ready.` };
}

export async function updateToLatest(worldId: string, campaignId: string, _: Outcome, _f: FormData): Promise<Outcome> {
  const r: { ok: true; value: CampaignCard } | { ok: false; error: { error: string; message: string } } =
    await (await api()).world(worldId).campaign(campaignId).updateToLatest();
  if (!r.ok) return { error: message(r.error) };
  revalidatePath(`/worlds/${worldId}`, "layout");
  return { done: `Now on version ${r.value.pinnedVersion}.` };
}
