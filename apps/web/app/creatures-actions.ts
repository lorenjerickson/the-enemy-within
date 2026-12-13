"use server";
import { revalidatePath } from "next/cache";
import type { Creature, CreatureFields, ScopeRef } from "@wanderlust/contracts";
import { draftsAt } from "../lib/scope";

/** The creature screens' server actions (F2d), through the typed client with the person's token, like items'. */
const path = (s: ScopeRef) => (s.campaignId ? `/worlds/${s.worldId}/campaigns/${s.campaignId}` : `/worlds/${s.worldId}`);
/** A refusal that says what and why ("The health … isn't dice", "Dagger can't go in the head slot …") is for the person. */
const message = (e: { error: string; message: string }) =>
  e.error === "invalid" && !/^(The |There's )/.test(e.message) && !/ can't go in the /.test(e.message) ? "Please check what you entered." : e.message;

export type CreatureAnswer<T> = { ok: true; value: T } | { ok: false; message: string; saved?: Creature };

export async function getCreature(scope: ScopeRef, id: string): Promise<CreatureAnswer<Creature>> {
  const r = await (await draftsAt(scope)).creatures.get(id);
  return r.ok ? r : { ok: false, message: message(r.error) };
}

export async function addCreature(scope: ScopeRef, fields: CreatureFields): Promise<CreatureAnswer<Creature>> {
  const r = await (await draftsAt(scope)).creatures.add(fields);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(`${path(scope)}/creatures`);
  return r;
}

export async function saveCreature(scope: ScopeRef, loaded: Creature, changes: Partial<CreatureFields>): Promise<CreatureAnswer<Creature>> {
  const r = await (await draftsAt(scope)).creatures.save(loaded, changes);
  if (r.ok) {
    revalidatePath(`${path(scope)}/creatures`);
    return r;
  }
  return { ok: false, message: message(r.error), ...("saved" in r ? { saved: r.saved } : {}) };
}

export async function removeCreature(scope: ScopeRef, loaded: Creature): Promise<CreatureAnswer<null>> {
  const r = await (await draftsAt(scope)).creatures.remove(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(`${path(scope)}/creatures`);
  return { ok: true, value: null };
}

export async function revertCreature(scope: ScopeRef, loaded: Creature): Promise<CreatureAnswer<Creature>> {
  if (!scope.campaignId) return { ok: false, message: "Only a campaign's change can be reverted." };
  const r = await (await draftsAt(scope)).creatures.revert(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(`${path(scope)}/creatures`);
  return r;
}
