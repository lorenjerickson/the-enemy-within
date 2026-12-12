"use server";
import { revalidatePath } from "next/cache";
import type { Saved } from "@wanderlust/client";
import type { CampaignCard, Item, ItemFields, ScopeRef } from "@wanderlust/contracts";
import { api } from "../lib/api";
import { draftsAt } from "../lib/scope";
import type { Outcome } from "./actions";

/** The item screens' server actions: each goes through the typed client with the person's token (G3). */
const path = (s: ScopeRef) => (s.campaignId ? `/worlds/${s.worldId}/campaigns/${s.campaignId}` : `/worlds/${s.worldId}`);
/** F2c: a refusal that says what and why ("The damage … isn't dice", "The effect … : there's no effect called …") is for the person. */
const message = (e: { error: string; message: string }) => (e.error === "invalid" && !/^The /.test(e.message) ? "Please check what you entered." : e.message);

export type Answer<T> = { ok: true; value: T } | { ok: false; message: string; saved?: Item };

export async function getItem(scope: ScopeRef, id: string): Promise<Answer<Item>> {
  const r = await (await draftsAt(scope)).item(id);
  return r.ok ? r : { ok: false, message: message(r.error) };
}

export async function addItem(scope: ScopeRef, fields: ItemFields): Promise<Answer<Item>> {
  const r = await (await draftsAt(scope)).add(fields);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(`${path(scope)}/items`);
  return r;
}

export async function saveItem(scope: ScopeRef, loaded: Item, changes: Partial<ItemFields>): Promise<Answer<Item>> {
  const r: Saved = await (await draftsAt(scope)).save(loaded, changes);
  if (r.ok) {
    revalidatePath(`${path(scope)}/items`);
    return r;
  }
  return { ok: false, message: message(r.error), ...("saved" in r ? { saved: r.saved } : {}) };
}

export async function removeItem(scope: ScopeRef, loaded: Item): Promise<Answer<null>> {
  const r = await (await draftsAt(scope)).remove(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(`${path(scope)}/items`);
  return { ok: true, value: null };
}

export async function revertItem(scope: ScopeRef, loaded: Item): Promise<Answer<Item>> {
  if (!scope.campaignId) return { ok: false, message: "Only a campaign's change can be reverted." };
  const r = await (await api()).world(scope.worldId).campaign(scope.campaignId).revert(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(`${path(scope)}/items`);
  return r;
}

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
