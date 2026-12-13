"use server";
import { revalidatePath } from "next/cache";
import type { Script, ScriptFields, ScopeRef } from "@wanderlust/contracts";
import { draftsAt } from "../lib/scope";

/** The scripts library's server actions (F2f), through the typed client with the person's token. */
const path = (s: ScopeRef) => (s.campaignId ? `/worlds/${s.worldId}/campaigns/${s.campaignId}` : `/worlds/${s.worldId}`);
/** A refusal that names the problem ("There's already a script called …", "The script has a mistake on line …") is for the person. */
const message = (e: { error: string; message: string }) =>
  e.error === "invalid" && !/^(There's already a script|The script has a mistake)/.test(e.message) ? "Please check what you entered." : e.message;
const fresh = (s: ScopeRef) => revalidatePath(`${path(s)}/scripts`, "layout");

export type Answer<T, S = never> = { ok: true; value: T } | { ok: false; message: string; saved?: S };

export async function getScript(scope: ScopeRef, id: string): Promise<Answer<Script>> {
  const r = await (await draftsAt(scope)).scripts.get(id);
  return r.ok ? r : { ok: false, message: message(r.error) };
}

export async function addScript(scope: ScopeRef, fields: ScriptFields): Promise<Answer<Script>> {
  const r = await (await draftsAt(scope)).scripts.add(fields);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}

export async function saveScript(scope: ScopeRef, loaded: Script, changes: Partial<ScriptFields>): Promise<Answer<Script, Script>> {
  const r = await (await draftsAt(scope)).scripts.save(loaded, changes);
  if (r.ok) { fresh(scope); return r; }
  return { ok: false, message: message(r.error), ...("saved" in r ? { saved: r.saved } : {}) };
}

export async function removeScript(scope: ScopeRef, loaded: Script): Promise<Answer<null>> {
  const r = await (await draftsAt(scope)).scripts.remove(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return { ok: true, value: null };
}

export async function revertScript(scope: ScopeRef, loaded: Script): Promise<Answer<Script>> {
  if (!scope.campaignId) return { ok: false, message: "Only a campaign's change can be reverted." };
  const r = await (await draftsAt(scope)).scripts.revert(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}
