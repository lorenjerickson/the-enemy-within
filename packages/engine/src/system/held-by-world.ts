/**
 * What a world holds: the system's World entity says, by the fields drawn on it that are lists of the designer's own
 * entities. A GM makes one from what its entity starts as and fills in its fields. Each is kept by the keys its fields are
 * read by, so a field can be renamed; what no longer fits the system isn't used.
 *
 * A thing is made where it lives (Loren, 2026-12-29): in one of World's lists, or in a field of another thing that holds
 * its entity. Either way it's one of the world's things, and any field that holds its entity can have it: that very thing,
 * not a copy. One made in a field goes in World's list of its entity when there is one; otherwise it's in none (`LIVES`),
 * and is the world's for as long as something has it.
 * A field that holds a condition has one of the system's, or one drawn for that thing alone, and what it's given is picked
 * the same way. A Media field is too, from the world's media library. World's other fields are filled in the same way too,
 * for the world itself.
 * A campaign has what its Campaign entity says as well, beside its copy of what the world holds, and in the same way (Loren,
 * 2026-12-30): `inCampaign` is the system as a campaign sees it.
 */
import { isDice } from "../dice.ts";
import { fieldsOf, lineage } from "./kinds.ts";
import { callIt, named } from "./live.ts";
import { goes } from "./lives-in.ts";
import { holdsIn, badField, eachOf, mapOf, oneOf } from "./maps.ts";
import { areaProblem, forRules, isArea, sizesOf, type RulesArea } from "./area.ts";
import { isColor, LIGHT_FROM_TO, type Does, type EffectField, type LightField } from "./light.ts";
import { KIND_DOES } from "./lights-built-in.ts";
import { type Line, lineForRules, lineProblem } from "./line.ts";
import { placeable, startsAs, type Thing } from "./on-the-map.ts";
import { asWords, nice } from "./phrases.ts";
import type { FindField, TokenField } from "./made-built-in.ts";
import { FX_FROM_TO, type FxField } from "./effect-fields.ts";
import type { PartyField } from "./start-built-in.ts";
import { FIND_KINDS, type FindKind, modifiable } from "./finds-built-in.ts";
import type { LeadsField } from "./transitions.ts";
import { isCondition, known, SELF, type Asked, type HeldCondition } from "./held-conditions.ts";
import { type Structure, STRUCTURE_KINDS } from "./structures-built-in.ts";
import { type BuiltIn, type PlaceField, builtIn, isBuiltIn, isMade, isPlace, placeField } from "./platform.ts";

type Plain = string | number | boolean;
/** What's in a field: one value, a list of them, one under each key, or nothing. */
export type Filled = Plain | null | HeldCondition | (Plain | null)[] | { [key: string]: Plain | null };
/**
 * A field to fill in. `many`: a list of them; `keys`: one for each of these; `type` null: it can't be filled in here.
 * `holds`: what it holds, when that isn't a plain value. A `pick` is the id of one of the world's things: `of` says
 * which entities it can be, and `from` which of World's lists have some.
 */
export type Blank = {
  key: string; label: string; type: "number" | "text" | "yes-no" | "dice" | "choice" | "pick" | "media" | "condition" | "position" | "area" | "line" | "color" | null; choices: string[]; many: boolean; keys: string[] | null; starts: Exclude<Filled, HeldCondition>; holds: string;
  of: string[]; from: { key: string; label: string }[];
  /** One of the app's own, that the app gives it: which. */
  app?: BuiltIn;
  /** What the engine reads this for, on a location or a level; `placed`: what a level has that has a position, an area or a line on it. */
  place?: PlaceField | "placed";
  /** While it's yes, the line this is on a map as is open. */
  opens?: true;
  /** On a door or a window: whether it can be opened at all, or whether it's locked. */
  shuts?: "openable" | "locked";
  /** A field with a yes or no for each value of an enum: which enum, and whether it says what stops the area of what has it. */
  keyed?: string; stopsArea?: true; /** Its area stops what this says yes to, at its edge. */ ground?: true;
  /** What stops this area besides what its thing says does: a light is stopped by what stops light. Each is an enum and one of its values. */
  stoppedBy?: string[];
  /** What a light on a level, or the level, has it for. */
  light?: LightField;
  /** What an effect on a light has it for. */
  effect?: EffectField;
  /** What a way to another level has it for. */
  leads?: LeadsField;
  /** On Campaign: the level its party starts on, or the area on it. */
  party?: PartyField;
  /** What a creature is on a level by; on that, where it is and its picture; and on a character, who controls it. */
  token?: Exclude<TokenField, "from">;
  /** What a placement has for what's there and where; what that has for how much it is, of what, and what's said about it; and what that has for whom. */
  find?: Exclude<FindField, "from">;
  /** What an effect, or a layer of one, has it for. */
  fx?: FxField;
  /** On a grant's target: what a modifier can change of a character's. */
  targets?: Target[];
};
/** A kind of thing a modifier can change, as Modifier Type has it. `which`: those every character has, each by the field it's in and its key there. `later`: a character can have others, that nobody knows until then. */
export type Target = { type: string; which: { value: string; label: string }[]; later: boolean };
/** One of World's lists, and the entities that can go in it. */
export type WorldList = { key: string; label: string; /** The field it is, of World or of Campaign. */ field: string; of: Own; /** It's the characters every world and campaign has. */ characters?: true; can: { id: string; name: string; /** It can be put on a map. */ onMap: boolean; /** Which of what's built on a level it is, or is a kind of. */ structure?: Structure; /** It's a danger on a level, or what sets one off. */ danger?: "hazard" | "trigger"; /** What it is to find on a level. */ find?: FindKind; /** What it does to a light that has it. */ does?: Does; /** Only its kinds do anything, so one is made of those. */ general?: true }[] };
/** One of the things in it, as it's kept. */
export type Held = { id: string; in: string; is: string; values: Record<string, unknown> };

