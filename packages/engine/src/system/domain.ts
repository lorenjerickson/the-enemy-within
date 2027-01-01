/**
 * The canvas's entities and events are the system's own: saving a diagram writes each drawn entity and event into the
 * system, and the drawing only says where they sit. A drawn entity is known by its card and a drawn event by its row, so
 * a new name changes nothing that uses them.
 */
import type { FxField } from "./effect-fields.ts";
import type { FindField, TokenField } from "./made-built-in.ts";
import type { Bundle, Command } from "./interpreter.ts";
import { isShape } from "./area.ts";
import { isColor, type EffectField, type LightField } from "./light.ts";
import type { PartyField } from "./start-built-in.ts";
import type { LeadsField } from "./transitions.ts";
import { canBeOnMap, fieldsOf, lineage, onMap, POSITION, startingWith, startsInside } from "./kinds.ts";
import { eachOf, mapOf, oneOf, oneOfWords, partsIn } from "./maps.ts";
import { aThing, keyOf } from "./phrases.ts";
import { keptLibrary, type Library } from "./kept-library.ts";
import { PLATFORM } from "./platform.ts";

type FieldType = { kind: string; id?: string; name?: string; /** A map's. */ key?: string; value?: FieldType; match?: string; /** The entities it can be one of, or what a list is of. */ of?: string[] | FieldType };
/** A name's key, or the next one free: a field that was called this before still has it, whatever it's called now. */
const freeKey = (key: string | undefined, taken: (k: string) => boolean) => { let k = key; for (let i = 2; k && taken(k); i++) k = key! + i; return k; };
type Row = { id: string; was?: string; name: string; type: string; group: string; ref?: string; event?: string; comes?: Comes; lasts?: string; inUse?: true; grantor?: true; opens?: true; stopsArea?: true; light?: LightField; effect?: EffectField; leads?: LeadsField; ground?: true; cast?: true; party?: PartyField; token?: TokenField; find?: FindField; fx?: FxField; fieldType?: FieldType };
type Card = { id: string; name: string; kind: string; app?: string; kindOf?: string; onMap?: boolean; template?: boolean; stands?: Stands; values?: Record<string, unknown>; list?: string; publish?: { entity: string; event: string }; rows: Row[] };
type Field = { type: string; name?: string; row?: string; /** What it was read by, when it was two fields: what's kept under that is this one's until it's saved. */ was?: string; link?: true; many?: true; /** What it holds is in use: its actions are for whoever has it. */ inUse?: true; /** On an action: it's what granted it. */ grantor?: true; /** While it's yes, the line it's on a map as is open. */ opens?: true; /** What it says yes to stops the area of what has it, where a line on the map says yes to it too. */ stopsArea?: true; /** What a light on a level, or the level, has it for. */ light?: LightField; /** What an effect on a light has it for. */ effect?: EffectField; /** What a way to another level has it for. */ leads?: LeadsField; /** What it says yes to, the area it's on stops at its edge. */ ground?: true; /** The characters a world or a campaign has. */ cast?: true; /** Where a campaign's party starts: the level, or the area on it. */ party?: PartyField; /** What a creature is on a level by, and what that has: where it is and its picture; or who controls it. */ token?: TokenField; /** What something to find on a level is there by, and what it says. */ find?: FindField; /** What an effect, or a layer of one, has it for. */ fx?: FxField; /** In a map of things: the thing's field that has to be the key it's under. */ match?: string };
/** Which tokens on a map an entity is. */
type Stands = "characters" | "creatures" | "all" | "hazards" | "triggers";
type Comes = "declared" | "moved" | "second" | "completes" | "enters" | "leaves" | "inside" | "used" | "unused" | "encounter";
type Kind = { onMap?: true; /** Whether choosing one makes a copy, when that isn't as it is for what it's a kind of. */ template?: boolean; stands?: Stands; name?: string; /** The one this is a kind of. */ kindOf?: string; mine?: boolean; drawn?: true; fields?: Record<string, Field>; /** The actions it grants. */ grants?: string[]; /** As an action: what its fields are, unless they're asked for. */ values?: Record<string, unknown> };
type Event = { mine?: boolean; drawn?: true; on?: string; comes?: Comes; /** The action's field that says how many seconds it lasts at most. */ lasts?: string; phrase?: string; roles: Record<string, { kind: string; count: string }>; fields: Record<string, string>; say?: string };
type Domain = { kinds?: Record<string, Kind>; events?: Record<string, Event>; commands?: Record<string, Command> };
type Said = {
  /** An event in the system's words. */
  phrase: (event: string) => string;
  /** The conditions and filters that take a kind of thing, or that take it and read its field. */
  uses: (kind: string, field?: string) => string[];
};

