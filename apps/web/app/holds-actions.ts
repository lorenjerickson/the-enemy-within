"use server";
import { revalidatePath } from "next/cache";
import type { AddedGrant, AddGrant, ChangeHeld, CreateHeld, HeldThing, HeldValue, IsOn, PlacedFind, PlaceFind, PutOn, ScopeRef } from "@wanderlust/contracts";
import { pickedBy } from "../lib/held";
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
/** Removes something as it is now, whatever else of it has changed since. */
export async function removeNow(at: ScopeRef, id: string): Promise<Answer<null>> {
  const now = (await worldThings(at)).all.flatMap((l) => l.things).find((t) => t.id === id);
  return now ? removeHeld(at, now) : { ok: true, value: null };
}
/** Gives something one more in a field of its own, and says how both are after: a light an effect. Quietly, as the map editor asks. */
export async function addPart(at: ScopeRef, owner: string, field: string, part: Pick<CreateHeld, "is" | "values" | "from">, under: string | null = null): Promise<Answer<{ made: HeldThing; owner: HeldThing }>> {
  const r = await (await holdsOf(at)).add({ in: { thing: owner, field, under }, ...part });
  if (!r.ok) return { ok: false, message: said(r.error) };
  const has = (await worldThings(at)).all.flatMap((l) => l.things).find((t) => t.id === owner);
  return has ? { ok: true, value: { made: r.value, owner: has } } : { ok: false, message: "What that was for is gone. Reload the page." };
}
/** Removes what was taken out of what had it, when nothing else does: a trigger that isn't a copy stays in the world until then. Quietly too. */
export async function dropPart(at: ScopeRef, id: string): Promise<void> {
  const { all } = await worldThings(at), t = all.flatMap((l) => l.things).find((x) => x.id === id);
  if (t && !t.template && !pickedBy(all, id).length) await (await holdsOf(at)).remove(t);
}
/** One field of something, whatever else of it has changed since. Quietly too. */
export async function saveField(at: ScopeRef, id: string, field: string, value: HeldValue): Promise<Answer<HeldThing>> {
  const now = (await worldThings(at)).all.flatMap((l) => l.things).find((t) => t.id === id);
  if (!now) return { ok: false, message: "That's gone. Reload the page." };
  return saveHeld(at, now, { ...now.values, [field]: value }, true);
}
/** A level's picture is this far across, whatever else of it has changed since: how that is after, and all that's drawn on it, which stays where it is on the picture. Quietly too. */
export async function scaleLevel(at: ScopeRef, id: string, across: number): Promise<Answer<HeldThing[]>> {
  const now = (await worldThings(at)).all.flatMap((l) => l.things).find((t) => t.id === id);
  if (!now) return { ok: false, message: "That's gone. Reload the page." };
  const r = await (await holdsOf(at)).scale(now, across);
  return r.ok ? r : { ok: false, message: said(r.error) };
}
/** Puts someone on a level by their token, moves them there, or takes them off the one they're on. Quietly too. */
export async function putOn(at: ScopeRef, thing: string, on: PutOn): Promise<Answer<IsOn>> {
  const r = await (await holdsOf(at)).putOn(thing, on);
  return r.ok ? r : { ok: false, message: said(r.error) };
}
/** Puts something to find on a level: a new one, or one the world has. Quietly too. */
export async function placeFind(at: ScopeRef, level: string, find: PlaceFind): Promise<Answer<PlacedFind>> {
  const r = await (await holdsOf(at)).place(level, find);
  return r.ok ? r : { ok: false, message: said(r.error) };
}
/** Has a discovery grant something, and says who it goes to: a new one, or one the world has. Quietly too. */
export async function addGrant(at: ScopeRef, discovery: string, grant: AddGrant): Promise<Answer<AddedGrant>> {
  const r = await (await holdsOf(at)).grant(discovery, grant);
  return r.ok ? r : { ok: false, message: said(r.error) };
}
/** Takes all of these off the level they're on, one after another. Those that couldn't be are still there. */
export async function offTheMap(at: ScopeRef, things: string[]): Promise<{ left: string[]; message: string }> {
  const holds = await holdsOf(at), left: string[] = [];
  let message = "";
  for (const id of things) { const r = await holds.putOn(id, null); if (!r.ok) { left.push(id); message = said(r.error); } }
  return { left, message };
}
/** What one has of its own, as it is now: what its fields hold. */
export async function whatsIn(at: ScopeRef, ids: string[]): Promise<HeldThing[]> { return (await worldThings(at)).all.flatMap((l) => l.things).filter((t) => ids.includes(t.id)); }
/** Where a campaign's party starts: this area on this level, or on that level but nowhere yet. Whatever else of the campaign has changed since stays. Quietly too. */
export async function startAt(at: ScopeRef, level: string, area: HeldValue): Promise<Answer<HeldThing>> {
  const { campaign } = await worldThings(at), key = (is: "level" | "area") => campaign?.of.blanks.find((b) => b.party === is)?.key, [on, its] = [key("level"), key("area")];
  if (!campaign || !on || !its) return { ok: false, message: "This campaign’s system has nowhere to keep that." };
  const r = await (await holdsOf(at)).saveOwn(campaign.thing.revision, { ...campaign.thing.values, [on]: level, [its]: area }, true);
  return r.ok ? r : { ok: false, message: said(r.error) };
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