type System = { kinds?: Record<string, { name?: string; kindOf?: string; drawn?: boolean; fields?: Record<string, { type: string; name?: string; row?: string; many?: true }> }>; lists?: Record<string, { name?: string; values?: unknown }>; diagram?: { cards: { id: string; app?: string; list?: string; rows?: { id: string; name?: string; app?: true }[] }[] } };
const TYPES: Record<string, Blank["type"]> = { int: "number", text: "text", bool: "yes-no", diceFormula: "dice", media: "media", condition: "condition", position: "position", area: "area", line: "line", color: "color" };
/** What's in the world's media library, among what the world holds: what a Media field is picked from. */
export const LIBRARY = "media";
export const inLibrary = (id: string, name = ""): Held => ({ id, in: LIBRARY, is: LIBRARY, values: { name } });
/** Where what's filled in for World itself is, among what the world holds: it's in none of World's lists. */
export const WORLDS_OWN = "world";
/** And for the campaign itself. */
export const CAMPAIGNS_OWN = "campaign";
export type Own = typeof WORLDS_OWN | typeof CAMPAIGNS_OWN;
export const isOwn = (h: { in: string }): boolean => h.in === WORLDS_OWN || h.in === CAMPAIGNS_OWN;
/** Where one is that was made in another's field, and that World has no list for. */
export const LIVES = "*";
/** Whether what's in a field is something the world has, picked by its id. */
export const isPicked = (b: { type: Blank["type"] }) => b.type === "pick" || b.type === "media";
const called = (f: { name?: string }, key: string) => nice(f.name?.trim() || asWords(key));

/** The entities every system has because the app has them: what's one of those isn't the world's to hold. Those the GM makes are. */
const appsOwn = (b: System) => new Set((b.diagram?.cards ?? []).filter((c) => isBuiltIn(c) && !isMade(c)).map((c) => c.id));
const isKindOf = (b: System, k: string, of: string) => lineage((x) => b.kinds?.[x]?.kindOf, k).includes(of);
/** Whether a field has things in it: one, or some in its list or map. */
const hasThings = (v: unknown): boolean => !!v && typeof v === "object" && ("$is" in v || Object.values(v).some((x) => x && typeof x === "object" && "$is" in x));

/** A Map Structure with nowhere to be on a level: only its kinds are anywhere. */
const isBare = (b: System, id: string) => b.diagram?.cards.find((c) => c.id === id)?.app === "mapStructure" && !Object.values(fieldsOf(b.kinds ?? {}, id)).some((f) => ["position", "area", "line"].includes(f.type));
const campaigns = new WeakMap<object, object>();
/** The system as a campaign sees it: Campaign's lists and fields are there to fill in too. */
export function inCampaign<B extends object>(bundle: B): B {
  if (!campaigns.has(bundle)) campaigns.set(bundle, { ...bundle, inCampaign: true });
  return campaigns.get(bundle) as B;
}
const whose = (bundle: object): Own[] => ((bundle as { inCampaign?: true }).inCampaign ? [CAMPAIGNS_OWN, WORLDS_OWN] : [WORLDS_OWN]);
const canBe = (bundle: object, id: string, name?: string) => {
  const b = bundle as System, does = doesTo(bundle, id), apps = lineage((x) => b.kinds?.[x]?.kindOf, id).map((k) => b.diagram?.cards.find((c) => c.id === k)?.app);
  const structure = apps.find((is): is is Structure => STRUCTURE_KINDS.includes(is as Structure)), danger = apps.find((is): is is "hazard" | "trigger" => is === "hazard" || is === "trigger"), find = apps.find((is): is is FindKind => FIND_KINDS.includes(is as FindKind));
  return { id, name: name ?? id, onMap: placeable(bundle, id), ...(does ? { does } : {}), ...(structure ? { structure } : {}), ...(danger ? { danger } : {}), ...(find ? { find } : {}), ...(["lightEffect", "effect"].includes(b.diagram?.cards.find((c) => c.id === id)?.app ?? "") || isBare(b, id) ? { general: true as const } : {}) };
};
/** The lists World has of the designer's own entities, in the order they're drawn; in a campaign, Campaign's first. */
export const worldLists = (bundle: object): WorldList[] => whose(bundle).flatMap((own) => listsOf(bundle, own));
function listsOf(bundle: object, own: Own): WorldList[] {
  const b = bundle as System, kinds = b.kinds ?? {}, world = builtIn(b.diagram, own)?.id;
  const app = appsOwn(b);
  if (!world || !kinds[world]) return [];
  return Object.entries(fieldsOf(kinds, world)).flatMap(([key, f]) => {
    const each = eachOf(holdsIn(f)), of = each === undefined ? [] : (oneOf(each) ?? [each]).filter((id) => kinds[id] && !app.has(id));
    const can = [...new Set([...of, ...Object.keys(kinds).filter((k) => of.some((o) => isKindOf(b, k, o)))])];
    // World and Campaign can each have a list by the same name.
    return can.length ? [{ key: own === WORLDS_OWN ? key : `${own}:${key}`, field: key, of: own, ...((f as { cast?: true }).cast ? { characters: true as const } : {}), label: called(f, key), can: can.map((id) => canBe(bundle, id, kinds[id]!.name)) }] : [];
  });
}