const WORDS: Record<string, string> = { Number: "int", Text: "text", Boolean: "bool", "Dice formula": "diceFormula", Position: "position", Area: "area", Line: "line", Color: "color", Media: "media" };
const CANVAS = Object.fromEntries(Object.entries(WORDS).map(([a, b]) => [b, a]));
const plain = (s: string) => s.trim().toLowerCase();
const and = (xs: string[]) => [...new Set(xs)].join(" and ");

/** Whether it can be on a map, and which of a run's tokens or areas it is when it was said to be some. */
const map = (c: Card): Pick<Kind, "onMap" | "stands" | "template"> => ({ ...(canBeOnMap(c) ? { onMap: true as const, ...(c.stands ? { stands: c.stands } : {}) } : {}), ...(c.template === undefined ? {} : { template: c.template }) });
/** The system with the entities and events this drawing holds, and what stands in the way. */
export function withDrawnDomain(b: Bundle, cards: Card[], { phrase, uses }: Said, drawn?: Library): { bundle: Bundle; problems: string[] } {
  const out = structuredClone(b), problems: string[] = [], domain = out as unknown as Domain;
  const kinds = (domain.kinds ??= {}), events = (domain.events ??= {});
  const entities = cards.filter((c) => c.kind === "entity");
  const listOf = new Map(cards.flatMap((c) => (c.kind === "enum" && c.list ? [[c.id, c.list] as const] : [])));

  /** A field's chosen type in the system's own words. */
  const typed = (t?: FieldType, words = ""): string | undefined => {
    if (t?.kind === "map") { const of = typed(t.value), key = listOf.get(t.key!); return key && of && `map<${key},${of}>`; }
    if (t?.kind === "oneOf") return `oneOf<${(t.of as string[]).join(",")}>`;
    if (t?.kind === "list") { const of = typed(t.of as FieldType); return of && of + "[]"; }
    if (t?.kind === "condition") return "condition";
    return t?.kind === "enum" ? listOf.get(t.id!) : t?.kind === "entity" ? t.id : WORDS[t?.name ?? words];
  };

  for (const [id, k] of Object.entries(kinds)) if (k.drawn && !entities.some((c) => c.id === id)) {
    const users = uses(id);
    if (users.length) problems.push(`${k.name} is used by ${and(users)}, so it can't be removed.`);
    delete kinds[id];
  }
  const had = (b as unknown as Domain).kinds ?? {}, elsewhere = (row: string, of: string) => Object.keys(had).filter((k) => k !== of && lineage((x) => had[x]?.kindOf, k).includes(of)).flatMap((k) => Object.entries(had[k]!.fields ?? {})).find(([, f]) => f.row === row)?.[0];
  const names = new Set<string>();
  for (const c of entities) {
    const name = c.name.trim();
    if (!name) problems.push("An entity needs a name.");
    else if (names.has(plain(name))) problems.push(`There's already an entity called ${name}.`);
    names.add(plain(name));
    if (c.app === PLATFORM) continue; // the app's own: no rule takes one or makes one
    if (kinds[c.id] && !kinds[c.id]!.drawn) { // it came with the system
      if (c.kindOf) kinds[c.id]!.kindOf = c.kindOf; else delete kinds[c.id]!.kindOf;
      delete kinds[c.id]!.stands; delete kinds[c.id]!.onMap; delete kinds[c.id]!.template;
      Object.assign(kinds[c.id]!, map(c));
      continue;
    }
    const before = kinds[c.id]?.fields ?? {}, fields: Record<string, Field> = {}, own = c.rows.filter((x) => ["Fields", "Attributes", "Relationships"].includes(x.group));
    const kept = new Set(own.map((r) => Object.keys(before).find((k) => before[k]!.row === r.id) ?? elsewhere(r.id, c.id)));
    for (const r of own) {
      // A field keeps the key it's read by when its name changes, or when what it was in is a kind of what it's in now.
      const same = own.some((x) => x !== r && plain(x.name) === plain(r.name)), its = Object.keys(before).find((k) => before[k]!.row === r.id) ?? elsewhere(r.id, c.id);
      const key = same || (its && !fields[its]) ? its ?? keyOf(r.name) : freeKey(its ?? keyOf(r.name), (k) => kept.has(k) || !!fields[k]);
      if (!key) { problems.push(`${name}: a field's name needs letters.`); continue; }
      if (fields[key]) { problems.push(`${name} already has ${r.name}.`); continue; }
      const t = r.fieldType, link = r.group === "Relationships";
      const type = link ? r.ref : typed(t, r.type);
      const was = r.was ? Object.keys(before).find((k) => before[k]!.row === r.was) ?? before[key]?.was : undefined;
      fields[key] = { type: type ?? "any", name: r.name, row: r.id, ...(was ? { was } : {}), ...(r.inUse ? { inUse: true } : {}), ...(r.grantor ? { grantor: true } : {}), ...(r.opens ? { opens: true } : {}), ...(r.stopsArea ? { stopsArea: true } : {}), ...(r.light ? { light: r.light } : {}), ...(r.effect ? { effect: r.effect } : {}), ...(r.leads ? { leads: r.leads } : {}), ...(r.ground ? { ground: true } : {}), ...(r.cast ? { cast: true } : {}), ...(r.party ? { party: r.party } : {}), ...(r.token ? { token: r.token } : {}), ...(r.find ? { find: r.find } : {}), ...(r.fx ? { fx: r.fx } : {}), ...(link && type ? { link: true } : {}), ...(link && r.type.endsWith("[]") ? { many: true } : {}) };
    }
    const grants = c.rows.flatMap((r) => (r.group === "Grants" && r.ref ? [r.ref] : []));
    kinds[c.id] = { name, mine: true, drawn: true, ...(grants.length ? { grants } : {}), ...(c.kindOf ? { kindOf: c.kindOf } : {}), ...map(c), fields };
  }
  for (const [i, c] of entities.entries()) {
    const same = c.stands && entities.slice(0, i).find((x) => x.stands === c.stands);
    if (same) problems.push(`${same.name} and ${c.name} can't both be the same tokens on the map.`);
  }
  /** One of an enum's values as its list has it, by its row. A value just typed has the capitals it was typed with; its list doesn't. */
  const word = (list: Card | undefined, row: unknown): string | undefined => {
    const name = list?.rows.find((x) => x.id === row)?.name, all = (out as unknown as { lists?: Record<string, { values?: unknown[] }> }).lists?.[list?.list ?? ""]?.values;
    return name === undefined ? undefined : (Array.isArray(all) ? all : []).map(String).find((x) => plain(x) === plain(name)) ?? name;
  };
  // What the system comes with is there to start with too, just as it is.
  const kept = keptLibrary(out, drawn ?? { things: [], media: [] }, cards);
  if (drawn) (out as { library?: unknown }).library = kept; else delete (out as { library?: unknown }).library;
  const library = new Map(kept.things.map((t) => [t.id, t])), plainOf = (values: Record<string, unknown>) => Object.fromEntries(Object.entries(values).filter(([, v]) => ["string", "number", "boolean"].includes(typeof v)));
  // What an entity's fields start as, by the word each field is read by. One of another type than its field is now isn't kept.
  for (const c of entities) if (kinds[c.id]?.drawn) {
    const fields = Object.entries(fieldsOf(kinds, c.id)), values: Record<string, unknown> = {};
    for (const [row, v] of Object.entries(c.values ?? {})) {
      const [key, f] = fields.find(([, x]) => x.row === row || row.startsWith(x.row + "/")) ?? [], map = mapOf(f?.type ?? ""), each = eachOf(f?.type ?? "");
      // An area starts with a shape and sizes, each said for itself.
      if (key && f?.type === "area") {
        const part = row.slice(f.row!.length + 1);
        if (part === "shape" ? isShape(v) : ["length", "width", "radius"].includes(part) && typeof v === "number" && v > 0) values[key] = { ...(values[key] as object | undefined), [part]: v };
        continue;
      }
      if (!key || !f || (row !== f.row) !== !!(map || each)) continue;
      const type = map ? map.value : each ?? f.type, list = cards.find((x) => x.list && x.list === type), choices = oneOf(type) ?? [type];
      const is = list ? word(list, v) : typeof v === "string" && kinds[v] && lineage((x) => kinds[x]?.kindOf, v).some((x) => choices.includes(x)) ? { $start: v }
        : typeof v === "string" && library.has(v) && lineage((x) => kinds[x]?.kindOf, library.get(v)!.is).some((x) => choices.includes(x)) ? { $thing: v, has: { $is: library.get(v)!.is, ...plainOf(library.get(v)!.values) } }
        : typeof v === ({ int: "number", bool: "boolean", text: "string", diceFormula: "string", color: "string" } as Record<string, string>)[type] && (type !== "color" || isColor(v)) ? v : undefined;
      if (is === undefined) continue;
      if (each) { values[key] = { ...(values[key] as object | undefined), [row.slice(f.row!.length + 1)]: is }; continue; } // the first, the second…
      if (!map) { values[key] = is; continue; }
      const under = word(cards.find((x) => x.list === map.key), row.slice(f.row!.length + 1));
      if (under !== undefined) values[key] = { ...(values[key] as object | undefined), [under]: is };
    }
    if (Object.keys(values).length) kinds[c.id]!.values = values;
  }
  // What's read of an entity has to stay, its own or what comes from what it's a kind of.
  const was = (b as unknown as Domain).kinds ?? {};
  for (const [id, k] of Object.entries(kinds)) for (const [gone, field] of Object.entries(was[id] ? { ...fieldsOf(was, id), ...(onMap(was, id) ? { [POSITION]: { type: "position", name: "position" } } : {}) } : {})) {
    if (fieldsOf(kinds, id)[gone] || (gone === POSITION && onMap(kinds, id))) continue;
    const users = uses(id, gone), from = lineage((x) => was[x]?.kindOf, id).find((x) => was[x]?.fields?.[gone]) ?? id, owner = kinds[from]?.name ?? was[from]?.name;
    if (!users.length) continue;
    problems.push(from === id ? `${k.name}'s ${field.name} is used by ${and(users)}, so it can't be removed.`
      : kinds[from]?.fields?.[gone] ? `${k.name} has to stay a kind of ${owner}: ${and(users)} reads its ${field.name}.`
      : `${owner}'s ${field.name} is used by ${and(users)} through ${k.name}, so it can't be removed.`);
  }
  // The matching field by the key it's read by, now that every entity has its fields.
  for (const c of entities) for (const r of c.rows) {
    const t = r.fieldType, field = kinds[c.id]?.drawn && t?.kind === "map" && t.match ? Object.values(kinds[c.id]!.fields!).find((f) => f.row === r.id) : undefined;
    if (!field) continue;
    const held = fieldsOf(kinds, t!.value!.id!), named = entities.flatMap((x) => x.rows).find((x) => x.id === t!.match)?.name ?? "";
    field.match = Object.keys(held).find((k) => held[k]!.row === t!.match) ?? keyOf(named);
  }

  // What an entity starts with has to be able to be there, and to end somewhere.
  for (const c of entities) if (kinds[c.id]?.drawn && kinds[c.id]!.values) {
    if (startsInside(kinds, c.id)) { problems.push(`${kinds[c.id]!.name} can't start with something that starts with ${aThing(kinds[c.id]!.name ?? c.name)}.`); continue; }
    for (const [key, f] of Object.entries(fieldsOf(kinds, c.id))) if (f.match) for (const [under, held] of Object.entries((kinds[c.id]!.values![key] ?? {}) as Record<string, { $start?: string }>)) {
      const is = held.$start && startingWith(kinds, held.$start)[f.match];
      if (held.$start && is !== under) problems.push(`${kinds[c.id]!.name}'s ${f.name} starts with ${aThing(kinds[held.$start]!.name ?? "")} under ${under}, but its ${fieldsOf(kinds, held.$start)[f.match]?.name ?? f.match} starts as ${is ?? "nothing"}.`);
    }
  }

  /** What a word names: a drawn entity or enum, one that came with the system, or a plain type. */
  const typeOf = (word: string): string | undefined => {
    const choices = oneOfWords(word)?.map(typeOf);
    if (choices) return choices.length > 1 && choices.every((c) => c && (c in kinds || c === "position")) ? `oneOf<${choices.join(",")}>` : undefined;
    const many = word.endsWith("[]"), w = plain(many ? word.slice(0, -2) : word);
    const named = (same: (name: string) => boolean) => cards.find((c) => (c.kind === "entity" || c.list) && same(c.name)), exact = many ? word.slice(0, -2) : word;
    // As it's written first, so an entity called "Dice Formula" isn't taken for the plain type.
    const card = named((n) => n === exact) ?? (WORDS[exact] ? undefined : named((n) => plain(n) === w));
    const id = card ? card.list ?? card.id : Object.entries(kinds).find(([k, x]) => plain(x.name ?? k) === w)?.[0] ?? Object.entries(WORDS).find(([x]) => plain(x) === w)?.[1];
    return id && (many ? `list<${id}>` : id);
  };
  const rows = new Map(entities.flatMap((c) => c.rows.filter((r) => r.group === "Publishes").map((r) => [r.id, { c, r }] as const)));
  const asked = cards.flatMap((c) => [...(c.publish ? [{ rule: "a Publish event step", event: c.publish.event }] : []),
    ...c.rows.filter((r) => r.group === "Handles" && r.event).map((r) => ({ rule: r.name, event: r.event! }))]);
  for (const [id, e] of Object.entries(events)) if (e.drawn && !rows.has(id)) {
    const users = asked.filter((x) => x.event === id).map((x) => x.rule);
    if (users.length) problems.push(`“${e.phrase}” is used by ${and(users)}, so it can't be removed.`);
    delete events[id];
  }
  for (const [id, { c, r }] of rows) {
    // An event that came with the system is known by its words.
    if (!events[id] && Object.keys(events).some((n) => !events[n]!.drawn && phrase(n) === r.name)) continue;
    const parts = partsIn(r.type).map((p) => ({ name: p.name, key: keyOf(p.name), is: typeOf(p.type) }));
    if (!r.name.trim()) problems.push(`${c.name}: an event needs a name.`);
    const twice = parts.find((p, i) => p.key && parts.findIndex((q) => q.key === p.key) !== i);
    if (twice) problems.push(`“${r.name}” carries ${twice.name} twice.`);
    // Until everything it carries is something the system has, it stays only a drawing.
    if (parts.some((p) => !p.key || !p.is)) { delete events[id]; continue; }
    const lasts = r.lasts && Object.entries(fieldsOf(kinds, c.id)).find(([, f]) => f.row === r.lasts && f.type === "int")?.[0];
    events[id] = {
      mine: true, drawn: true, on: c.id, ...(r.comes ? { comes: r.comes } : {}), ...(lasts ? { lasts } : {}), phrase: r.name.trim(), say: r.name.trim() + ".",
      roles: Object.fromEntries(parts.filter((p) => p.is! in kinds).map((p) => [p.key, { kind: p.is!, count: "one" }])),
      fields: Object.fromEntries(parts.filter((p) => !(p.is! in kinds)).map((p) => [p.key, p.is!])),
    };
  }
  // A command is known by its row too. One that carries something the system doesn't have yet stays only a drawing.
  const commands: Record<string, Command> = {};
  for (const c of entities) if (c.app !== PLATFORM) for (const r of c.rows) if (r.group === "Commands") { // the app does what Platform's say
    const parts = partsIn(r.type).map((p) => ({ name: p.name, key: keyOf(p.name), is: typeOf(p.type) }));
    if (!r.name.trim()) problems.push(`${c.name}: a command needs a name.`);
    const twice = parts.find((p, i) => p.key && parts.findIndex((q) => q.key === p.key) !== i);
    if (twice) problems.push(`“${r.name}” carries ${twice.name} twice.`);
    if (parts.some((p) => !p.key || !p.is)) continue;
    commands[r.id] = { on: c.id, name: r.name.trim(), order: parts.map((p) => p.key), roles: Object.fromEntries(parts.filter((p) => p.is! in kinds).map((p) => [p.key, { kind: p.is!, count: "one" }])), fields: Object.fromEntries(parts.filter((p) => !(p.is! in kinds)).map((p) => [p.key, p.is!])) };
  }
  if (Object.keys(commands).length) domain.commands = commands; else delete domain.commands;
  return { bundle: out, problems };
}

