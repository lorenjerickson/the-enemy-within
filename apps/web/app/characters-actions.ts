"use server";
import { revalidatePath } from "next/cache";
import type { ChangeCharacter, ChangeHealth, Character, CreateCharacter, Party, Roster, ScopeRef } from "@wanderlust/contracts";
import { api } from "../lib/api";
import { draftsAt } from "../lib/scope";

/** A campaign's characters' server actions (F3a), through the typed client with the person's token. */
const path = (s: ScopeRef) => `/worlds/${s.worldId}/campaigns/${s.campaignId}${s.runId ? `/runs/${s.runId}` : ""}`;
/** A refusal naming what's wrong ("There's no such …", "The health …", "… can't go in the … slot") is for the person. */
const message = (e: { error: string; message: string }) =>
  e.error === "invalid" && !/^(There's no such|The |Give a whole number|.+ can't go in the )/.test(e.message) ? "Please check what you entered." : e.message;
const fresh = (s: ScopeRef) => revalidatePath(`${path(s)}/characters`, "layout");

export type Answer<T, S = never> = { ok: true; value: T } | { ok: false; message: string; saved?: S };

export async function getCharacter(scope: ScopeRef, id: string): Promise<Answer<Character>> {
  const r = await (await draftsAt(scope)).characters.get(id);
  return r.ok ? r : { ok: false, message: message(r.error) };
}

export async function addCharacter(scope: ScopeRef, fields: CreateCharacter["fields"]): Promise<Answer<Character>> {
  const r = await (await draftsAt(scope)).characters.add(fields);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}

export async function saveCharacter(scope: ScopeRef, loaded: Character, changes: ChangeCharacter["fields"]): Promise<Answer<Character, Character>> {
  const r = await (await draftsAt(scope)).characters.save(loaded, changes);
  if (r.ok) { fresh(scope); return r; }
  return { ok: false, message: message(r.error), ...("saved" in r ? { saved: r.saved } : {}) };
}

export async function removeCharacter(scope: ScopeRef, loaded: Character): Promise<Answer<null>> {
  const r = await (await draftsAt(scope)).characters.remove(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return { ok: true, value: null };
}

/** F3d1: a campaign character's changes in a run given back: it reads as the campaign's again. */
export async function giveBackCharacter(scope: ScopeRef, loaded: Character): Promise<Answer<Character>> {
  const d = await draftsAt(scope);
  if (!("revert" in d.characters)) return { ok: false, message: "Only a run's characters can be given back." };
  const r = await d.characters.revert(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}

/** F3d2: a run's roster changes, through the typed client: the GM's Roll for a character's health, and changing it. */
const runOf = async (scope: ScopeRef) => (await api()).world(scope.worldId).campaign(scope.campaignId!).run(scope.runId!);

export async function rollHealth(scope: ScopeRef, id: string): Promise<Answer<Roster>> {
  const r = await (await runOf(scope)).rollHealth(id);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}

export async function changeHealth(scope: ScopeRef, id: string, change: ChangeHealth): Promise<Answer<Roster>> {
  const r = await (await runOf(scope)).changeHealth(id, change);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}

/** F6a1: the GM takes a player's character out of the run. */
export async function takeOutOfRun(scope: ScopeRef, userId: string): Promise<Answer<Party>> {
  const r = await (await runOf(scope)).takeOut(userId);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}
