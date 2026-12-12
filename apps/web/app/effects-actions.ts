"use server";
import { revalidatePath } from "next/cache";
import type { Effect, EffectFields, ScopeRef } from "@wanderlust/contracts";
import { draftsAt } from "../lib/scope";

/** The effect screens' server actions (F2a), through the typed client with the person's token, like items'. */
const path = (s: ScopeRef) => (s.campaignId ? `/worlds/${s.worldId}/campaigns/${s.campaignId}` : `/worlds/${s.worldId}`);
/** A refused rule says which and why ("Rule 2: …"): those words are for the person; other invalid answers aren't. */
const message = (e: { error: string; message: string }) => (e.error === "invalid" && !e.message.startsWith("Rule ") ? "Please check what you entered." : e.message);

export type EffectAnswer<T> = { ok: true; value: T } | { ok: false; message: string; saved?: Effect };

export async function addEffect(scope: ScopeRef, fields: EffectFields): Promise<EffectAnswer<Effect>> {
  const r = await (await draftsAt(scope)).effects.add(fields);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(`${path(scope)}/effects`);
  return r;
}

export async function saveEffect(scope: ScopeRef, loaded: Effect, changes: Partial<EffectFields>): Promise<EffectAnswer<Effect>> {
  const r = await (await draftsAt(scope)).effects.save(loaded, changes);
  if (r.ok) {
    revalidatePath(`${path(scope)}/effects`);
    return r;
  }
  return { ok: false, message: message(r.error), ...("saved" in r ? { saved: r.saved } : {}) };
}

export async function removeEffect(scope: ScopeRef, loaded: Effect): Promise<EffectAnswer<null>> {
  const r = await (await draftsAt(scope)).effects.remove(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(`${path(scope)}/effects`);
  return { ok: true, value: null };
}

export async function revertEffect(scope: ScopeRef, loaded: Effect): Promise<EffectAnswer<Effect>> {
  if (!scope.campaignId) return { ok: false, message: "Only a campaign's change can be reverted." };
  const r = await (await draftsAt(scope)).effects.revert(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(`${path(scope)}/effects`);
  return r;
}
