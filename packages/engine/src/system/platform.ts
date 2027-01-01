/**
 * What every system has because the app has it, whatever the system: Platform, and the users, systems, worlds, campaigns
 * and runs that the app's own screens are about. They come connected: a world knows its system, a campaign its world and a
 * run its campaign. The designer adds what they like to them, and can't rename them or take them off. Opening a world tells
 * it it's ready, and a run is told of each character that joins it, and that something in it has changed. What anything in the game is stays the designer's.
 * Location and Level are too, because the engine draws levels and measures on them. The world has as many as the GM makes: the
 * engine only relies on a location's levels, and a level's picture, how far across that is and what color is around it. So are lights and what moves
 * them, what's built on a level and its hazards, who's in the game, what there is to find, what's seen and heard, and where a campaign starts (lights-built-in.ts, structures-built-in.ts, cast-built-in.ts, finds-built-in.ts, effects-built-in.ts, start-built-in.ts).
 */
import type { FindField, TokenField } from "./made-built-in.ts";
import { CAST_NAMES, type Cast, putCast } from "./cast-built-in.ts";
import type { FxField } from "./effect-fields.ts";
import { dropBlocking, putEffects, type Shown, SHOWN_NAMES } from "./effects-built-in.ts";
import { FOUND_NAMES, type Found, putCues, putFinds } from "./finds-built-in.ts";
import { canBeOnMap, onlyOnMap } from "./kinds.ts";
import { LIT_NAMES, type Lit, putLights } from "./lights-built-in.ts";
import { type PartyField, putStart } from "./start-built-in.ts";
import { type Built, putStructures, STRUCTURE_NAMES } from "./structures-built-in.ts";
type Type = { kind: string; id?: string; name?: string; of?: { kind: string; id?: string } | string[] };
type Row = { id: string; group: string; name: string; type: string; fieldType?: Type; event?: string; app?: true; ref?: string; comes?: string; cast?: true; party?: PartyField; token?: TokenField; find?: FindField; fx?: FxField };
type Card = { id: string; name: string; kind: string; app?: string; kindOf?: string; onMap?: boolean; stands?: string; position: { x: number; y: number }; rows: Row[]; publish?: { event: string }; mutation?: { field?: string } };
type Drawing = { cards: object[] } | undefined;

export const PLATFORM = "platform", WORLD_READY = "platform-worldReady";
export type BuiltIn = "user" | "system" | "world" | "campaign" | "run";
/** Where the game happens. The GM makes these, as they make anything else the world has. */
export type Place = "location" | "level";
/** What the engine reads of them. */
export type PlaceField = "levels" | "picture" | "scale" | "background";
/** `was`: what a system from before had for it, by its mark then or by its name. `knows`: what it's connected to. `held`: Platform's list of them. */
const BUILT: { is: BuiltIn; name: string; mark?: string; was: string[]; knows?: BuiltIn; held?: string }[] = [
  { is: "user", name: "User", mark: "player", was: ["user"], held: "platform-users" }, { is: "system", name: "System", was: ["system"], held: "platform-systems" },
  { is: "world", name: "World", was: ["world"], knows: "system", held: "platform-worlds" }, { is: "campaign", name: "Campaign", was: ["campaign"], knows: "world" },
  { is: "run", name: "Run", mark: "instance", was: ["run", "campaign instance"], knows: "campaign", held: "platform-campaignInstances" },
];
/** What each is called. */
export const BUILT_NAMES = { ...Object.fromEntries(BUILT.map((b) => [b.is, b.name])), location: "Location", level: "Level", ...CAST_NAMES, ...FOUND_NAMES, ...LIT_NAMES, ...SHOWN_NAMES, ...STRUCTURE_NAMES } as Record<BuiltIn | Place | Cast | Found | Lit | Shown | Built, string>;
export const isPlace = (c: { app?: string }): boolean => c.app === "location" || c.app === "level";
/** One of the app's own that the GM makes, and that a designer can have kinds of. */
export const isMade = (c: { app?: string }): boolean => isPlace(c) || (!!c.app && (Object.hasOwn(CAST_NAMES, c.app) || Object.hasOwn(FOUND_NAMES, c.app) || Object.hasOwn(LIT_NAMES, c.app) || Object.hasOwn(SHOWN_NAMES, c.app) || Object.hasOwn(STRUCTURE_NAMES, c.app)));
export const isBuiltIn = (c: { app?: string }): boolean => c.app === PLATFORM || isMade(c) || BUILT.some((b) => b.is === c.app);
/** What the engine reads a field of a location or a level for, if it does. */
export const placeField = (c: { app?: string }, r: { app?: true; group: string; light?: string; fieldType?: { kind: string; name?: string } }): PlaceField | undefined =>
  !r.app || r.group !== "Fields" ? undefined : c.app === "location" ? "levels" : c.app !== "level" ? undefined : r.fieldType?.name === "Media" ? "picture" : r.fieldType?.name === "Number" && !r.light ? "scale" : r.fieldType?.name === "Color" ? "background" : undefined;