/** World itself, or Campaign, with its own fields to fill in: not its name or what else the app fills in, and not its lists, which have pages of their own. */
export function worldsOwn(bundle: object, own: Own = WORLDS_OWN): { id: string; name: string; blanks: Blank[] } | undefined {
  const b = bundle as System, world = builtIn(b.diagram, own), kind = world && b.kinds?.[world.id];
  if (!world || !kind) return undefined;
  const not = new Set(["name", ...world.fills, ...listsOf(bundle, own).map((l) => l.field)]);
  return { id: world.id, name: kind.name ?? (own === WORLDS_OWN ? "World" : "Campaign"), blanks: blanksOf(bundle, world.id).filter((x) => !not.has(x.key)) };
}

/** What an effect does to the light that has it, when it's a kind of one the engine knows. */
export const doesTo = (bundle: object, entity: string): Does | undefined => { const b = bundle as System; for (const k of lineage((x) => b.kinds?.[x]?.kindOf, entity)) { const does = KIND_DOES[b.diagram?.cards.find((c) => c.id === k)?.app ?? ""]; if (does) return does; } return undefined; };
/** The rows the engine reads of Location and Level, and for what. */
const placeRows = (b: System) => new Map((b.diagram?.cards ?? []).filter(isPlace).flatMap((c) => (c.rows ?? []).flatMap((r): [string, PlaceField][] => { const is = placeField(c, r as never); return is ? [[r.id, is]] : []; })));

/** The rows of a door and a window that say whether it can be opened and whether it's locked. */
const shutRows = (b: System) => new Map((b.diagram?.cards ?? []).filter((c) => c.app === "door" || c.app === "window").flatMap((c) => (c.rows ?? []).flatMap((r): [string, "openable" | "locked"][] => { const is = r.name?.trim().toLowerCase(); return r.app && (is === "openable" || is === "locked") ? [[r.id, is]] : []; })));

