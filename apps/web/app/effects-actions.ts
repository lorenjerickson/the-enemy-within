"use server";
import type { ScopeRef } from "@wanderlust/contracts";
import type { EffectLayer } from "@wanderlust/vfx/visual-effect";
import { type Look, heldValues, madeOf, type Patch, type Start, startOf } from "../lib/effects";
import { holdsOf, worldThings } from "../lib/things";
import type { Answer } from "./drafts-actions";

/** What a world's own effects are changed by, from their designer: it shows each change by itself, and refreshes once it's done. */
const GONE = { ok: false, message: "That’s gone. Reload the page." } as const;
const said = (e: { error: string; message: string }) => ({ ok: false as const, message: e.error === "conflict" ? "Someone changed this at the same time. Try again." : e.message });
const thingIn = async (at: ScopeRef, id: string) => { const has = await worldThings(at), now = has.all.flatMap((l) => l.things).find((t) => t.id === id), blanks = now && has.all.flatMap((l) => l.can).find((c) => c.id === now.is)?.blanks; return now && blanks ? { ...has, now, blanks } : undefined; };

/** A new one, with its layers in order: what each is called by. None of it is there when a part of it couldn't be made. */
export async function addEffect(at: ScopeRef, start: Start & { look?: Look }): Promise<Answer<{ id: string; layers: string[] }>> {
  const of = madeOf((await worldThings(at)).all, start.kind), holds = await holdsOf(at);
  if (!of) return { ok: false, message: "This world’s system has nowhere to keep that." };
  const made = await holds.add({ in: of.list.key, is: of.is.id, values: heldValues(of.is.blanks, startOf(start.kind, start.name, start.look)) });
  if (!made.ok) return said(made.error);
  const layers: string[] = [];
  for (const l of start.layers) {
    const r = await addEffectLayer(at, made.value.id, l);
    if (!r.ok) { const now = await thingIn(at, made.value.id); if (now) await holds.remove(now.now); return r; }
    layers.push(r.value);
  }
  return { ok: true, value: { id: made.value.id, layers } };
}
/** One more layer, over the others: what it's called by. */
export async function addEffectLayer(at: ScopeRef, effect: string, layer: EffectLayer): Promise<Answer<string>> {
  const has = await thingIn(at, effect), of = has && madeOf(has.all, "visual");
  if (!of?.layers || !of.layer) return GONE;
  const r = await (await holdsOf(at)).add({ in: { thing: effect, field: of.layers.key, under: null }, is: of.layer.id, values: heldValues(of.layer.blanks, layer) });
  return r.ok ? { ok: true, value: r.value.id } : said(r.error);
}
/** An effect, or one of its layers, with these changed, whatever else of it has changed since. */
export async function changeEffect(at: ScopeRef, id: string, p: Patch | Partial<EffectLayer>): Promise<Answer<null>> {
  const has = await thingIn(at, id);
  if (!has) return GONE;
  const r = await (await holdsOf(at)).save(has.now, { ...has.now.values, ...heldValues(has.blanks, p) });
  return r.ok ? { ok: true, value: null } : said(r.error);
}
export async function dropEffectLayer(at: ScopeRef, effect: string, layer: string): Promise<Answer<null>> {
  const has = await thingIn(at, effect), key = has?.blanks.find((b) => b.fx === "layers")?.key;
  if (!has || !key) return GONE;
  const r = await (await holdsOf(at)).save(has.now, { ...has.now.values, [key]: [has.now.values[key] ?? []].flat().filter((x) => x !== layer) as string[] });
  return r.ok ? { ok: true, value: null } : said(r.error);
}
export async function removeEffect(at: ScopeRef, id: string): Promise<Answer<null>> {
  const has = await thingIn(at, id);
  if (!has) return { ok: true, value: null };
  const r = await (await holdsOf(at)).remove(has.now);
  return r.ok ? { ok: true, value: null } : said(r.error);
}
