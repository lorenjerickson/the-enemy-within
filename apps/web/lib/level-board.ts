import type { HeldBlank, HeldList, HeldThing, HeldValue, WorldsOwn } from "@wanderlust/contracts";
import { type Drawn, areaIn, drawnIn } from "./level-areas";
import { type Area, type Shape, sizesOf } from "@wanderlust/engine/system/area";
import type { Effect } from "@wanderlust/engine/system/light";
import { effectIn, lightIn, lights, type Light } from "./level-lights";
import { lineIn } from "./level-lines";
import { effectsOf } from "./effects";
import { isColor } from "./level-background";
import { blockingOf, effectsAt } from "./level-hazards";
import { grounds } from "./level-terrain";
import type { Built } from "./map-types";
import { nameIn, picksFor, type Choice } from "./held";
import { spotIn, waysOf, type Ways } from "./level-ways";
import type { Spot } from "./level-spot";

export { within, type Spot } from "./level-spot";
export type { Light } from "./level-lights";
/** What can be put on a level: one of an entity that has a position, an area or a line, in a field of the level's. `key`: which field of its that is; `area`, the shape it starts as, or "" when that's still to be chosen, and nothing when it hasn't one; What's a line is drawn in the map editor instead (map-editor.ts). `what`: its one field that says what's there, and what that can be. */
export type Tool = { field: string; is: string; name: string; key: string; area?: Shape | ""; /** What stops its area. */ stoppedBy?: string[]; /** The area it has already, all its sizes said: it only has to go somewhere. */ stamp?: Area; /** The world's templates of it, that one can be a copy of. */ copies: { id: string; name: string; area?: Shape; stamp?: Area; stoppedBy: string[] }[]; what: { key: string; label: string; choices: Choice[] } | null; /** What it says by itself: a way to another level is on this one. */ says?: HeldThing["values"]; /** It's a field of the campaign's own, not something on the level. */ own?: HeldThing };
/** Something that's put on it: `at` is null when it has no position, so it isn't on the picture; `area` is all it takes up, when it has one, and `line` its points. */
export type Placed = { thing: HeldThing; name: string; key: string; at: Spot | null; area?: Drawn; line?: Spot[]; /** Which of what's built on a level it is. */ built?: Built; /** Its line is open now, or it's locked. */ open?: true; locked?: true; /** The level it leads to, when it's a way to one: null while it isn't said. */ leads?: string | null; /** What stops each of the effects that do its harm, when it’s a hazard. */ reach?: string[][]; /** What stops its area, and what its line, or its area at its edge, stops now: a line nothing while it's open. */ stoppedBy?: string[]; blocks?: string[]; /** It's what the ground is here. */ ground?: true; /** It lights the level. */ light?: Light; /** It's a danger there, or what sets one off. */ danger?: "hazard" | "trigger"; /** It's the campaign's own field: `thing` is the campaign. */ own?: true; /** It's here by its token, in this field of the level's. */ token?: string; /** It says what there is to find there. */ found?: true };
/** The campaign that starts on this level, and its field for the area its party starts in. */
export type Start = { campaign: HeldThing; area: HeldBlank };
/** The campaign's area for this level, when it's the one its party starts on. */
export const startOn = (campaign: WorldsOwn["campaign"], level: string): Start | null => { const its = (is: "level" | "area") => campaign?.of.blanks.find((b) => b.party === is), at = its("level"), area = its("area"); return campaign && at && area && campaign.thing.values[at.key] === level ? { campaign: campaign.thing, area } : null; };
export type Board = { id: string; /** Which of the level's fields are only changed in the map editor, so its form is without them. */ drawn: string[]; tools: Tool[]; placed: Placed[]; /** How light the level is with no lights on, when it says. */ without: number | null; /** The color around its picture. */ background: string | null; /** Where its ways to other levels lead, and what comes here from another. */ ways: Ways };

