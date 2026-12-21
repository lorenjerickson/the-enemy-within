"use server";
import { revalidatePath } from "next/cache";
import type { Attachable, AttachableThing, ChangeDiscovery, CreateDiscovery, Discovery, ScopeRef } from "@wanderlust/contracts";
import { draftsAt } from "../lib/scope";
import { api } from "../lib/api";
import type { ObjectiveState, Reveal, RevealDiscovery } from "@wanderlust/contracts";

/** Discoveries' server actions (F5a), in a world, a campaign or a run, through the typed client with the person's token. */
const path = (s: ScopeRef) => `/worlds/${s.worldId}${s.campaignId ? `/campaigns/${s.campaignId}` : ""}${s.campaignId && s.runId ? `/runs/${s.runId}` : ""}`;
/** A refusal that names the problem ("There's already a discovery called …", "That discovery is the world's …") is for the person. */
const message = (e: { error: string; message: string }) =>
  e.error === "invalid" && !/^(There's already a discovery|There's no such|That discovery is|A discovery can't|It's attached|Someone changed|Nothing here is called|Two things here|Only part of a level|-?\d+ (to|and up)|The one who revealed|It isn't revealed|Choose characters|It's assigned already|Only an assigned|.+ has rolled this check|.+ is a player.s character|Make your character first|That run has ended|Your character is in another run|You can.t leave while)/.test(e.message) ? "Please check what you entered." : e.message;
const fresh = (s: ScopeRef) => revalidatePath(path(s), "layout");

export type Answer<T> = { ok: true; value: T } | { ok: false; message: string };

export async function attachableThings(scope: ScopeRef, kind: Attachable): Promise<Answer<AttachableThing[]>> {
  const r = await (await draftsAt(scope)).discoveries.attachable(kind);
  return r.ok ? r : { ok: false, message: message(r.error) };
}

export async function addDiscovery(scope: ScopeRef, fields: CreateDiscovery["fields"]): Promise<Answer<Discovery>> {
  const r = await (await draftsAt(scope)).discoveries.add(fields);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}

export async function saveDiscovery(scope: ScopeRef, loaded: Discovery, changes: ChangeDiscovery["fields"]): Promise<Answer<Discovery>> {
  const r = await (await draftsAt(scope)).discoveries.save(loaded, changes);
  if (!r.ok) return { ok: false, message: r.error.error === "conflict" ? "Someone changed this discovery since you opened it: look again." : message(r.error) };
  fresh(scope);
  return r;
}

export async function removeDiscovery(scope: ScopeRef, loaded: Discovery): Promise<Answer<null>> {
  const r = await (await draftsAt(scope)).discoveries.remove(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return { ok: true, value: null };
}

/** F5e1: the run's GM reveals, retracts, assigns and settles (the run's events). */
const playing = async (s: ScopeRef) => (await api()).world(s.worldId).campaign(s.campaignId!).run(s.runId!).reveals;
export async function revealDiscovery(scope: ScopeRef, discoveryId: string, body: RevealDiscovery): Promise<Answer<Reveal>> {
  const r = await (await playing(scope)).reveal(discoveryId, body);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}
export async function retractReveal(scope: ScopeRef, revealId: string, from: string[]): Promise<Answer<Reveal>> {
  const r = await (await playing(scope)).retract(revealId, from);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}
export async function assignObjective(scope: ScopeRef, objectiveId: string, to: string[] | null): Promise<Answer<ObjectiveState>> {
  const r = await (await playing(scope)).assign(objectiveId, to);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}
export async function settleObjective(scope: ScopeRef, objectiveId: string, outcome: "succeeded" | "failed"): Promise<Answer<ObjectiveState>> {
  const r = await (await playing(scope)).settle(objectiveId, outcome);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}

export async function rollCheck(scope: ScopeRef, body: { at: string; roll: string; character: string }): Promise<Answer<{ name: string; asked: string; waiting: true } | { name: string; d20: number; modifier: number; total: number; revealed: { id: string; name: string } | null }>> {
  const r = await (await playing(scope)).roll(body);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}
