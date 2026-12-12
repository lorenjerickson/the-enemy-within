"use server";
import { revalidatePath } from "next/cache";
import type { Action, ActionFields, ScopeRef } from "@wanderlust/contracts";
import { draftsAt } from "../lib/scope";

/** The action screens' server actions (F2b), through the typed client with the person's token, like effects'. */
const path = (s: ScopeRef) => (s.campaignId ? `/worlds/${s.worldId}/campaigns/${s.campaignId}` : `/worlds/${s.worldId}`);
/** A refusal that says what and why ("The damage … isn't dice", "There's no effect called …") is for the person. */
const message = (e: { error: string; message: string }) => (e.error === "invalid" && !/^(The |There's )/.test(e.message) ? "Please check what you entered." : e.message);

export type ActionAnswer<T> = { ok: true; value: T } | { ok: false; message: string; saved?: Action };

export async function addAction(scope: ScopeRef, fields: ActionFields): Promise<ActionAnswer<Action>> {
  const r = await (await draftsAt(scope)).actions.add(fields);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(`${path(scope)}/actions`);
  return r;
}

export async function saveAction(scope: ScopeRef, loaded: Action, changes: Partial<ActionFields>): Promise<ActionAnswer<Action>> {
  const r = await (await draftsAt(scope)).actions.save(loaded, changes);
  if (r.ok) {
    revalidatePath(`${path(scope)}/actions`);
    return r;
  }
  return { ok: false, message: message(r.error), ...("saved" in r ? { saved: r.saved } : {}) };
}

export async function removeAction(scope: ScopeRef, loaded: Action): Promise<ActionAnswer<null>> {
  const r = await (await draftsAt(scope)).actions.remove(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(`${path(scope)}/actions`);
  return { ok: true, value: null };
}

export async function revertAction(scope: ScopeRef, loaded: Action): Promise<ActionAnswer<Action>> {
  if (!scope.campaignId) return { ok: false, message: "Only a campaign's change can be reverted." };
  const r = await (await draftsAt(scope)).actions.revert(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  revalidatePath(`${path(scope)}/actions`);
  return r;
}
