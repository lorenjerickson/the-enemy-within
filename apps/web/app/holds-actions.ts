"use server";
import { revalidatePath } from "next/cache";
import type { ChangeHeld, CreateHeld, HeldThing, ScopeRef } from "@wanderlust/contracts";
import { homeOf } from "../lib/held-at";
import { holdsOf, worldThings } from "../lib/things";

/** What a world, or a campaign's copy of it, holds of its system's own entities: adding one, saving it and removing it. */
export type Answer<T> = { ok: true; value: T } | { ok: false; message: string };
const fresh = (at: ScopeRef) => revalidatePath(homeOf(at), "layout");
const said = (e: { error: string; message: string }) => (e.error === "conflict" ? "Someone saved this since you opened it. Reload the page to see what's there now." : e.message);

/** `quiet`: whoever asks shows what it did by itself, and refreshes once it's done with all it has to save. */
export async function addHeld(at: ScopeRef, thing: CreateHeld, quiet = false): Promise<Answer<HeldThing>> {
  const r = await (await holdsOf(at)).add(thing);
  if (!r.ok) return { ok: false, message: said(r.error) };
  if (!quiet) fresh(at);
  return r;
}
export async function saveHeld(at: ScopeRef, loaded: { id: string; revision: number }, values: ChangeHeld["values"], quiet = false): Promise<Answer<HeldThing>> {
  const r = await (await holdsOf(at)).save(loaded, values);
  if (!r.ok) return { ok: false, message: said(r.error) };
  if (!quiet) fresh(at);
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
/** Takes these off a level, all at once: what's only there is gone with that. Quietly, as the map editor asks. */
export async function takeOff(at: ScopeRef, level: string, ids: string[]): Promise<Answer<null>> {
  const { all } = await worldThings(at), things = new Map(all.flatMap((l) => l.things.map((t) => [t.id, t] as const))), on = things.get(level), blanks = all.flatMap((l) => l.can).find((c) => c.id === on?.is)?.blanks ?? [], off = new Set(ids);
  if (!on) return { ok: false, message: "This level is gone. Reload the page." };
  const holds = await holdsOf(at), left = Object.fromEntries(Object.entries(on.values).map(([k, v]) => (blanks.find((b) => b.key === k)?.place !== "placed" ? [k, v] : [k, Array.isArray(v) ? v.filter((x) => !off.has(String(x))) : off.has(String(v)) ? null : v])));
  const r = await holds.save(on, left);
  if (!r.ok) return { ok: false, message: said(r.error) };
  // One that isn't a copy stays when it's taken out, so it's removed itself.
  for (const id of ids) { const t = things.get(id); if (t && !t.template) await holds.remove(t); }
  return { ok: true, value: null };
}
