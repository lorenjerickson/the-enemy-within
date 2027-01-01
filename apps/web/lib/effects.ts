import type { Diagram, HeldBlank, HeldList, HeldThing, HeldValue } from "@wanderlust/contracts";
import { lineage } from "@wanderlust/contracts/diagram";
import { FX_FROM_TO, type FxField, type FxNumber, SHAPES } from "@wanderlust/engine/system/effect-fields";
import { type EffectLayer, plainLayer } from "@wanderlust/vfx/visual-effect";

// The effects a system or a world has, as their designer shows them: the same for both, whichever of the two keeps them.

export type Layer = EffectLayer & { id: string };
export type Look = { intensity: number; fallOff: number; media: string; volume: number; loops: boolean; blocks: string[]; blockedBy: string[] };
export type Fx = Look & { id: string; name: string; kind: "visual" | "audio"; layers: Layer[]; /** It comes from the world's system, so it can't be changed here. */ system?: true; /** What has it, by name. */ usedBy: string[] };
export type Sound = { id: string; name: string; /** Nothing to hear it by, when it couldn't be reached. */ url?: string };
/** One of the things an effect can block or be blocked by. */
export type Blocker = { key: string; label: string };
export type Start = { name: string; kind: Fx["kind"]; layers: EffectLayer[] };
export type Patch = Partial<Look & { name: string }>;

export const LOOK: Record<Fx["kind"], Look> = {
  visual: { intensity: 1, fallOff: 0.4, media: "", volume: 0, loops: false, blocks: [], blockedBy: [] },
  audio: { intensity: 0, fallOff: 0.5, media: "", volume: 0.8, loops: true, blocks: [], blockedBy: [] },
};
/** The name, or the next one with a number that no other effect has. */
export const freeName = (name: string, all: { name: string }[]): string => { let n = name; for (let i = 2; all.some((x) => x.name.trim().toLowerCase() === n.trim().toLowerCase()); i++) n = `${name} ${i}`; return n; };
/** What each kind keeps, by what the engine reads it for. */
const KEEPS: Record<Fx["kind"], (keyof Look)[]> = { visual: ["intensity", "fallOff", "blocks", "blockedBy"], audio: ["media", "volume", "fallOff", "loops", "blocks", "blockedBy"] };
const LAYER = ["shape", "colors", "amount", "life", "sizeAtStart", "sizeAtEnd", "opacityAtStart", "opacityAtEnd", "speed", "direction", "spread", "drag", "spin", "variation", "glows", "middle"] as const satisfies readonly (keyof EffectLayer & FxField)[];

/** A number the way the engine takes it. */
export const inRange = (is: FxNumber, n: number) => Math.min(FX_FROM_TO[is][1], Math.max(FX_FROM_TO[is][0], n));
const numberOr = (v: unknown, or: number) => (typeof v === "number" ? v : or);
/** What a kept value says, or what one that says nothing has. */
function layerFrom(id: string, at: (fx: FxField) => unknown): Layer {
  const usual = plainLayer(), out: Record<string, unknown> = { id };
  for (const k of LAYER) {
    const v = at(k), or = usual[k];
    out[k] = k === "colors" ? (Array.isArray(v) && v.length ? v.filter((c) => typeof c === "string") : or) : k === "shape" ? SHAPES.find((s) => s === v) ?? or : typeof v === typeof or ? v : or;
  }
  return out as Layer;
}
function lookFrom(kind: Fx["kind"], at: (fx: FxField) => unknown, says: (fx: "blocks" | "blockedBy") => string[]): Look {
  const usual = LOOK[kind], media = at("media"), loops = at("loops");
  return { intensity: numberOr(at("intensity"), usual.intensity), fallOff: numberOr(at("fallOff"), usual.fallOff), volume: numberOr(at("volume"), usual.volume), media: typeof media === "string" ? media : "", loops: typeof loops === "boolean" ? loops : usual.loops, blocks: says("blocks"), blockedBy: says("blockedBy") };
}

// ── A system's own, kept with its drawing by the rows of their fields ──

type Cards = Diagram["cards"];
type Thing = NonNullable<Diagram["library"]>["things"][number];
const APP = { visual: "visualEffect", audio: "audioEffect" } as const;
const cardOf = (doc: Diagram, app: string) => doc.cards.find((c) => c.app === app);
const rowsOf = (cards: Cards, is: string) => { const c = cards.find((x) => x.id === is); return c ? lineage(cards, c).flatMap((x) => x.rows) : []; };
const rowFor = (cards: Cards, is: string, fx: FxField) => rowsOf(cards, is).find((r) => r.fx === fx)?.id;
const word = (doc: Diagram, row: unknown) => doc.cards.flatMap((c) => (c.kind === "enum" ? c.rows : [])).find((r) => r.id === row)?.name.trim().toLowerCase();
const shapeRow = (doc: Diagram, shape: string) => cardOf(doc, "layerShape")?.rows.find((r) => r.name.trim().toLowerCase() === shape)?.id;
/** Which of the two an entity is a kind of. */
const kindOf = (doc: Diagram, is: string): Fx["kind"] | undefined => { const c = doc.cards.find((x) => x.id === is), apps = c ? lineage(doc.cards, c).map((x) => x.app) : []; return apps.includes("visualEffect") ? "visual" : apps.includes("audioEffect") ? "audio" : undefined; };

