"use server";
import { revalidatePath } from "next/cache";
import type { RebasePreview } from "@wanderlust/contracts";
import { api } from "../lib/api";
import type { Outcome } from "./actions";

/** F1's server actions: a campaign's versions, renaming, and updating a pin after its preview (f1-tasks.md wording). */
export type Level = { worldId: string; campaignId?: string; runId?: string };
export type Answer<T> = { ok: true; value: T } | { ok: false; message: string };

const message = (e: { error: string; message: string }) => (e.error === "invalid" ? "Please check what you entered." : e.message);
const refresh = (l: Level) => {
  revalidatePath("/");
  revalidatePath(`/worlds/${l.worldId}`, "layout");
  if (l.runId) revalidatePath(`/play/${l.worldId}/${l.campaignId}/${l.runId}`);
};

export async function publishCampaign(worldId: string, campaignId: string, _: Outcome, f: FormData): Promise<Outcome> {
  const r = await (await api()).world(worldId).campaign(campaignId).publish(String(f.get("note") ?? "").trim() || null);
  if (!r.ok) return { error: message(r.error) };
  refresh({ worldId, campaignId });
  return { done: `Version ${r.value.number} published.` };
}

export async function rename(l: Level, name: string): Promise<Answer<null>> {
  const world = (await api()).world(l.worldId);
  const r = l.runId ? await world.campaign(l.campaignId!).run(l.runId).rename(name)
    : l.campaignId ? await world.campaign(l.campaignId).rename(name) : await world.rename(name);
  if (!r.ok) return { ok: false, message: message(r.error) };
  refresh(l);
  return { ok: true, value: null };
}

const pinOf = async (l: Level & { campaignId: string }) => {
  const campaign = (await api()).world(l.worldId).campaign(l.campaignId);
  return l.runId ? campaign.run(l.runId) : campaign;
};

/** What updating to version `to` would change; nothing changes yet. */
export async function previewUpdate(l: Level & { campaignId: string }, to: number): Promise<Answer<RebasePreview>> {
  const r = await (await pinOf(l)).previewUpdate(to);
  return r.ok ? r : { ok: false, message: message(r.error) };
}

/** Updates to version `to`, all or nothing. */
export async function applyUpdate(l: Level & { campaignId: string }, to: number): Promise<Answer<RebasePreview>> {
  const r = await (await pinOf(l)).update(to);
  if (!r.ok) return { ok: false, message: message(r.error) };
  refresh(l);
  return r;
}

/** Remembers what was opened, for the dashboard's "Last opened"; a failure here never stops a page. */
export async function noteOpened(l: Level): Promise<void> {
  await (await api()).opened({ worldId: l.worldId, campaignId: l.campaignId ?? null, runId: l.runId ?? null }).catch(() => undefined);
}
