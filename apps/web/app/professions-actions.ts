"use server";
import { revalidatePath } from "next/cache";
import type { Profession, ProfessionFields, Rank, RankFields, ScopeRef } from "@wanderlust/contracts";
import { draftsAt } from "../lib/scope";

/** The profession and rank screens' server actions (F2e), through the typed client with the person's token. */
const path = (s: ScopeRef) => (s.campaignId ? `/worlds/${s.worldId}/campaigns/${s.campaignId}` : `/worlds/${s.worldId}`);
/** A refusal that says what and why ("The modifier … isn't", "A rank can't follow …", "… still has ranks") is for the person. */
const message = (e: { error: string; message: string }) =>
  e.error === "invalid" && !/^(The |There's |A rank )/.test(e.message) && !/ still has ranks /.test(e.message) ? "Please check what you entered." : e.message;
const fresh = (s: ScopeRef) => revalidatePath(`${path(s)}/professions`, "layout");

export type Answer<T, S = never> = { ok: true; value: T } | { ok: false; message: string; saved?: S };

export async function getProfession(scope: ScopeRef, id: string): Promise<Answer<Profession>> {
  const r = await (await draftsAt(scope)).professions.get(id);
  return r.ok ? r : { ok: false, message: message(r.error) };
}

export async function addProfession(scope: ScopeRef, fields: ProfessionFields, firstRank: string): Promise<Answer<Profession>> {
  const r = await (await draftsAt(scope)).professions.add(fields, firstRank);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}

export async function saveProfession(scope: ScopeRef, loaded: Profession, changes: Partial<ProfessionFields>): Promise<Answer<Profession, Profession>> {
  const r = await (await draftsAt(scope)).professions.save(loaded, changes);
  if (r.ok) { fresh(scope); return r; }
  return { ok: false, message: message(r.error), ...("saved" in r ? { saved: r.saved } : {}) };
}

export async function removeProfession(scope: ScopeRef, loaded: Profession): Promise<Answer<null>> {
  const r = await (await draftsAt(scope)).professions.remove(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return { ok: true, value: null };
}

export async function revertProfession(scope: ScopeRef, loaded: Profession): Promise<Answer<Profession>> {
  if (!scope.campaignId) return { ok: false, message: "Only a campaign's change can be reverted." };
  const r = await (await draftsAt(scope)).professions.revert(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}

export async function getRank(scope: ScopeRef, id: string): Promise<Answer<Rank>> {
  const r = await (await draftsAt(scope)).ranks.get(id);
  return r.ok ? r : { ok: false, message: message(r.error) };
}

export async function addRank(scope: ScopeRef, fields: RankFields): Promise<Answer<Rank>> {
  const r = await (await draftsAt(scope)).ranks.add(fields);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}

export async function saveRank(scope: ScopeRef, loaded: Rank, changes: Partial<RankFields>): Promise<Answer<Rank, Rank>> {
  const r = await (await draftsAt(scope)).ranks.save(loaded, changes);
  if (r.ok) { fresh(scope); return r; }
  return { ok: false, message: message(r.error), ...("saved" in r ? { saved: r.saved } : {}) };
}

export async function removeRank(scope: ScopeRef, loaded: Rank): Promise<Answer<null>> {
  const r = await (await draftsAt(scope)).ranks.remove(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return { ok: true, value: null };
}

export async function revertRank(scope: ScopeRef, loaded: Rank): Promise<Answer<Rank>> {
  if (!scope.campaignId) return { ok: false, message: "Only a campaign's change can be reverted." };
  const r = await (await draftsAt(scope)).ranks.revert(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}