export const blockersIn = (doc: Diagram): Blocker[] => (cardOf(doc, "blockingType")?.rows ?? []).filter((r) => r.group === "Values").map((r) => ({ key: r.id, label: r.name }));
/** Every entity that starts with one of the system's effects, by name. */
export const startsWith = (doc: Diagram, id: string): string[] => doc.cards.filter((c) => Object.values(c.values ?? {}).includes(id)).map((c) => c.name);

export function effectsIn(doc: Diagram): Fx[] {
  const things = doc.library?.things ?? [];
  return things.flatMap((t): Fx[] => {
    const kind = kindOf(doc, t.is);
    if (!kind) return [];
    const at = (fx: FxField, of: Thing = t) => of.values[rowFor(doc.cards, of.is, fx) ?? ""], says = (fx: FxField) => { const row = rowFor(doc.cards, t.is, fx); return Object.entries(t.values).flatMap(([k, v]) => (v === true && k.startsWith(row + "/") ? [k.slice(row!.length + 1)] : [])); };
    const layers = [at("layers")].flat().flatMap((id) => { const l = things.find((x) => x.id === id); return l ? [layerFrom(l.id, (fx) => (fx === "shape" ? word(doc, at(fx, l)) : at(fx, l)))] : []; });
    return [{ id: t.id, name: String(at("name") ?? ""), kind, ...lookFrom(kind, at, says), layers, usedBy: startsWith(doc, t.id) }];
  });
}
const layerValues = (doc: Diagram, is: string, l: Partial<EffectLayer>): Thing["values"] => Object.fromEntries(LAYER.flatMap((k) => { const row = rowFor(doc.cards, is, k), v = k === "shape" ? l.shape && shapeRow(doc, l.shape) : l[k]; return row && v !== undefined ? [[row, v]] : []; }));
function lookValues(doc: Diagram, is: string, was: Thing["values"], p: Patch): Thing["values"] {
  const out = { ...was };
  for (const [k, v] of Object.entries(p) as [keyof Patch, Look[keyof Look] | string][]) {
    const row = rowFor(doc.cards, is, k);
    if (!row) continue;
    if (Array.isArray(v)) { for (const b of blockersIn(doc)) out[row + "/" + b.key] = v.includes(b.key); continue; }
    if (v === "" && k === "media") delete out[row]; else out[row] = v as string | number | boolean;
  }
  return out;
}
const pick = (kind: Fx["kind"], look: Look): Patch => Object.fromEntries(KEEPS[kind].map((k) => [k, look[k]]));
const withThings = (doc: Diagram, to: (things: Thing[]) => Thing[]): Diagram => ({ ...doc, library: { media: doc.library?.media ?? [], things: to(doc.library?.things ?? []) } });
const idFor = () => crypto.randomUUID();

/** The drawing with one more effect, by this id. */
export function addTo(doc: Diagram, start: Start & { look?: Look }, id = idFor()): Diagram {
  const is = cardOf(doc, APP[start.kind])?.id, of = cardOf(doc, "effectLayer")?.id;
  if (!is || !of) return doc;
  const layers = start.layers.map((l) => ({ id: idFor(), is: of, values: layerValues(doc, of, l) })), row = rowFor(doc.cards, is, "layers");
  const values = lookValues(doc, is, {}, { name: start.name, ...pick(start.kind, start.look ?? LOOK[start.kind]) });
  return withThings(doc, (all) => [...all, { id, is, values: row ? { ...values, [row]: layers.map((l) => l.id) } : values }, ...layers]);
}
export const changeIn = (doc: Diagram, id: string, p: Patch): Diagram => withThings(doc, (all) => all.map((t) => (t.id === id ? { ...t, values: lookValues(doc, t.is, t.values, p) } : t)));
export const changeLayerIn = (doc: Diagram, layer: string, p: Partial<EffectLayer>): Diagram => withThings(doc, (all) => all.map((t) => (t.id === layer ? { ...t, values: { ...t.values, ...layerValues(doc, t.is, p) } } : t)));
/** The drawing with the effect's layers as these, in this order: those it had and no longer has are gone. */
function layersAre(doc: Diagram, id: string, to: (ids: string[]) => string[], more: Thing[] = []): Diagram {
  const t = doc.library?.things.find((x) => x.id === id), row = t && rowFor(doc.cards, t.is, "layers");
  if (!t || !row) return doc;
  const was = [t.values[row] ?? []].flat() as string[], now = to(was), gone = was.filter((x) => !now.includes(x));
  return withThings(doc, (all) => [...all.filter((x) => !gone.includes(x.id)).map((x) => (x.id === id ? { ...x, values: { ...x.values, [row]: now } } : x)), ...more]);
}
export function addLayerTo(doc: Diagram, id: string, l: EffectLayer, layer = idFor()): Diagram {
  const of = cardOf(doc, "effectLayer")?.id;
  return of ? layersAre(doc, id, (ids) => [...ids, layer], [{ id: layer, is: of, values: layerValues(doc, of, l) }]) : doc;
}
export const dropLayerFrom = (doc: Diagram, id: string, layer: string): Diagram => layersAre(doc, id, (ids) => ids.filter((x) => x !== layer));
/** The drawing without an effect, its layers, and a sound that nothing else plays. */
export function removeFrom(doc: Diagram, id: string): Diagram {
  const none = layersAre(doc, id, () => []), left = withThings(none, (all) => all.filter((t) => t.id !== id)), heard = new Set(effectsIn(left).map((x) => x.media));
  return { ...left, library: { things: left.library!.things, media: left.library!.media.filter((m) => heard.has(m.id)) } };
}
/** The drawing with an effect that plays a sound just uploaded, and without the one it played when nothing else does. */
export function playIn(doc: Diagram, id: string, sound: { id: string; name: string; contentType: string } | string): Diagram {
  const known = typeof sound === "string" ? doc : { ...doc, library: { things: doc.library?.things ?? [], media: [...(doc.library?.media ?? []), sound] } };
  return changeIn(known, id, { media: typeof sound === "string" ? sound : sound.id });
}