type Can = HeldList["can"][number];
const spotOf = (v: HeldValue | undefined): Spot | null => { const { x, y } = (v ?? {}) as Partial<Spot>; return typeof v === "object" && typeof x === "number" && typeof y === "number" ? { x, y } : null; };
/** The one field that says what's there, when there's just one that could. Something with an area or a line is there itself. */
export const whatIn = (blanks: HeldBlank[]): HeldBlank | undefined => { const ones = blanks.filter((b) => b.type === "pick" && !b.many && !b.keys && !b.leads); return ones.length === 1 && !blanks.some((b) => b.type === "area" || b.type === "line") ? ones[0] : undefined; };
/** What's on a level and what can be put there, from everything the world has. */
export function boardOf(lists: HeldList[], can: Can[], level: HeldThing, url?: (picture: string) => string | null, start: Start | null = null): Board {
  const all = new Map(lists.flatMap((l) => l.things.map((t) => [t.id, t] as const))), of = (is: string) => can.find((c) => c.id === is), fields = (of(level.is)?.blanks ?? []).filter((b) => b.place === "placed");
  const spot = (c: Can | undefined) => c && spotIn(c.blanks), ways = waysOf(lists, can, level, url), leads = new Map(ways.ways.map((w) => [w.id, w.to?.name ?? null]));
  /** What an area is before it's anywhere: its shape, and itself when it's as big as it'll be. */
  const before = (v: HeldValue | undefined) => { const a = areaIn(v); return a ? { area: a.shape, ...(sizesOf(a.shape).every((k) => a[k] != null) ? { stamp: a } : {}) } : {}; };
  /** What a thing's fields say about light, with the effects it has, in the order it has them: those of a kind that does something. */
  const lightOf = (blanks: HeldBlank[], values: HeldThing["values"]): Light | undefined => lightIn(blanks, values, !lights(blanks) ? [] : blanks.filter((b) => b.type === "pick").flatMap((b) => { const v = values[b.key]; return v && typeof v === "object" ? Object.values(v) : [v]; }).flatMap((id) => { const t = all.get(String(id)), c = of(t?.is ?? ""); return (t && c && effectIn(c.does, c.blanks, t.values)) ?? []; }));
  /** What its fields say yes to, each as the enum it's of and the value. */
  const saysYes = (blanks: HeldBlank[], values: HeldThing["values"]) => blanks.flatMap((b) => (b.keyed ? Object.entries((values[b.key] ?? b.starts ?? {}) as Record<string, unknown>).flatMap(([k, v]) => (v === true ? [`${b.keyed}/${k}`] : [])) : []));
  /** What stops the area of anything like it. */
  const stops = (blanks: HeldBlank[]) => [...new Set(blanks.flatMap((b) => b.stoppedBy ?? []))], blocking = blockingOf(can), fx = new Map(effectsOf(lists).map((x) => [x.id, x]));
  // Those the world has to copy from: not what's another thing's own.
  const templates = (is: string, key: string) => (all.size ? [...all.values()] : []).filter((t) => t.is === is && t.template && t.in !== "*").map((t) => ({ id: t.id, name: t.name, ...before(t.values[key]), stoppedBy: stops(of(is)?.blanks ?? []) })).sort((a, b) => a.name.localeCompare(b.name));
  const tools = fields.flatMap((b) => b.of.flatMap((is): Tool[] => {
    const c = of(is), position = spot(c), from = c?.blanks.find((x) => x.leads === "from"), what = c && whatIn(c.blanks), full = !b.many && !b.keys && !!level.values[b.key];
    return !c || !position || position.type === "line" || c.blanks.some((x) => x.find === "thing") || (position.type === "area" && (lights(c.blanks) || c.danger === "hazard" || grounds(c))) || b.keys || full ? [] : [{ field: b.key, is, name: c.name, key: position.key, ...(position.type === "area" ? { area: "" as const, ...before(position.starts), stoppedBy: stops(c.blanks) } : {}), copies: b.many ? templates(is, position.key) : [], what: what ? { key: what.key, label: what.label, choices: picksFor(lists, [what])[what.key]! } : null, ...(from ? { says: { [from.key]: level.id } } : {}) }];
  }));
  const placed = fields.flatMap((b) => { const v = level.values[b.key]; return v && typeof v === "object" ? Object.values(v) : [v]; }).flatMap((id): Placed[] => {
    const thing = all.get(String(id)), position = spot(thing && of(thing.is));
    if (!thing || !position) return [];
    const line = position.type === "line" ? lineIn(thing.values[position.key]) : null, area = position.type === "area" ? drawnIn(thing.values[position.key]) : null, name = nameIn(lists, thing);
    // It's on this level, so that needn't be said.
    return [{ thing, name: name === `${thing.name} (${level.name})` ? thing.name : name, key: position.key, ...(of(thing.is)!.blanks.some((x) => x.find === "thing") ? { found: true as const } : {}), ...(leads.has(thing.id) ? { leads: leads.get(thing.id)! } : {}), ...(line ? { line, at: line[0]!, ...(of(thing.is)!.structure ? { built: of(thing.is)!.structure } : {}), ...(of(thing.is)!.blanks.some((b) => b.opens && (thing.values[b.key] ?? b.starts) === true) ? { open: true as const } : { ...(of(thing.is)!.blanks.some((b) => b.shuts === "locked" && (thing.values[b.key] ?? b.starts) === true) ? { locked: true as const } : {}), blocks: saysYes(of(thing.is)!.blanks, thing.values) }) } : area ? { area, stoppedBy: stops(of(thing.is)!.blanks), ...(of(thing.is)!.danger === "hazard" ? effectsAt(of(thing.is)!.blanks, thing.values, fx, blocking) : grounds(of(thing.is)) ? { ground: true as const, blocks: saysYes(of(thing.is)!.blanks.filter((b) => b.ground), thing.values) } : {}), light: lightOf(of(thing.is)!.blanks, thing.values), ...(of(thing.is)!.danger ? { danger: of(thing.is)!.danger } : {}), at: { x: area.x, y: area.y } } : { at: position.type !== "position" ? null : spotOf(thing.values[position.key]) }) }];
  });
  // Creatures and characters are where their tokens are.
  for (const b of fields) for (const id of [level.values[b.key]].flatMap((v) => (v && typeof v === "object" ? Object.values(v) : [v]))) {
    const thing = all.get(String(id)), key = of(thing?.is ?? "")?.blanks.find((x) => x.token === "token")?.key, token = key && all.get(String(thing!.values[key])), position = token && of(token.is)?.blanks.find((x) => x.token === "position");
    if (thing && token && position) placed.push({ thing, name: thing.name, key: position.key, at: spotOf(token.values[position.key]), token: b.key });
  }
  const dark = of(level.is)?.blanks.find((b) => b.light === "without"), without = dark && (level.values[dark.key] ?? dark.starts);
  const tint = of(level.is)?.blanks.find((b) => b.place === "background"), around = tint && (level.values[tint.key] ?? tint.starts);
  if (start) {
    const { campaign, area: { key, label } } = start, area = drawnIn(campaign.values[key]);
    if (area) placed.push({ thing: campaign, name: label, key, area, at: { x: area.x, y: area.y }, own: true });
    else tools.unshift({ field: key, is: campaign.is, name: label.slice(0, 1).toLowerCase() + label.slice(1), key, area: "", copies: [], what: null, own: campaign });
  }
  // Its picture, how far across that is and the color around it, what's built there, what lights it, what its ground is, what's a danger there and what there is to find is changed on the map.
  const there = (is: string) => { const c = of(is), at = spot(c)?.type; return !!c?.blanks.some((b) => b.token === "token" || b.find === "thing") || at === "line" || (at === "area" && (lights(c!.blanks) || c!.danger === "hazard" || grounds(c))); };
  const drawn = [...fields.filter((b) => b.of.some(there) && b.of.every((is) => there(is) || !spot(of(is)))).map((b) => b.key), ...(dark ? [dark.key] : []), ...(of(level.is)?.blanks ?? []).filter((b) => b.place === "picture" || b.place === "scale" || b.place === "background").map((b) => b.key)];
  return { id: level.id, drawn, tools, placed, without: typeof without === "number" ? without : null, background: isColor(around) ? around : null, ways };
}