const of = (is: string | undefined) => BUILT.find((b) => b.is === is);
/** What the app put on one of them: it stays as it is. */
export const isAppRow = (c: { app?: string }, r: { app?: true; name: string; group: string; cast?: true; party?: PartyField; token?: TokenField; find?: FindField; fx?: FxField }): boolean => !!r.app && isBuiltIn(c) && (!!r.cast || !!r.party || !!r.token || !!r.find || !!r.fx || r.group === "Publishes" || of(c.app)?.knows === r.name || isMade(c));

const JOINED = "characterJoined", CHANGED = "stateChanged", plain = (s: string) => s.trim().toLowerCase(), bare = (s: string) => plain(s).replace(/[^a-z]/g, "");
/** The entity a system from before said it was, on its Platform. */
const chosen = (cards: Card[], held: string | undefined) => { const t = held && cards.find((c) => c.app === PLATFORM)?.rows.find((r) => r.id === held)?.fieldType?.of; return t && !Array.isArray(t) ? cards.find((c) => c.id === t.id && c.kind === "entity") : undefined; };
/** The entity a system has for one of them, and which of its fields the app fills in. One nobody has opened since it was made may have it the old way. */
export function builtIn(diagram: Drawing, is: BuiltIn | Place | Cast | Found | Lit | Shown | Built | "player"): { id: string; fills: string[] } | undefined {
  const cards = (diagram?.cards ?? []) as Card[], b = of(is), card = (b && chosen(cards, b.held)) ?? cards.find((c) => c.app === is) ?? (b?.mark ? cards.find((c) => c.app === b.mark) : undefined);
  return card && { id: card.id, fills: card.rows.filter((r) => r.app && !r.cast && !r.party && !r.token && !r.find && r.group !== "Publishes").map((r) => r.name) };
}
/** The run's event that says a character joined it. */
export function joinedEvent(diagram: Drawing): string | undefined {
  const cards = (diagram?.cards ?? []) as Card[], run = cards.find((c) => c.id === builtIn(diagram, "run")?.id), old = cards.find((c) => c.app === PLATFORM)?.rows.find((r) => r.id === "platform-campaignInstances")?.event;
  return run?.rows.find((r) => r.group === "Publishes" && ((r.app && r.name !== CHANGED) || r.id === old))?.id;
}
/** The run's event that says something in it is no longer as it was. */
export function changedEvent(diagram: Drawing): string | undefined {
  const cards = (diagram?.cards ?? []) as Card[], run = cards.find((c) => c.id === builtIn(diagram, "run")?.id);
  return run?.rows.find((r) => r.group === "Publishes" && r.app && r.name === CHANGED)?.id;
}
/** What the app's events carry, by what each entity is called now. */
export function carried(diagram: Drawing): { id: string; parts: { name: string; type: string }[] }[] {
  const cards = (diagram?.cards ?? []) as Card[], called = (is: BuiltIn) => cards.find((c) => c.app === is)?.name ?? BUILT_NAMES[is], who = cards.find((c) => c.stands === "characters") ?? cards.find((c) => c.stands === "all") ?? cards.find((c) => c.app === "character") ?? cards.find((c) => c.id === onlyOnMap(Object.fromEntries(cards.map((x) => [x.id, x])))), joined = joinedEvent(diagram), changed = changedEvent(diagram);
  return [{ id: WORLD_READY, parts: [{ name: "world", type: called("world") }, { name: "gmUser", type: called("user") }] },
    ...(changed ? [{ id: changed, parts: [{ name: "run", type: called("run") }] }] : []),
    ...(joined ? [{ id: joined, parts: [{ name: "run", type: called("run") }, ...(who ? [{ name: "character", type: who.name }] : [])] }] : [])];
}
/** Puts Location and Level on it. One the designer had drawn for it is that one: a "Level" of their own is only when a place has many of them, since it can as well be a character's. */
function putPlaces(cards: Card[], at: { x: number; y: number }, inPlay: (c: Card) => boolean, taken: (name: string) => boolean) {
  const drawn = cards.filter((c) => c.kind === "entity" && (!c.app || isPlace(c)) && !inPlay(c)), called = (name: string) => drawn.find((c) => !c.app && plain(c.name) === name);
  const many = (r: Row, c: Card) => (r.fieldType ? r.fieldType.kind === "list" && !Array.isArray(r.fieldType.of) && r.fieldType.of?.id === c.id : r.ref === c.id && r.type.endsWith("[]"));
  const add = (is: Place, x: number): Card => { const card: Card = { id: "app-" + is, name: ["", "Map "].map((b) => b + BUILT_NAMES[is]).find((n) => !taken(n)) ?? BUILT_NAMES[is] + " on a map", kind: "entity", app: is, position: { x: at.x + x, y: at.y }, rows: [] }; cards.push(card); return card; };
  const location = drawn.find((c) => c.app === "location") ?? called("location") ?? add("location", 0), old = called("level");
  const level = drawn.find((c) => c.app === "level") ?? called("map level") ?? (old && drawn.some((c) => (c === location || plain(c.name) === "map") && c.rows.some((r) => many(r, old))) ? old : undefined) ?? add("level", 390);
  location.app = "location"; level.app = "level";
  const free = (c: Card, names: string[]) => names.find((n) => !c.rows.some((r) => plain(r.name) === plain(n)))!;
  /** The app's row for one of these fields: the one it was, or one of the designer's that's just that, by its own name. */
  const keep = (c: Card, is: PlaceField, fits: (r: Row) => boolean, names: string[], type: Pick<Row, "type" | "fieldType">) => {
    const could = c.rows.filter((r) => ["Fields", "Attributes", "Relationships"].includes(r.group) && fits(r)), had = could.find((r) => placeField(c, r) === is) ?? could.find((r) => /background|picture|image|map/.test(plain(r.name))) ?? could[0];
    for (const r of c.rows) if (r !== had && placeField(c, r) === is) delete r.app;
    if (!had) c.rows.push({ id: `app-${c.app}-${is}`, group: "Fields", name: free(c, names), ...type, app: true });
    else {
      // One the app called "map scale", because the name was taken, gets its name when that's free again.
      const { ref: _, ...rest } = had, back = had.id === `app-${c.app}-${is}` && names.indexOf(had.name) > 0 && !c.rows.some((r) => plain(r.name) === plain(names[0]!));
      c.rows[c.rows.indexOf(had)] = { ...rest, ...(back ? { name: names[0]! } : {}), group: "Fields", ...type, app: true };
    }
  };
  const media = (r: Row) => r.fieldType?.name === "Media", scale = (r: Row) => (r.fieldType ? r.fieldType.name : r.type) === "Number" && plain(r.name) === "scale"; // one whose type was never changed has only the word
  keep(location, "levels", (r) => many(r, level), ["levels", "map levels", "levels of it"], { type: "List of " + level.name, fieldType: { kind: "list", of: { kind: "entity", id: level.id } } });
  keep(level, "picture", media, ["picture", "map picture", "picture of it"], { type: "Media", fieldType: { kind: "primitive", name: "Media" } });
  keep(level, "scale", (r) => scale(r) || (!!r.app && !(r as { light?: string }).light && r.fieldType?.name === "Number"), ["scale", "map scale", "scale of it"], { type: "Number", fieldType: { kind: "primitive", name: "Number" } });
  // One the designer had as text is that one: a color is kept as text.
  keep(level, "background", (r) => placeField(level, r) === "background" || (["Color", "Text"].includes(r.fieldType?.name ?? r.type) && /^(map)?backgroundcolou?r$/.test(bare(r.name))), ["backgroundColor", "mapBackgroundColor", "background color of it"], { type: "Color", fieldType: { kind: "primitive", name: "Color" } });
}
const words = (parts: { name: string; type: string }[]) => parts.map((p) => p.name + ":" + p.type).join(", ");