/** What stops light, as a line on a map says it. */
function lightIs(b: System): string[] {
  const list = b.diagram?.cards.find((c) => c.app === "blockingType")?.list, all = list && b.lists?.[list]?.values;
  return (Array.isArray(all) ? all : []).map(String).filter((v) => v.toLowerCase() === "light").map((v) => `${list}/${v}`);
}
/** What there is to fill in for one of these, each with what it starts as. */
export function blanksOf(bundle: object, entity: string): Blank[] {
  const b = bundle as System, kinds = b.kinds ?? {}, starts = startsAs(bundle, entity), blank = blanksIn(bundle), places = placeRows(b), shuts = shutRows(b), level = builtIn(b.diagram as never, "level")?.id, isLevel = !!level && isKindOf(b, entity, level), light = builtIn(b.diagram as never, "light")?.id, stops = light && isKindOf(b, entity, light) ? lightIs(b) : [];
  const hasSpot = (id: string) => Object.values(fieldsOf(kinds, id)).some((f) => ["position", "area", "line"].includes(f.type) || (f as { token?: TokenField }).token === "token");
  return Object.entries(fieldsOf(kinds, entity)).map(([key, f]) => {
    const x = blank(key, called(f, key), holdsIn(f), starts[key]), place = f.row ? places.get(f.row) : undefined;
    return { ...x, ...((f as { opens?: true }).opens && x.type === "yes-no" ? { opens: true as const } : {}), ...(f.row && shuts.has(f.row) && x.type === "yes-no" ? { shuts: shuts.get(f.row)! } : {}), ...((f as { light?: LightField }).light && !x.many && !x.keys && (f as { light?: LightField }).light === "on" ? (x.type === "yes-no" ? { light: "on" as const } : {}) : (f as { light?: LightField }).light && !x.many && !x.keys && ["number", "color"].includes(x.type!) ? { light: (f as { light?: LightField }).light } : {}), ...((f as { effect?: EffectField }).effect ? { effect: (f as { effect?: EffectField }).effect } : {}), ...((f as { leads?: LeadsField }).leads ? { leads: (f as { leads?: LeadsField }).leads } : {}), ...((f as { party?: PartyField }).party ? { party: (f as { party?: PartyField }).party } : {}), ...((f as { token?: Blank["token"] }).token ? { token: (f as { token?: Blank["token"] }).token } : {}), ...((f as { find?: Blank["find"] }).find ? { find: (f as { find?: Blank["find"] }).find } : {}), ...((f as { fx?: FxField }).fx ? { fx: (f as { fx?: FxField }).fx } : {}), ...(x.type === "yes-no" && x.keys ? { keyed: mapOf(holdsIn(f))!.key, ...((f as { stopsArea?: true }).stopsArea ? { stopsArea: true as const } : {}), ...((f as { ground?: true }).ground ? { ground: true as const } : {}) } : {}), ...(x.type === "area" && stops.length ? { stoppedBy: stops } : {}), ...(place ? { place } : isLevel && x.type === "pick" && x.of.some(hasSpot) ? { place: "placed" as const } : {}), ...((f as { find?: FindField }).find === "target" ? { targets: targetsIn(bundle) } : {}) };
  });
}
/** What each field that was once two was read by before, by what it is now. */
export const wasIn = (bundle: object, entity: string): [key: string, was: string][] => { const all = fieldsOf((bundle as System).kinds ?? {}, entity); return Object.entries(all).flatMap(([key, f]): [string, string][] => { const was = (f as { was?: string }).was; return was && !all[was] ? [[key, was]] : []; }); };
/** One of the world's things, with what was kept under the other of two fields that are one now: that's the one the engine used, and it's gone once this is saved. */
export function asNow<H extends Held>(bundle: object, h: H): H {
  const were = wasIn(bundle, h.is).filter(([key, was]) => was in h.values || key in h.values);
  if (!were.length) return h;
  const values = { ...h.values };
  for (const [key, was] of were) { if (values[was] != null) values[key] = values[was]; delete values[was]; }
  return { ...h, values };
}
/** What a modifier can change of whoever's granted it: of what can have modifiers, what a character has. */
export function targetsIn(bundle: object): Target[] {
  const b = bundle as System, kinds = b.kinds ?? {}, cards = (b.diagram?.cards ?? []) as unknown as (Parameters<typeof modifiable>[0][number] & { app?: string })[], modifier = cards.find((c) => c.app === "modifier")?.id, character = cards.find((c) => c.app === "character")?.id;
  if (!modifier || !character) return [];
  const listed = new Set(worldLists(bundle).flatMap((l) => l.can.map((c) => c.id))), fields = Object.entries(fieldsOf(kinds, character));
  return modifiable(cards, modifier).flatMap(({ id, called: type }): Target[] => {
    let later = false;
    const which = fields.flatMap(([key, f]) => {
      const is = holdsIn(f), map = mapOf(is), one = map?.value ?? eachOf(is) ?? is, keys = map && b.lists?.[map.key]?.values, of = (oneOf(one) ?? [one]).filter((x) => kinds[x] && (isKindOf(b, x, id) || isKindOf(b, id, x)));
      if (!of.length) return [];
      // One that's made in the field is always there. One that's chosen from what the world has could be any, or none.
      if (one !== id || listed.has(id) || eachOf(is) !== undefined || (map && !Array.isArray(keys))) { later = true; return []; }
      return map ? (keys as unknown[]).map((k) => ({ value: `${key}/${String(k)}`, label: nice(asWords(String(k))), in: called(f, key) })) : [{ value: key, label: called(f, key), in: "" }];
    }), twice = (label: string) => which.filter((w) => w.label === label).length > 1;
    return which.length || later ? [{ type, which: which.map((w) => ({ value: w.value, label: w.in && twice(w.label) ? `${w.label} (${w.in})` : w.label })), later }] : [];
  });
}
/** Where something is on a level by its token: the field it has that in, what that can be, and which of its fields says where. */
export function tokenIn(bundle: object, entity: string): { key: string; is: string; position: string } | undefined {
  const b = blanksOf(bundle, entity).find((x) => x.token === "token"), is = b?.of[0], position = is && blanksOf(bundle, is).find((x) => x.token === "position")?.key;
  return b && is && position ? { key: b.key, is, position } : undefined;
}
/** What puts something to find on a level of this entity: in which of its fields, what that's one of, which of that one's fields say what and where, and what it can be. */
export function placementIn(bundle: object, level: string): { key: string; is: string; thing: string; position: string; of: string[] } | undefined {
  return blanksOf(bundle, level).filter((b) => b.place === "placed" && b.many).flatMap((b) => b.of.flatMap((is) => { const its = blanksOf(bundle, is), thing = its.find((x) => x.find === "thing"), position = its.find((x) => x.find === "position"); return thing && position ? [{ key: b.key, is, thing: thing.key, position: position.key, of: thing.of }] : []; }))[0];
}
/** What a discovery of this entity grants: in which of its fields, what that's one of, which of that one's fields say what and to whom, and what it can be. */
export function grantsIn(bundle: object, discovery: string): { key: string; is: string; thing: string; recipient: string; of: string[] } | undefined {
  const b = blanksOf(bundle, discovery).find((x) => x.find === "grants"), is = b?.of[0], its = is ? blanksOf(bundle, is) : [], thing = its.find((x) => x.find === "granted"), recipient = its.find((x) => x.find === "recipient");
  return b && is && thing && recipient ? { key: b.key, is, thing: thing.key, recipient: recipient.key, of: thing.of } : undefined;
}
/** What an input of a condition is given, by its type: a value, one of World's things, or one of the app's own that the app gives it. */
export function inputBlank(bundle: object, i: { id: string; name: string; type: string }): Blank {
  const b = bundle as System, app = (["user", "system", "world", "campaign", "run"] as const).find((is) => builtIn(b.diagram as never, is)?.id === i.type), blank = blanksIn(bundle)(i.id, nice(i.name), i.type, undefined);
  // One value each: a list or a map has nowhere to be given from yet, and a condition isn't given another.
  return app && ["world", "campaign", "run"].includes(app) ? { ...blank, app } : blank.many || blank.keys || ["condition", "position", "area", "line"].includes(blank.type!) ? { ...blank, type: null } : blank;
}
/** How to fill in something of any type. */
function blanksIn(bundle: object) {
  const b = bundle as System, kinds = b.kinds ?? {};
  const values = (id: string) => { const v = b.lists?.[id]?.values; return Array.isArray(v) ? v.map(String) : undefined; };
  const lists = worldLists(bundle), app = appsOwn(b);
  const word = (t: string): string => (oneOf(t) ?? [t]).map((x) => kinds[x]?.name ?? b.lists?.[x]?.name ?? ({ position: "Position", area: "Area", line: "Line", color: "Color", media: "Media", condition: "Condition" } as Record<string, string>)[x] ?? "something").join(" or ");
  return (key: string, label: string, is: string, starts: unknown): Blank => {
    const map = mapOf(is), each = eachOf(is), one = map?.value ?? each ?? is, choices = values(one), keys = map ? values(map.key) : undefined;
    // One of the designer's own entities is picked from what the world has of it, or of a kind of it.
    const own = (oneOf(one) ?? [one]).filter((id) => kinds[id] && !app.has(id)), of = Object.keys(kinds).filter((k) => !app.has(k) && own.some((o) => isKindOf(b, k, o)));
    const from = lists.filter((l) => l.can.some((c) => of.includes(c.id))).map((l) => ({ key: l.key, label: l.label }));
    const type = (map && !keys) || (["condition", "position", "area", "line"].includes(one) && (map || each)) ? null : choices ? "choice" : TYPES[one] ?? (own.length ? "pick" : null);
    const blank: Blank = { key, label, type, choices: choices ?? [], many: each !== undefined, keys: keys ?? null, starts: null, holds: type && type !== "pick" ? "" : word(one),
      of, from };
    if (type === "media") return { ...blank, of: [LIBRARY], from: [{ key: LIBRARY, label: "Media" }] };
    // What the system comes with is there to start with. What would be made anew isn't: a world has only what was put in it.
    if (type === "pick") { const its = (v: unknown) => (v && typeof v === "object" && "$thing" in v ? String(v.$thing) : null), all = starts && typeof starts === "object" ? starts : undefined; return { ...blank, starts: !all ? null : Array.isArray(all) ? all.flatMap((x) => its(x) ?? []) : "$is" in all ? its(all) : Object.fromEntries(Object.entries(all).map(([k, x]) => [k, its(x)])) }; }
    if (type === "condition") return blank;
    // As it's filled in: it starts with a shape and sizes, and nowhere.
    if (type === "area") { const a = starts as RulesArea | undefined; return { ...blank, starts: isArea(a) ? { shape: a!.shape, ...Object.fromEntries(sizesOf(a!.shape).map((k) => [k, a![k] ?? null])), x: null, y: null, facing: 0 } : null }; }
    return { ...blank, starts: type && !problemOf(blank, starts) ? (starts as Blank["starts"]) ?? null : null };
  };
}

