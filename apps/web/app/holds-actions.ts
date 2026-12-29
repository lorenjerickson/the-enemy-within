"use server";
import { revalidatePath } from "next/cache";
import type { ChangeHeld, CreateHeld, HeldThing } from "@wanderlust/contracts";
import { api } from "../lib/api";

/** What a world holds of its system's own entities: adding one, saving it and removing it. */
export type Answer<T> = { ok: true; value: T } | { ok: false; message: string };
const fresh = (w: string) => revalidatePath(`/worlds/${w}`, "layout");
const said = (e: { error: string; message: string }) => (e.error === "conflict" ? "Someone saved this since you opened it. Reload the page to see what's there now." : e.message);

export async function addHeld(w: string, thing: CreateHeld): Promise<Answer<HeldThing>> {
  const r = await (await api()).world(w).holds.add(thing);
  if (!r.ok) return { ok: false, message: said(r.error) };
  fresh(w);
  return r;
}
export async function saveHeld(w: string, loaded: { id: string; revision: number }, values: ChangeHeld["values"]): Promise<Answer<HeldThing>> {
  const r = await (await api()).world(w).holds.save(loaded, values);
  if (!r.ok) return { ok: false, message: said(r.error) };
  fresh(w);
  return r;
}
/** What's filled in for World itself. */
export async function saveOwn(w: string, loaded: { revision: number }, values: ChangeHeld["values"]): Promise<Answer<HeldThing>> {
  const r = await (await api()).world(w).holds.saveOwn(loaded.revision, values);
  if (!r.ok) return { ok: false, message: said(r.error) };
  fresh(w);
  return r;
}
export async function removeHeld(w: string, loaded: { id: string; revision: number }): Promise<Answer<null>> {
  const r = await (await api()).world(w).holds.remove(loaded);
  if (!r.ok) return { ok: false, message: said(r.error) };
  fresh(w);
  return { ok: true, value: null };
}
