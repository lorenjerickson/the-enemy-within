"use server";
import { revalidatePath } from "next/cache";
import type { DiscoverySpot, Ambient, MapControl, Placement, PartyStart, Terrain, Hazard, MapTrigger, MapNote, Sound, BrokenStructure, ChangeStructure, CreateLevel, CreateStructure, Level, LevelFields, Light, Location, LocationFields, MapEffect, ScopeRef, Spot, Structure, Tile } from "@wanderlust/contracts";
import { draftsAt } from "../lib/scope";

/** The map screens' server actions (F4a): locations and levels, through the typed client with the person's token. */
const path = (s: ScopeRef) => (s.campaignId ? `/worlds/${s.worldId}/campaigns/${s.campaignId}` : `/worlds/${s.worldId}`);
/** A refusal that says what and why ("There's no such …", "A location can't …", "… still has …", "Break a line …") is for the person. */
const message = (e: { error: string; message: string }) =>
  e.error === "invalid" && !/^(The |There.s |A |Break )/.test(e.message) && !/ still has | can't be removed yet: /.test(e.message) ? "Please check what you entered." : e.message;
const fresh = (s: ScopeRef) => revalidatePath(`${path(s)}/maps`, "layout");

export type Answer<T, S = never> = { ok: true; value: T } | { ok: false; message: string; saved?: S };
type Failed = { ok: false; error: { error: string; message: string } };
const fail = (r: Failed) => ({ ok: false as const, message: message(r.error) });

export async function getLocation(scope: ScopeRef, id: string): Promise<Answer<Location>> {
  const r = await (await draftsAt(scope)).locations.get(id);
  return r.ok ? r : fail(r);
}
export async function addLocation(scope: ScopeRef, fields: LocationFields): Promise<Answer<Location>> {
  const r = await (await draftsAt(scope)).locations.add(fields);
  if (!r.ok) return fail(r);
  fresh(scope);
  return r;
}
export async function saveLocation(scope: ScopeRef, loaded: Location, changes: Partial<LocationFields>): Promise<Answer<Location, Location>> {
  const r = await (await draftsAt(scope)).locations.save(loaded, changes);
  if (r.ok) { fresh(scope); return r; }
  return { ...fail(r), ...("saved" in r ? { saved: r.saved } : {}) };
}
export async function removeLocation(scope: ScopeRef, loaded: Location): Promise<Answer<null>> {
  const r = await (await draftsAt(scope)).locations.remove(loaded);
  if (!r.ok) return fail(r);
  fresh(scope);
  return { ok: true, value: null };
}
export async function revertLocation(scope: ScopeRef, loaded: Location): Promise<Answer<Location>> {
  const r = await (await draftsAt(scope)).locations.revert(loaded);
  if (!r.ok) return fail(r);
  fresh(scope);
  return r;
}

export async function getLevel(scope: ScopeRef, id: string): Promise<Answer<Level>> {
  const r = await (await draftsAt(scope)).levels.get(id);
  return r.ok ? r : fail(r);
}
export async function addLevel(scope: ScopeRef, fields: CreateLevel["fields"], place: CreateLevel["place"]): Promise<Answer<Level>> {
  const r = await (await draftsAt(scope)).levels.add(fields, place);
  if (!r.ok) return fail(r);
  fresh(scope);
  return r;
}
export async function saveLevel(scope: ScopeRef, loaded: Level, changes: Partial<Omit<LevelFields, "location" | "position">>): Promise<Answer<Level, Level>> {
  const r = await (await draftsAt(scope)).levels.save(loaded, changes);
  if (r.ok) { fresh(scope); return r; }
  return { ...fail(r), ...("saved" in r ? { saved: r.saved } : {}) };
}
export async function removeLevel(scope: ScopeRef, loaded: Level): Promise<Answer<null>> {
  const r = await (await draftsAt(scope)).levels.remove(loaded);
  if (!r.ok) return fail(r);
  fresh(scope);
  return { ok: true, value: null };
}
export async function revertLevel(scope: ScopeRef, loaded: Level): Promise<Answer<Level>> {
  const r = await (await draftsAt(scope)).levels.revert(loaded);
  if (!r.ok) return fail(r);
  fresh(scope);
  return r;
}

