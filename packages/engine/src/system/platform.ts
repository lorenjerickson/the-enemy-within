/**
 * What every system has because the app has it, whatever the system: Platform, and the users, systems, worlds, campaigns
 * and runs that the app's own screens are about. They come connected: a world knows its system, a campaign its world and a
 * run its campaign. The designer adds what they like to them, and can't rename them or take them off. Opening a world tells
 * it it's ready, and a run is told of each character that joins it, and that something in it has changed. What anything in the game is stays the designer's.
 */
import { canBeOnMap, onlyOnMap } from "./kinds.ts";
type Type = { kind: string; id?: string; of?: { kind: string; id?: string } | string[] };
type Row = { id: string; group: string; name: string; type: string; fieldType?: Type; event?: string; app?: true; ref?: string; comes?: string };
type Card = { id: string; name: string; kind: string; app?: string; kindOf?: string; onMap?: boolean; stands?: string; position: { x: number; y: number }; rows: Row[]; publish?: { event: string }; mutation?: { field?: string } };
type Drawing = { cards: object[] } | undefined;

export const PLATFORM = "platform", WORLD_READY = "platform-worldReady";
export type BuiltIn = "user" | "system" | "world" | "campaign" | "run";
/** `was`: what a system from before had for it, by its mark then or by its name. `knows`: what it's connected to. `held`: Platform's list of them. */
const BUILT: { is: BuiltIn; name: string; mark?: string; was: string[]; knows?: BuiltIn; held?: string }[] = [
  { is: "user", name: "User", mark: "player", was: ["user"], held: "platform-users" }, { is: "system", name: "System", was: ["system"], held: "platform-systems" },
  { is: "world", name: "World", was: ["world"], knows: "system", held: "platform-worlds" }, { is: "campaign", name: "Campaign", was: ["campaign"], knows: "world" },
  { is: "run", name: "Run", mark: "instance", was: ["run", "campaign instance"], knows: "campaign", held: "platform-campaignInstances" },
];
/** What each is called. */
export const BUILT_NAMES = Object.fromEntries(BUILT.map((b) => [b.is, b.name])) as Record<BuiltIn, string>;
export const isBuiltIn = (c: { app?: string }): boolean => c.app === PLATFORM || BUILT.some((b) => b.is === c.app);
const of = (is: string | undefined) => BUILT.find((b) => b.is === is);
/** What the app put on one of them: it stays as it is. */
export const isAppRow = (c: { app?: string }, r: { app?: true; name: string; group: string }): boolean => !!r.app && isBuiltIn(c) && (r.group === "Publishes" || of(c.app)?.knows === r.name);

const JOINED = "characterJoined", CHANGED = "stateChanged", plain = (s: string) => s.trim().toLowerCase(), bare = (s: string) => plain(s).replace(/[^a-z]/g, "");
/** The entity a system from before said it was, on its Platform. */
const chosen = (cards: Card[], held: string | undefined) => { const t = held && cards.find((c) => c.app === PLATFORM)?.rows.find((r) => r.id === held)?.fieldType?.of; return t && !Array.isArray(t) ? cards.find((c) => c.id === t.id && c.kind === "entity") : undefined; };
/** The entity a system has for one of them, and which of its fields the app fills in. One nobody has opened since it was made may have it the old way. */
export function builtIn(diagram: Drawing, is: BuiltIn | "player"): { id: string; fills: string[] } | undefined {
  const cards = (diagram?.cards ?? []) as Card[], b = of(is), card = (b && chosen(cards, b.held)) ?? cards.find((c) => c.app === is) ?? (b?.mark ? cards.find((c) => c.app === b.mark) : undefined);
  return card && { id: card.id, fills: card.rows.filter((r) => r.app && r.group !== "Publishes").map((r) => r.name) };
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
  const cards = (diagram?.cards ?? []) as Card[], called = (is: BuiltIn) => cards.find((c) => c.app === is)?.name ?? BUILT_NAMES[is], who = cards.find((c) => c.stands === "characters") ?? cards.find((c) => c.stands === "all") ?? cards.find((c) => c.id === onlyOnMap(Object.fromEntries(cards.map((x) => [x.id, x])))), joined = joinedEvent(diagram), changed = changedEvent(diagram);
  return [{ id: WORLD_READY, parts: [{ name: "world", type: called("world") }, { name: "gmUser", type: called("user") }] },
    ...(changed ? [{ id: changed, parts: [{ name: "run", type: called("run") }] }] : []),
    ...(joined ? [{ id: joined, parts: [{ name: "run", type: called("run") }, ...(who ? [{ name: "character", type: who.name }] : [])] }] : [])];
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
  const at = cards.filter((c) => c.kind !== "step").map((c) => c.position), left = Math.min(0, ...at.map((p) => p.x)), top = at.length ? Math.min(...at.map((p) => p.y)) - 620 : 0;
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
