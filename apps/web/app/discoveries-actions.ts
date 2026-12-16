"use server";
import { revalidatePath } from "next/cache";
import type { Attachable, AttachableThing, ChangeDiscovery, CreateDiscovery, Discovery, ScopeRef } from "@wanderlust/contracts";
import { draftsAt } from "../lib/scope";

/** Discoveries' server actions (F5a), in a world, a campaign or a run, through the typed client with the person's token. */
const path = (s: ScopeRef) => `/worlds/${s.worldId}${s.campaignId ? `/campaigns/${s.campaignId}` : ""}${s.campaignId && s.runId ? `/runs/${s.runId}` : ""}`;
/** A refusal that names the problem ("There's already a discovery called …", "That discovery is the world's …") is for the person. */
const message = (e: { error: string; message: string }) =>
  e.error === "invalid" && !/^(There's already a discovery|There's no such|That discovery is|A discovery can't|It's attached|Someone changed)/.test(e.message) ? "Please check what you entered." : e.message;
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
