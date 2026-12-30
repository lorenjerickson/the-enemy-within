/**
 * Light, Light Effect and its kinds, in every system because the engine draws light. The GM makes these, as they make
 * anything else a level has. The designer adds what they like to them, and kinds of their own; what the engine reads stays.
 * One the designer had drawn by the same name is that one, with all that's on it.
 */
import type { Does, EffectField, LightField } from "./light.ts";
type Type = { kind: string; id?: string; name?: string; of?: { kind: string; id?: string } | string[] };
type Row = { id: string; group: string; name: string; type: string; fieldType?: Type; app?: true; ref?: string; comes?: string; light?: LightField; effect?: EffectField };
type Card = { id: string; name: string; kind: string; app?: string; kindOf?: string; template?: boolean; position: { x: number; y: number }; rows: Row[] };

export type Lit = "light" | "lightEffect" | "flicker" | "colorChange" | "toggle" | "rangeChange" | "falloffChange";
export const LIT_NAMES: Record<Lit, string> = { light: "Light", lightEffect: "Light Effect", flicker: "Flicker", colorChange: "Color Change", toggle: "Toggle", rangeChange: "Range Change", falloffChange: "Falloff Change" };
/** What each kind of effect does to a light. */
export const KIND_DOES: Partial<Record<string, Does>> = { flicker: "dims", colorChange: "color", toggle: "off", rangeChange: "reach", falloffChange: "fades" };
export const isLit = (c: { app?: string }): boolean => !!c.app && Object.hasOwn(LIT_NAMES, c.app);

/** A field of one of them: `had`, what one the designer drew for it could be called. */
type Reads = { id: string; name: string; type: "Area" | "Color" | "Number" | "Boolean" | "Colors"; had: RegExp; light?: LightField; effect?: EffectField };
const STRENGTH: Reads = { id: "strength", name: "strength", type: "Number", had: /^(strength|amount)$/, effect: "amount" }, DURATION: Reads = { id: "duration", name: "duration", type: "Number", had: /^duration$/, effect: "takes" };
const FIELDS: Record<Lit, Reads[]> = {
  light: [{ id: "area", name: "area", type: "Area", had: /./ }, { id: "color", name: "color", type: "Color", had: /./, light: "color" }, { id: "fallOff", name: "fallOff", type: "Number", had: /^(falloff|fade)$/, light: "fades" }],
  lightEffect: [{ id: "speed", name: "speed", type: "Number", had: /^speed$/, effect: "rate" }, { id: "steady", name: "steady", type: "Boolean", had: /^steady$/, effect: "steady" }],
  flicker: [STRENGTH], colorChange: [{ id: "colors", name: "colors", type: "Colors", had: /./, effect: "colors" }, DURATION], toggle: [DURATION], rangeChange: [STRENGTH], falloffChange: [STRENGTH],
};
const ILLUMINATION: Reads = { id: "illumination", name: "illuminationLevel", type: "Number", had: /^illumination(level)?$/, light: "without" };
const plain = (s: string) => s.trim().toLowerCase(), bare = (s: string) => plain(s).replace(/[^a-z]/g, "");
const typeOf = (t: Reads["type"]): Pick<Row, "type" | "fieldType"> => (t === "Colors" ? { type: "List of Color", fieldType: { kind: "list", of: { kind: "primitive", name: "Color" } as never } } : { type: t, fieldType: { kind: "primitive", name: t } });
const same = (a: Type | undefined, b: Type | undefined) => a?.kind === b?.kind && a?.name === b?.name && JSON.stringify(a?.of) === JSON.stringify(b?.of);
const holds = (r: Row, c: Card) => (r.fieldType ? r.fieldType.kind === "list" && !Array.isArray(r.fieldType.of) && r.fieldType.of?.id === c.id : r.ref === c.id && r.type.endsWith("[]"));
const isField = (r: Row) => ["Fields", "Attributes", "Relationships"].includes(r.group);

/** Puts them on it, after the places. `mine`: whether an entity is something else in the game, like an action called Light. */
export function putLights(cards: Card[], at: { x: number; y: number }, taken: (name: string) => boolean, mine: (c: Card) => boolean) {
  let x = at.x;
  const get = (is: Lit): Card => {
    const had = cards.find((c) => c.app === is) ?? cards.find((c) => c.kind === "entity" && !c.app && !mine(c) && plain(c.name) === plain(LIT_NAMES[is]));
    if (had) { had.app = is; return had; }
    const names = [LIT_NAMES[is], ...(is === "light" ? ["Map Light"] : []), LIT_NAMES[is] + " on a map"];
    const card: Card = { id: "app-" + is, name: names.find((n) => !taken(n)) ?? names.at(-1)!, kind: "entity", app: is, position: { x, y: at.y }, rows: [], ...(is === "lightEffect" ? { template: true } : {}) };
    x += 390; cards.push(card);
    return card;
  };
  const [light, effect, ...kinds] = (Object.keys(LIT_NAMES) as Lit[]).map(get) as [Card, Card, ...Card[]], level = cards.find((c) => c.app === "level")!;
  const up = (c: Card): Card[] => { const out: Card[] = []; for (let k: Card | undefined = c; k && !out.includes(k); k = cards.find((o) => o.id === k!.kindOf)) out.push(k); return out; };
  // Whatever Light Effect was a kind of, it can't be a kind of its own kinds.
  for (const k of kinds) if (!up(k).includes(effect)) k.kindOf = effect.id;
  if (up(effect).some((c) => kinds.includes(c))) delete effect.kindOf;
  const names = (c: Card) => up(c).flatMap((k) => k.rows).filter(isField).map((r) => plain(r.name));
  const keep = (c: Card, id: string, name: string, had: Row | undefined, row: Partial<Row>) => {
    if (had) { const { ref: _, ...rest } = had; c.rows[c.rows.indexOf(had)] = { ...rest, group: "Fields", ...row, app: true } as Row; return; }
    let n = name; for (let i = 2; names(c).includes(plain(n)); i++) n = name + " " + i;
    c.rows.push({ id: `${c.id}-${id}`.startsWith("app-") ? `${c.id}-${id}` : `app-${c.app}-${id}`, group: "Fields", name: n, type: "", ...row, app: true });
  };
  const read = (c: Card, f: Reads) => {
    const type = typeOf(f.type), fits = c.rows.filter((r) => isField(r) && same(r.fieldType, type.fieldType)), says = (r: Row) => (f.light ? r.light === f.light : f.effect ? r.effect === f.effect : !!r.app);
    keep(c, f.id, f.name, fits.find((r) => r.app && says(r)) ?? fits.find(says) ?? fits.find((r) => bare(r.name) === bare(f.name)) ?? fits.find((r) => f.had.test(bare(r.name))), { ...type, ...(f.light ? { light: f.light } : {}), ...(f.effect ? { effect: f.effect } : {}) });
  };
  const list = (c: Card, id: string, name: string, of: Card) => keep(c, id, name, c.rows.find((r) => r.app && isField(r) && holds(r, of)) ?? c.rows.find((r) => isField(r) && holds(r, of)), { type: "List of " + of.name, fieldType: { kind: "list", of: { kind: "entity", id: of.id } } });
  read(level, ILLUMINATION); list(level, "lights", "lights", light);
  for (const c of [light, effect, ...kinds]) for (const f of FIELDS[c.app as Lit]) read(c, f);
  list(light, "effects", "effects", effect);
  // Before the engine had these, a designer said on their own fields what each was for. Those say it now.
  for (const c of cards) for (const r of c.rows as (Row & { does?: unknown })[]) { if (!r.app) { delete r.light; delete r.effect; } delete r.does; }
}
