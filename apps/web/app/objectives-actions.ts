"use server";
import { revalidatePath } from "next/cache";
import type { ChangeObjective, CreateObjective, Objective, ScopeRef } from "@wanderlust/contracts";
import { draftsAt } from "../lib/scope";

/** Objectives' server actions (F5b), in a world, a campaign or a run, through the typed client with the person's token. */
const path = (s: ScopeRef) => `/worlds/${s.worldId}${s.campaignId ? `/campaigns/${s.campaignId}` : ""}${s.campaignId && s.runId ? `/runs/${s.runId}` : ""}`;
/** A refusal that names the problem is for the person. */
const message = (e: { error: string; message: string }) =>
  e.error === "invalid" && !/^(There's already an objective|There's no such|That objective is|A world has no|Choose whom|A discovery completes|A character is|Someone changed)/.test(e.message) ? "Please check what you entered." : e.message;
const fresh = (s: ScopeRef) => revalidatePath(path(s), "layout");

export type Answer<T> = { ok: true; value: T } | { ok: false; message: string };

export async function addObjective(scope: ScopeRef, fields: CreateObjective["fields"]): Promise<Answer<Objective>> {
  const r = await (await draftsAt(scope)).objectives.add(fields);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return r;
}

export async function saveObjective(scope: ScopeRef, loaded: Objective, changes: ChangeObjective["fields"]): Promise<Answer<Objective>> {
  const r = await (await draftsAt(scope)).objectives.save(loaded, changes);
  if (!r.ok) return { ok: false, message: r.error.error === "conflict" ? "Someone changed this objective since you opened it: look again." : message(r.error) };
  fresh(scope);
  return r;
}

export async function removeObjective(scope: ScopeRef, loaded: Objective): Promise<Answer<null>> {
  const r = await (await draftsAt(scope)).objectives.remove(loaded);
  if (!r.ok) return { ok: false, message: message(r.error) };
  fresh(scope);
  return { ok: true, value: null };
}