// ── A world's, among what it holds ──

const blanksOf = (lists: HeldList[], is: string): HeldBlank[] => lists.flatMap((l) => l.can).find((c) => c.id === is)?.blanks ?? [];
const keyFor = (blanks: HeldBlank[], fx: FxField) => blanks.find((b) => b.fx === fx)?.key;
const kindBy = (blanks: HeldBlank[]): Fx["kind"] | undefined => (keyFor(blanks, "layers") ? "visual" : keyFor(blanks, "media") ? "audio" : undefined);
/** Whether one of World's lists is its effects, which have a designer and not a form. */
export const isEffects = (l: { can: { blanks: HeldBlank[] }[] }): boolean => l.can.some((c) => kindBy(c.blanks));
/** What something the world has, or can have, keeps these as. */
export function heldValues(blanks: HeldBlank[], p: Patch | Partial<EffectLayer>): Record<string, HeldValue> {
  return Object.fromEntries(Object.entries(p).flatMap(([k, v]): [string, HeldValue][] => {
    const b = blanks.find((x) => x.fx === k);
    if (!b) return [];
    return [[b.key, b.keys && Array.isArray(v) ? Object.fromEntries(b.keys.map((x) => [x, (v as string[]).includes(x)])) : k === "media" ? (v as string) || null : (v as HeldValue)]];
  }));
}
/** What's kept of a new one: what it starts as is said, so that what the system starts one with later doesn't change it. */
export const startOf = (kind: Fx["kind"], name: string, look: Look = LOOK[kind]): Patch => ({ name, ...pick(kind, look) });
/** The entities a new effect of a kind, and a layer, are made of, and the field that has those. */
/** `lists`: all that the world has, and what was made where it lives. */
export function madeOf(lists: HeldList[], kind: Fx["kind"]) {
  const list = lists.find(isEffects), is = list?.can.find((c) => kindBy(c.blanks) === kind), layers = is?.blanks.find((b) => b.fx === "layers"), layer = layers && lists.flatMap((l) => l.can).find((c) => layers.of.includes(c.id));
  return list && is ? { list, is, layers, layer } : undefined;
}
export function effectsOf(lists: HeldList[], usedBy: (id: string) => string[] = () => []): Fx[] {
  const list = lists.find(isEffects), things = new Map(lists.flatMap((l) => l.things.map((t) => [t.id, t] as const)));
  return (list?.things ?? []).flatMap((t): Fx[] => {
    const blanks = blanksOf(lists, t.is), kind = kindBy(blanks), at = (of: HeldThing) => (fx: FxField) => of.values[keyFor(blanksOf(lists, of.is), fx) ?? ""];
    if (!kind) return [];
    const says = (fx: FxField) => Object.entries((at(t)(fx) ?? {}) as Record<string, unknown>).flatMap(([k, v]) => (v === true ? [k] : []));
    const layers = [at(t)("layers") ?? []].flat().flatMap((id) => { const l = things.get(String(id)); return l ? [layerFrom(l.id, at(l))] : []; });
    return [{ id: t.id, name: t.name, kind, ...lookFrom(kind, at(t), says), layers, ...(t.system ? { system: true as const } : {}), usedBy: usedBy(t.id) }];
  });
}
export const blockersOf = (lists: HeldList[]): Blocker[] => (lists.find(isEffects)?.can.flatMap((c) => c.blanks).find((b) => b.fx === "blocks")?.keys ?? []).map((k) => ({ key: k, label: k }));