/**
 * The drawing with all of them on it, or the same drawing when nothing's missing. One the designer had already drawn for it
 * is that one, with its fields and rules: the one they chose on Platform, the one the app used to fill in, or the one with
 * its name. An action or something on a map isn't, whatever it's called.
 */
export function withBuiltIns<D extends { cards: object[] }>(diagram: D): D {
  const before = JSON.stringify(diagram.cards), cards = structuredClone(diagram.cards) as Card[];
  const granted = new Set(cards.flatMap((c) => c.rows.filter((r) => r.group === "Grants").map((r) => r.ref))), inPlay = (c: Card) => canBeOnMap(c) || granted.has(c.id) || c.rows.some((r) => r.comes);
  const taken = (name: string, by?: Card) => cards.some((c) => c !== by && c.kind !== "step" && plain(c.name) === plain(name)), free = (name: string) => { let n = name; for (let i = 2; taken(n); i++) n = name + " " + i; return n; };
  const at = cards.filter((c) => c.kind !== "step").map((c) => c.position), left = Math.min(0, ...at.map((p) => p.x)), top = at.length ? Math.min(...at.map((p) => p.y)) - 760 : 0;
  const joined = joinedEvent(diagram);
  const found = BUILT.map((b) => chosen(cards, b.held) ?? cards.find((c) => c.app === b.is) ?? (b.is === "run" ? cards.find((c) => c.app === b.mark) : undefined)
    ?? b.was.flatMap((w) => cards.filter((c) => c.kind === "entity" && (!c.app || c.app === b.mark) && !inPlay(c) && plain(c.name) === w))[0] ?? cards.find((c) => b.mark && c.app === b.mark));
  BUILT.forEach((b, i) => {
    for (const c of cards) if (c !== found[i] && (c.app === b.is || (b.is === "run" && c.app === b.mark))) { delete c.app; for (const r of c.rows) delete r.app; }
    const mine = found[i];
    if (mine) mine.app = b.is;
    else cards.push({ id: "app-" + b.is, name: free(b.name), kind: "entity", app: b.is, position: { x: left + (BUILT.length - 1 - i) * 390, y: top }, rows: [] });
  });
  const the = (is: BuiltIn) => cards.find((c) => c.app === is)!;
  for (const b of BUILT) if (b.knows) {
    const card = the(b.is), to = the(b.knows), name = b.knows, had = card.rows.find((r) => ["Fields", "Attributes", "Relationships"].includes(r.group) && plain(r.name) === name);
    const row: Row = { id: had?.id ?? `app-${b.is}-${name}`, group: "Fields", name, type: to.name, fieldType: { kind: "entity", id: to.id }, app: true };
    // One of the designer's own that holds something else, or that a rule of theirs sets, is left as it is.
    if (!had) card.rows.unshift(row);
    else if (had.app || ((had.ref === to.id || had.fieldType?.id === to.id) && !cards.some((c) => c.mutation?.field === had.id))) card.rows[card.rows.indexOf(had)] = row;
  }
  putPlaces(cards, { x: left + BUILT.length * 390, y: top }, inPlay, taken);
  // An action isn't one of these, whatever it's called.
  const level = cards.find((c) => c.app === "level")! as never, mine = (c: { id: string; rows: { comes?: string }[] }) => granted.has(c.id) || c.rows.some((r) => ["declared", "second", "completes"].includes(r.comes ?? ""));
  putLights(cards as never, level, { x: left + (BUILT.length + 2) * 390, y: top }, taken, mine);
  putStructures(cards as never, level, { x: left, y: top - 760 }, taken, mine);
  putStart(cards as never, the("campaign") as never, level, { x: left, y: top }, taken, mine);
  putCast(cards as never, [the("world"), the("campaign")] as never, level, { x: left, y: top - 1520 }, taken, mine);
  putFinds(cards as never, the("world") as never, level, { x: left, y: top - 2280 }, taken, mine);
  putEffects(cards as never, the("world") as never, { x: left, y: top - 3040 }, taken, mine);
  dropBlocking(cards as never, { ...diagram, cards: [], library: undefined });
  putCues(cards as never, { x: left, y: top - 3800 }, taken, mine);
  // Before the engine had these, a designer said on their own fields what each was for. Its own say it now.
  for (const c of cards) for (const r of c.rows as (Row & { light?: string; effect?: string; does?: unknown; opens?: true; stopsArea?: true; leads?: string; ground?: true; cast?: true; party?: PartyField; token?: TokenField; find?: FindField; fx?: FxField })[]) { if (!r.app) { delete r.fx; delete r.find; delete r.token; delete r.party; delete r.cast; delete r.light; delete r.effect; delete r.opens; delete r.stopsArea; delete r.leads; delete r.ground; } delete r.does; }
  const run = the("run"), said = run.rows.find((r) => r.group === "Publishes" && (r.id === joined || plain(r.name) === plain(JOINED)));
  if (said) Object.assign(said, { name: JOINED, app: true }); else run.rows.push({ id: "app-run-" + JOINED, group: "Publishes", name: JOINED, type: "", app: true });
  // One the designer drew for this before the app had it is that one, by any spelling of its name.
  const told = run.rows.find((r) => r.group === "Publishes" && bare(r.name) === bare(CHANGED));
  if (told) Object.assign(told, { name: CHANGED, app: true }); else run.rows.push({ id: "app-run-" + CHANGED, group: "Publishes", name: CHANGED, type: "", app: true });
  let platform = cards.find((c) => c.app === PLATFORM);
  if (!platform) cards.push((platform = { id: PLATFORM, name: free("Platform"), kind: "entity", app: PLATFORM, position: { x: left - 405, y: top }, rows: [] }));
  const [user, system, world] = [the("user"), the("system"), the("world")], list = (c: Card) => ({ type: "List of " + c.name, fieldType: { kind: "list", of: { kind: "entity", id: c.id } } });
  platform.rows = [
    { id: "platform-users", group: "Fields", name: "users", ...list(user) }, { id: "platform-admin", group: "Fields", name: "admin", type: user.name, fieldType: { kind: "entity", id: user.id } },
    { id: "platform-systems", group: "Fields", name: "systems", ...list(system) }, { id: "platform-worlds", group: "Fields", name: "worlds", ...list(world) },
    { id: WORLD_READY, group: "Publishes", name: "worldReady", type: platform.rows.find((r) => r.id === WORLD_READY)?.type ?? "" },
    { id: "platform-createWorld", group: "Commands", name: "createWorld", type: `system:${system.name}, gmUser:${user.name}` }, { id: "platform-startWorld", group: "Commands", name: "startWorld", type: "world:" + world.name },
  ];
  // An event that something handles says so in its blocks too, so the canvas changes those together.
  for (const { id, parts } of carried({ cards })) if (!cards.some((c) => c.publish?.event === id || c.rows.some((r) => r.event === id))) for (const c of [platform, run]) for (const r of c.rows) if (r.id === id) r.type = words(parts);
  return JSON.stringify(cards) === before ? diagram : { ...diagram, cards };
}