/** Where something is on its level, as it's filled in. */
const isSpot = (v: unknown): v is { x: number; y: number } => !!v && typeof v === "object" && Object.keys(v).length === 2 && Number.isFinite((v as { x?: unknown }).x) && Number.isFinite((v as { y?: unknown }).y);
const says: Record<NonNullable<Blank["type"]>, string> = { number: "a number", text: "text", "yes-no": "yes or no", dice: "a dice formula, like 2d6 + 1", choice: "one of its choices", pick: "one of what the world has", media: "something in the world's media", condition: "a condition", position: "a spot: how far across it is, and how far down", area: "an area", line: "a line", color: "a color, like #ffd27f" };
/** Why a field can't have this, if it can't. */
function problemOf(b: Blank, v: unknown): string | undefined {
  if (v == null) return undefined;
  if (b.place === "scale" && typeof v === "number" && v <= 0) return `${b.label} has to be more than 0.`;
  if (!b.type) return `${b.label} can't be filled in here yet.`;
  if (b.type === "position") return isSpot(v) ? undefined : `${b.label} has to be ${says.position}.`;
  if (b.type === "line") { const bad = lineProblem(v); return bad && `${b.label} ${bad}.`; }
  if (b.type === "area") { const bad = areaProblem(v); return bad && `${b.label} ${bad}.`; }
  if (b.type === "condition") return isCondition(v) ? undefined : `${b.label} has to be a condition.`;
  if (b.targets) return b.targets.some((t) => t.which.some((w) => w.value === v)) ? undefined : `${b.label} has to be something every character has that can be modified.`;
  const fits = (x: unknown) => (b.type === "number" ? Number.isFinite(x) : b.type === "yes-no" ? typeof x === "boolean" : b.type === "dice" ? isDice(x) : b.type === "color" ? isColor(x) : typeof x === "string" && (b.type === "text" || isPicked(b) || b.choices.includes(x)));
  const bad = (where: string) => `${where} has to be ${says[b.type!]}.`;
  if (b.keys) {
    if (typeof v !== "object" || Array.isArray(v)) return `${b.label} has to have a value for each.`;
    const wrong = Object.entries(v).find(([k, x]) => !b.keys!.includes(k) || (x !== null && !fits(x)));
    return wrong && (b.keys.includes(wrong[0]) ? bad(`${b.label}, ${nice(asWords(wrong[0]))},`) : `${b.label} has nothing called ${wrong[0]}.`);
  }
  if (b.many) return !Array.isArray(v) ? `${b.label} has to be a list.` : v.every((x) => fits(x)) ? undefined : bad(`Each of ${b.label}`);
  return fits(v) ? undefined : bad(b.label);
}
/** Why a number can't be what a light or a level has it for. One that's already there is drawn as the nearest that can. */
function outOf(b: Blank, v: unknown): string | undefined {
  const says = b.light ?? b.effect, is = says && Object.hasOwn(LIGHT_FROM_TO, says) ? LIGHT_FROM_TO[says as keyof typeof LIGHT_FROM_TO] : b.fx && Object.hasOwn(FX_FROM_TO, b.fx) ? FX_FROM_TO[b.fx as keyof typeof FX_FROM_TO] : undefined;
  return is && typeof v === "number" && (v < is[0] || v > is[1]) ? `${b.label} has to be from ${is[0]} to ${is[1]}.` : undefined;
}
/** Why these can't be kept for one of this entity, if they can't. */
export function cantFill(bundle: object, entity: string, values: Record<string, unknown>): string | undefined {
  const blanks = blanksOf(bundle, entity);
  for (const [key, v] of Object.entries(values)) {
    const b = blanks.find((x) => x.key === key), bad = b ? problemOf(b, v) ?? outOf(b, v) ?? (isCondition(v) ? cantAsk(bundle, b.label, v) : undefined) : `There's no field called ${key} to fill in.`;
    if (bad) return bad;
  }
  return undefined;
}
/** Why a condition can't be held like this, if it can't. One that isn't given everything can: it's a no until it is. */
function cantAsk(bundle: object, label: string, c: HeldCondition): string | undefined {
  const is = known(bundle, c);
  if ("problem" in is) return `${label}: ${is.problem}`;
  for (const [k, v] of Object.entries(c.with)) {
    const i = is.inputs.find((x) => x.id === k), b = i && inputBlank(bundle, i);
    if (!b) return `${label}: ${is.name} takes nothing called ${k}.`;
    const bad = v === null ? undefined : b.app ? `${b.label} is given by the app.` : problemOf(b, v);
    if (bad) return `${label}: ${bad}`;
  }
  return undefined;
}
/** What a condition is given that's still there, for what has it. */
const givenIn = (bundle: object, is: string, c: HeldCondition, held: Held[]): HeldCondition => {
  const k = known(bundle, c);
  if ("problem" in k) return c;
  return { ...c, with: Object.fromEntries(k.inputs.flatMap((i) => {
    const b = inputBlank(bundle, i), v = c.with[i.id] ?? null;
    return b.app ? [] : [[i.id, v === null || problemOf(b, v) ? null : v === SELF && b.type === "pick" ? (b.of.includes(is) ? v : null) : isPicked(b) ? (stillThere(b, v, held) as Plain | null) : v]];
  })) };
};
/** A condition as the rules ask it, or nothing when it isn't one now. */
function askedOf(bundle: object, c: HeldCondition, me: Thing, of: (id: string) => unknown): Asked | undefined {
  const k = known(bundle, c);
  if ("problem" in k) return undefined;
  return { $asks: k.fn, ...(k.expr === undefined ? {} : { $expr: k.expr }), $name: k.name, with: Object.fromEntries(k.inputs.map((i) => {
    const b = inputBlank(bundle, i), v = c.with[i.id] ?? null;
    return [i.id, b.app ? { $app: b.app } : v === null ? null : v === SELF && b.type === "pick" ? me : isPicked(b) ? of(String(v)) ?? null : v];
  })) };
}
/** What of a pick is still one of the things it can be. */
const stillThere = (b: Blank, v: Filled, held: Held[]): Filled => {
  const ok = (x: Plain | null | undefined) => (held.some((h) => h.id === x && b.of.includes(h.is) && !isOwn(h)) ? x! : null);
  return v === null || typeof v !== "object" || isCondition(v) ? ok(v as Plain | null) : Array.isArray(v) ? v.map(ok).filter((x) => x !== null) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ok(x)]));
};
/** What each field to fill in has now: what was kept, or what it starts as when nothing was or it no longer fits. `held`: all the world holds. */
export const filledIn = (bundle: object, entity: string, kept: Record<string, unknown>, held: Held[]): Record<string, Filled> =>
  Object.fromEntries(blanksOf(bundle, entity).filter((b) => b.type).map((b) => {
    // What was picked for a field that has been given another type isn't what it says now.
    const stale = !isPicked(b) && [kept[b.key]].flatMap((x) => (x && typeof x === "object" ? Object.values(x) : [x])).some((x) => held.some((h) => h.id && h.id === x));
    const v = b.key in kept && !stale && !problemOf(b, kept[b.key]) ? (kept[b.key] as Filled) : b.starts;
    return [b.key, isPicked(b) ? stillThere(b, v, held) : isCondition(v) ? givenIn(bundle, entity, v, held) : v];
  }));