/** F4b: a level's structures. The map page keeps them itself, so these don't refresh the page. */
export async function listStructures(scope: ScopeRef, levelId: string): Promise<Answer<Structure[]>> {
  const r = await (await draftsAt(scope)).structures.list(levelId);
  return r.ok ? r : fail(r);
}
export async function addStructure(scope: ScopeRef, fields: CreateStructure["fields"]): Promise<Answer<Structure>> {
  const r = await (await draftsAt(scope)).structures.add(fields);
  return r.ok ? r : fail(r);
}
export async function saveStructure(scope: ScopeRef, loaded: Structure, changes: ChangeStructure["fields"]): Promise<Answer<Structure, Structure>> {
  const r = await (await draftsAt(scope)).structures.save(loaded, changes);
  if (r.ok) return r;
  return { ...fail(r), ...("saved" in r ? { saved: r.saved } : {}) };
}
export async function breakStructure(scope: ScopeRef, loaded: Structure, at: Spot): Promise<Answer<BrokenStructure>> {
  const r = await (await draftsAt(scope)).structures.breakAt(loaded, at);
  return r.ok ? r : fail(r);
}
export async function removeStructure(scope: ScopeRef, loaded: Structure): Promise<Answer<null>> {
  const r = await (await draftsAt(scope)).structures.remove(loaded);
  return r.ok ? { ok: true, value: null } : fail(r);
}
export async function removeAllStructures(scope: ScopeRef, levelId: string): Promise<Answer<null>> {
  const r = await (await draftsAt(scope)).structures.removeAll(levelId);
  return r.ok ? { ok: true, value: null } : fail(r);
}
export async function revertStructure(scope: ScopeRef, loaded: Structure): Promise<Answer<Structure>> {
  const r = await (await draftsAt(scope)).structures.revert(loaded);
  return r.ok ? r : fail(r);
}

/** F4c, F4d: a level's map parts (tiles, lights, map effects, ambient sounds, sounds, notes, controls), one set of actions for all. */
type Parts = { tiles: Tile; lights: Light; mapEffects: MapEffect; ambient: Ambient; sounds: Sound; notes: MapNote; controls: MapControl; placements: Placement; partyStart: PartyStart; terrain: Terrain; hazards: Hazard; triggers: MapTrigger; discoverySpots: DiscoverySpot };
export type PartKey = keyof Parts;
type R<T> = { ok: true; value: T } | Failed | { ok: false; error: { error: string; message: string }; saved: T };
type PartCalls<T> = {
  list(levelId: string): Promise<R<T[]>>; add(fields: unknown): Promise<R<T>>; save(loaded: T, changes: unknown): Promise<R<T>>;
  remove(loaded: T): Promise<R<null>>; revert(loaded: T): Promise<R<T>>;
};
const partsAt = async <K extends PartKey>(scope: ScopeRef, key: K) => (await draftsAt(scope))[key] as unknown as PartCalls<Parts[K]>;
export async function listParts<K extends PartKey>(scope: ScopeRef, key: K, levelId: string): Promise<Answer<Parts[K][]>> {
  const r = await (await partsAt(scope, key)).list(levelId);
  return r.ok ? r : fail(r);
}
export async function addPart<K extends PartKey>(scope: ScopeRef, key: K, fields: Record<string, unknown>): Promise<Answer<Parts[K]>> {
  const r = await (await partsAt(scope, key)).add(fields);
  return r.ok ? r : fail(r);
}
export async function savePart<K extends PartKey>(scope: ScopeRef, key: K, loaded: Parts[K], changes: Record<string, unknown>): Promise<Answer<Parts[K], Parts[K]>> {
  const r = await (await partsAt(scope, key)).save(loaded, changes);
  if (r.ok) return r;
  return { ...fail(r), ...("saved" in r ? { saved: r.saved } : {}) };
}
export async function removePart<K extends PartKey>(scope: ScopeRef, key: K, loaded: Parts[K]): Promise<Answer<null>> {
  const r = await (await partsAt(scope, key)).remove(loaded);
  return r.ok ? { ok: true, value: null } : fail(r);
}
export async function revertPart<K extends PartKey>(scope: ScopeRef, key: K, loaded: Parts[K]): Promise<Answer<Parts[K]>> {
  const r = await (await partsAt(scope, key)).revert(loaded);
  return r.ok ? r : fail(r);
}
