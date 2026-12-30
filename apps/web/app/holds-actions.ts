"use server";
import { revalidatePath } from "next/cache";
import type { ChangeHeld, CreateHeld, HeldThing, ScopeRef } from "@wanderlust/contracts";
import { homeOf } from "../lib/held-at";
import { holdsOf } from "../lib/things";

/** What a world, or a campaign's copy of it, holds of its system's own entities: adding one, saving it and removing it. */
export type Answer<T> = { ok: true; value: T } | { ok: false; message: string };
const fresh = (at: ScopeRef) => revalidatePath(homeOf(at), "layout");
const said = (e: { error: string; message: string }) => (e.error === "conflict" ? "Someone saved this since you opened it. Reload the page to see what's there now." : e.message);

export async function addHeld(at: ScopeRef, thing: CreateHeld): Promise<Answer<HeldThing>> {
  const r = await (await holdsOf(at)).add(thing);
  if (!r.ok) return { ok: false, message: said(r.error) };
  fresh(at);
  return r;
}
export async function saveHeld(at: ScopeRef, loaded: { id: string; revision: number }, values: ChangeHeld["values"]): Promise<Answer<HeldThing>> {
  const r = await (await holdsOf(at)).save(loaded, values);
  if (!r.ok) return { ok: false, message: said(r.error) };
  fresh(at);
  return r;
}
/** What's filled in for World itself, or for Campaign. */
export async function saveOwn(at: ScopeRef, loaded: { revision: number }, values: ChangeHeld["values"], campaign = false): Promise<Answer<HeldThing>> {
  const r = await (await holdsOf(at)).saveOwn(loaded.revision, values, campaign);
  if (!r.ok) return { ok: false, message: said(r.error) };
  fresh(at);
  return r;
}
export async function removeHeld(at: ScopeRef, loaded: { id: string; revision: number }): Promise<Answer<null>> {
  const r = await (await holdsOf(at)).remove(loaded);
  if (!r.ok) return { ok: false, message: said(r.error) };
  fresh(at);
  return { ok: true, value: null };
}