type Pick = { key: string; id: string; at: string | null; /** It's what the condition there is given. */ asks?: true };
/** What's picked in each field, as the things' ids, each with where it is in the field: its place in a list, the key it's under, or neither. */
export const picksIn = (bundle: object, entity: string, values: Record<string, unknown>): Pick[] =>
  blanksOf(bundle, entity).filter((b) => isPicked(b) || b.type === "condition").flatMap(({ key }): Pick[] => { const v = values[key]; if (isCondition(v)) { const k = known(bundle, v); return "problem" in k ? [] : k.inputs.flatMap((i) => { const id = v.with[i.id]; return typeof id === "string" && id !== SELF && isPicked(inputBlank(bundle, i)) ? [{ key, id, at: i.id, asks: true as const }] : []; }); } return typeof v === "string" ? [{ key, id: v, at: null }] : v && typeof v === "object" ? Object.entries(v).flatMap(([at, id]) => (typeof id === "string" ? [{ key, id, at }] : [])) : []; });

/** One by itself: what its entity starts as, with what was filled in but not what was picked. It gets no things to start with: it only has what's in the world. */
function alone(bundle: object, h: Held, held: Held[]): Thing {
  const thing: Thing = { ...Object.fromEntries(Object.entries(startsAs(bundle, h.is)).filter(([, v]) => isArea(v) || !hasThings(v))), $is: h.is }, picks = new Set(blanksOf(bundle, h.is).filter((b) => isPicked(b) || b.type === "condition").map((b) => b.key));
  const kindOf = new Map(blanksOf(bundle, h.is).map((b) => [b.key, b.type]));
  for (const [k, v] of Object.entries(filledIn(bundle, h.is, h.values, held))) {
    if (picks.has(k)) continue;
    if (v === null) delete thing[k];
    else if (kindOf.get(k) === "area") thing[k] = forRules(v);
    else if (kindOf.get(k) === "line") thing[k] = lineForRules(v as unknown as Line);
    else if (kindOf.get(k) === "position") thing[k] = { $is: "position", ...(v as object) };
    else thing[k] = Array.isArray(v) ? v.filter((x) => x !== null) : typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null)) : v;
  }
  return thing;
}
/** The world's things that are in none of World's lists: made in another's field, or in a list that World hasn't any more. */
export function inNone<H extends Held>(bundle: object, held: H[]): H[] {
  const b = bundle as System, app = appsOwn(b), lists = worldLists(bundle);
  return held.filter((h) => !isOwn(h) && b.kinds?.[h.is] && !app.has(h.is) && !lists.some((l) => l.key === h.in && l.can.some((c) => c.id === h.is)));
}
/** The entities of the designer's own, each as one of World's lists would have it: what a thing in none of them can be. */
export function ownEntities(bundle: object): WorldList["can"] {
  const b = bundle as System, app = appsOwn(b);
  return Object.entries(b.kinds ?? {}).filter(([id, k]) => k.drawn && !app.has(id)).map(([id, k]) => canBe(bundle, id, k.name));
}
/** Whether a field only says which one: a level is where it is, whatever leads to it or starts on it. */
export const pointsAt = (b: { leads?: LeadsField; party?: PartyField }): boolean => b.party === "level" || b.leads === "from" || b.leads === "to";
/** What's picked in the fields that have what's in them, and don't only say which one. */
export const hasIn = (bundle: object, entity: string, values: Record<string, unknown>): Pick[] => { const points = new Set(blanksOf(bundle, entity).filter(pointsAt).map((b) => b.key)); return picksIn(bundle, entity, values).filter((p) => !points.has(p.key)); };
/** Campaign's own fields as they're kept: an area that was drawn on another level than the party starts on now isn't. */
export function startMoved(bundle: object, was: Record<string, unknown>, now: Record<string, unknown>): Record<string, unknown> {
  const blanks = worldsOwn(bundle, CAMPAIGNS_OWN)?.blanks ?? [], [level, area] = (["level", "area"] as const).map((is) => blanks.find((b) => b.party === is)?.key), plain = (v: unknown) => JSON.stringify(v && typeof v === "object" ? Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)) : v ?? null), same = (k: string) => plain(was[k]) === plain(now[k]);
  return level && area && level in now && was[level] && !same(level) && (!(area in now) || same(area)) ? { ...now, [area]: null } : now;
}
/** What goes when one is removed, by id, itself first. */
export const goesWith = (bundle: object, held: Held[], id: string): string[] =>
  goes(new Map(held.filter((h) => h.id && h.in !== LIBRARY).map((h) => [h.id, hasIn(bundle, h.is, filledIn(bundle, h.is, h.values, held)).map((p) => p.id)])), new Set(inNone(bundle, held).map((h) => h.id)), id);