/** The drawing with each drawn entity named and typed as the system has it now. */
export function drawDomain<D extends { cards: { id: string; name: string; kind: string; list?: string; rows: { id: string; name: string; type: string }[] }[] }>(b: Bundle, diagram: D): D {
  const kinds = (b as unknown as Domain).kinds ?? {}, enums = new Map(diagram.cards.flatMap((c) => (c.list ? [[c.list, c.name] as const] : [])));
  const word = (type: string): string | undefined => { const m = mapOf(type), key = m && word(m.key), of = m && word(m.value), each = eachOf(type), one = each && word(each); return each ? one && `List of ${one}` : type === "condition" ? "Condition" : m ? key && of && `Map of ${key} to ${of}` : oneOf(type) ? "One of " + oneOf(type)!.map((id) => kinds[id]?.name ?? id).join(", ") : CANVAS[type] ?? enums.get(type) ?? kinds[type]?.name; };
  return { ...diagram, cards: diagram.cards.map((c) => {
    const k = c.kind === "entity" ? kinds[c.id] : undefined;
    if (!k?.drawn) return c;
    return { ...c, name: k.name ?? c.name, rows: c.rows.map((r) => {
      const f = Object.values(k.fields ?? {}).find((x) => x.row === r.id);
      const type = f && word(f.type);
      return f ? { ...r, name: f.name ?? r.name, type: type ? type + (f.many ? "[]" : "") : r.type } : r;
    }) };
  }) };
}