/** The things in World's lists, by list, and how to put what's filled in for something into it, with the very things it has picked. */
function resolved<H extends Held>(bundle: object, held: H[]) {
  const lists = worldLists(bundle).map((list) => ({ list, things: held.filter((h) => h.in === list.key && list.can.some((c) => c.id === h.is)).map((h) => { const thing = named(alone(bundle, h, held), "thing:" + h.id); return { held: h, thing, name: callIt(bundle, thing) }; }) }));
  const loose = inNone(bundle, held).map((h) => { const thing = named(alone(bundle, h, held), "thing:" + h.id); return { held: h, thing, name: callIt(bundle, thing) }; });
  const byId = new Map([...lists.flatMap((l) => l.things), ...loose].map((t) => [t.held.id, t.thing] as const));
  const library = new Set(held.filter((h) => h.in === LIBRARY && h.is === LIBRARY).map((h) => h.id));
  const pick = (h: Held, thing: Thing) => {
    for (const [k, v] of Object.entries(filledIn(bundle, h.is, h.values, held))) {
      const of = (x: Plain | null) => (x === null ? undefined : byId.get(String(x)) ?? (library.has(String(x)) ? String(x) : undefined));
      if (isCondition(v)) { const asks = askedOf(bundle, v, thing, of); if (asks) thing[k] = asks; continue; }
      if (!picksIn(bundle, h.is, { [k]: v }).length) continue;
      thing[k] = v === null || typeof v !== "object" ? of(v) : Array.isArray(v) ? v.flatMap((x) => of(x) ?? []) : Object.fromEntries(Object.entries(v).flatMap(([at, x]) => (of(x) ? [[at, of(x)]] : [])));
    }
    return thing;
  };
  for (const { held: h, thing } of [...lists.flatMap((l) => l.things), ...loose]) pick(h, thing);
  return { lists, loose, pick };
}
/**
 * Everything the system still has a place for, by the list it's in, each as the rules get it. What one has picked is the
 * very thing that's in World's list, or for Media the id it has in the library. Where nothing's picked, there's nothing.
 */
export const inLists = <H extends Held>(bundle: object, held: H[]): { list: WorldList; things: { held: H; thing: Thing; name: string }[] }[] => resolved(bundle, held).lists;
/** What a thing the world has is called. */
export const calledIn = (bundle: object, h: Held): string => callIt(bundle, alone(bundle, h, []));
/** Puts into a world what it holds, and into a campaign what it does: what's filled in for it itself, then what's in each of its lists. */
export function fillWorld(bundle: object, world: Thing, held: Held[], campaign?: Thing): void {
  const { lists, pick } = resolved(bundle, held);
  for (const [of, it] of [[WORLDS_OWN, world], [CAMPAIGNS_OWN, campaign]] as const) if (it) fill(of, it);
  function fill(of: Own, world: Thing) {
    const own = worldsOwn(bundle, of);
    if (own) {
      const h = held.find((x) => x.in === of && x.is === own.id) ?? { id: "", in: of, is: own.id, values: {} }, thing = pick(h, alone(bundle, h, held));
      for (const { key } of own.blanks.filter((x) => x.type)) { if (thing[key] === undefined) delete world[key]; else world[key] = thing[key]; }
    }
    for (const { list, things } of lists) if (list.of === of && things.length) world[list.field] = [...((world[list.field] as Thing[] | undefined) ?? []), ...things.map((t) => t.thing)];
  }
}
/** Why one can't have what's picked for it, if it can't: something isn't there to pick, or doesn't go under its key. */
export function cantPick(bundle: object, h: Held, held: Held[]): string | undefined {
  const fits = filledIn(bundle, h.is, h.values, held), blanks = blanksOf(bundle, h.is), all = picksIn(bundle, h.is, h.values), kept = picksIn(bundle, h.is, fits);
  const gone = all.find((p) => !kept.some((q) => q.key === p.key && q.id === p.id && q.at === p.at) && !(p.asks ? false : kept.some((q) => q.key === p.key && q.id === p.id)));
  if (gone) { const b = blanks.find((x) => x.key === gone.key)!; return `${b.label} has something that isn't ${b.type === "media" ? "in Media" : `the ${(bundle as { inCampaign?: true }).inCampaign ? "campaign" : "world"}'s to put there`}.`; }
  const twice = levelTwice(bundle, h, blanks, held);
  if (twice) return twice;
  const now = [...held.filter((x) => x.id !== h.id), h], thing = resolved(bundle, now).pick(h, alone(bundle, h, now));
  return [...new Set(kept.map((p) => p.key))].flatMap((k) => badField(bundle as never, h.is, k, thing[k]) ?? [])[0];
}
/** Why a location can't have these levels, a level what's placed on it, or an item these discoveries, if it can't: each is only ever at one, and there once. */
function levelTwice(bundle: object, h: Held, blanks: Blank[], held: Held[]): string | undefined {
  const discovery = (id: string) => { const x = held.find((y) => y.id === id); return !!x && canBe(bundle, x.is).find === "discovery"; };
  // A discovery is on a level, by what says it's there, or in an item.
  const own = (x: Held, of = blanksOf(bundle, x.is)) => of.filter((b) => b.place === "levels" || b.place === "placed" || b.find === "discoveries" || b.find === "thing").flatMap((b) => [x.values[b.key]].flatMap((v) => (v && typeof v === "object" ? Object.values(v) : [v])).filter((v): v is string => typeof v === "string" && (b.find !== "thing" || discovery(v))).map((id) => ({ id, where: b.place === "levels" ? "a level of" : b.find === "discoveries" ? "in" : b.find === "thing" ? null : "on" })));
  const mine = own(h, blanks), called = (id: string) => { const x = held.find((y) => y.id === id); return x ? calledIn(bundle, x) : "That"; };
  for (const [i, { id }] of mine.entries()) {
    if (mine.findIndex((x) => x.id === id) !== i) return `${called(id)} is here twice.`;
    for (const x of held) { const had = x.id !== h.id && own(x).find((y) => y.id === id); if (had) return `${called(id)} is already ${had.where ? `${had.where} ${calledIn(bundle, x)}` : "on a level"}.`; }
  }
  return undefined;
}
