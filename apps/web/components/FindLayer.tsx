"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { HeldBlank, HeldThing, ScopeRef } from "@wanderlust/contracts";
import { numberedIn } from "@wanderlust/engine/system/numbered";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { Button, Field, Icon, Input, Select } from "@wanderlust/ui";
import { addGrant, addPart, placeFind, saveHeld, takeOff } from "../app/holds-actions";
import type { Fx } from "../lib/effects";
import { valuesFrom } from "../lib/held";
import type { Spot } from "../lib/level-board";
import { calledFind, FIRST_TO, GOES_TO, GRANT_NAMES, GRANTS, type Granted, SORT_NAMES, SORTS, type Find, type FindKind, type Finds, ITEM_WHEN, type ItemOffer, type Reveal, revealedBy, savedAs, SHOWN_TO, type Sort } from "../lib/level-finds";
import { changedSince, idsIn } from "../lib/level-tokens";
import { areaOf } from "../lib/level-lights";
import { nameKey, type Kind, type Piece } from "../lib/map-editor";
import type { Shape } from "@wanderlust/engine/system/area";
import { Described } from "./Described";
import { TriggerFields } from "./HazardLayer";
import type { Media } from "./HeldControl";
import { HeldSetting } from "./HeldSetting";

/** What the map editor's Discoveries layer is made of: what there is to find on the level, putting more there, and what each says. */
const LOST = "That wasn’t saved. Check your connection, then try again.", lost = () => ({ ok: false as const, message: LOST });
type Values = HeldThing["values"];
const NONE: Finds = { position: "", kinds: [], here: [], items: [], parts: {} };

/** Everything there is to find as it is now. It's saved behind, in the order it was done, through the editor's own `queue`. */
export function useFinds({ scope, level, finds: given, idle, queue, note }: { scope: ScopeRef; level: string; finds: Finds | null; /** Whether nothing is on its way. */ idle: () => boolean; queue: (does: () => Promise<void>) => void; note: (says: string | null) => void }) {
  const finds = given ?? NONE, [here, setHere] = useState(finds.here), now = useRef(finds.here), [items, setItems] = useState(finds.items), timers = useRef(new Map<string, ReturnType<typeof setTimeout>>()), seen = useRef(new Set(finds.here.map((f) => f.key))), gone = useRef(new Set<string>());
  const kind = (is: string) => finds.kinds.find((k) => k.is === is), update = (to: (all: Find[]) => Find[]) => setHere((now.current = to(now.current))), find = (key: string) => now.current.find((f) => f.key === key), put = (key: string, to: Partial<Find>) => update((all) => all.map((f) => (f.key === key ? { ...f, ...to } : f)));
  const where = (id: string | undefined, on: ItemOffer["on"]) => setItems((all) => all.map((o) => (o.id === id && !o.copies ? { ...o, on } : o)));
  // What's on the level by now, changed here or somewhere else.
  useEffect(() => {
    if (!idle() || timers.current.size) return;
    const had = new Set(seen.current), there = finds.here.filter((f) => !gone.current.has(f.key));
    there.forEach((f) => seen.current.add(f.key));
    update((all) => [...all.filter((f) => { const id = savedAs(f); return !id || there.some((g) => g.key === id) || !had.has(id); }).map((f) => {
      const g = there.find((x) => x.key === savedAs(f)), newer = (a: HeldThing | null, b: HeldThing | null) => !!a && (!b || a.revision > b.revision);
      return !g ? f : { ...f, ...(newer(g.thing, f.thing) ? { thing: g.thing, values: g.values } : {}), ...(newer(g.placement, f.placement) ? { placement: g.placement, at: g.at, to: g.to, target: g.target } : {}), ...(newer(g.words, f.words) ? { words: g.words, says: g.says } : {}) };
    }), ...there.filter((g) => !all.some((f) => savedAs(f) === g.key)).map((g) => (g.in ? { ...g, in: all.find((f) => savedAs(f) === g.in)?.key ?? g.in } : g))]);
    setItems(finds.items);
  }, [given]); // eslint-disable-line react-hooks/exhaustive-deps
  const back = (was: Find, says: string) => { update((all) => (all.some((f) => f.key === was.key) ? all.map((f) => (f.key === was.key ? was : f)) : [...all, was])); note(says); };
  const move = (key: string, at: Spot) => {
    const was = find(key);
    if (!was) return;
    put(key, { at });
    note(null);
    queue(async () => {
      const f = find(key);
      if (!f?.placement || f.at !== at) return; // Moved again since, or taken off.
      const r = await saveHeld(scope, f.placement, { ...f.placement.values, [finds.position]: at }, true).catch(lost);
      if (r.ok) put(key, { placement: r.value }); else if (find(key)) { put(key, { at: was.at }); note(r.message); }
    });
  };
  /** Puts one there, a new one of a kind or one the world has, and says what it's known by. */
  const place = (what: FindKind | ItemOffer, at: Spot): string => {
    const o = "thing" in what ? what : undefined, mine = o && !o.copies && now.current.find((f) => f.thing?.id === o.id && !f.in), k = kind(what.is)!;
    if (mine) { move(mine.key, at); return mine.key; }
    const key = crypto.randomUUID(), values: Values = o ? { ...o.thing.values, ...(o.copies && k.named ? { [k.named]: numberedIn(o.name, now.current.filter((f) => !f.in).map((f) => calledFind(kind(f.is), f.values))) } : {}) } : Object.fromEntries(k.blanks.map((b) => [b.key, b.starts])), says = o?.words?.values ?? {}; // What it starts as: whatever isn't that by the time it's made was changed here.
    update((all) => [...all, { key, is: k.is, placement: null, thing: null, words: null, values, says, at }]);
    where(o?.id, { id: level, name: "" });
    note(null);
    queue(async () => {
      const sent = find(key);
      if (!sent) return where(o?.id, o?.on ?? null); // Taken off before it was saved.
      const r = await placeFind(scope, level, o ? { from: o.id, at: sent.at } : { is: k.is, at: sent.at }).catch(lost);
      if (!r.ok) { where(o?.id, o?.on ?? null); update((all) => all.filter((f) => f.key !== key)); return note(r.message); }
      const { placement, thing, parts } = r.value, f = find(key), words = (k.words && parts.find((p) => p.id === thing.values[k.words!.key])) || null;
      seen.current.delete(placement.id);
      moved(o, key);
      if (!f) return void (await takeOff(scope, level, [placement.id]));
      put(key, { placement, thing, words, values: changedSince(f.values, values, thing.values), says: changedSince(f.says, says, words?.values ?? {}) });
      if (f.at !== sent.at) move(key, { ...f.at });
      if (f.values !== values) save(key);
    });
    return key;
  };
  /** What a discovery grants goes to someone else, or a modifier's attached to another of theirs. */
  const aim = (key: string, is: Pick<Find, "to" | "target">) => {
    const was = find(key), by = was?.in ? kind(find(was.in)?.is ?? "")?.grants : undefined;
    if (!was || !by) return;
    put(key, is);
    note(null);
    queue(async () => {
      const f = find(key), values = f?.placement && { ...f.placement.values, [by.to]: f.to ?? null, ...(by.target ? { [by.target]: f.target ?? null } : {}) };
      if (!f?.placement || JSON.stringify(values) === JSON.stringify(f.placement.values)) return;
      const r = await saveHeld(scope, f.placement, values!, true).catch(lost);
      if (r.ok) put(key, { placement: r.value }); else if (find(key)) { put(key, { to: was.to, target: was.target }); note(r.message); }
    });
  };
  /** Which field of what it's in has it. */
  const fieldOf = (f: Pick<Find, "in" | "as">) => { const o = find(f.in ?? ""), cues = o?.as === "cue" ? kind(find(o.in!)?.is ?? "")?.cues : undefined, k = kind(o?.is ?? ""); return f.as === "cue" ? k?.cues?.key : f.as === "trigger" ? cues?.trigger.key ?? k?.reveal?.trigger.key : f.as === "carried" ? k?.carries?.key : k?.grants?.key; };
  /** What one has now in that field: whatever else of it was changed meanwhile stays. */
  const having = (key: string, thing: HeldThing, field: string | undefined) => { const f = find(key); if (f && field) put(key, { thing, values: { ...f.values, [field]: thing.values[field] ?? null } }); };
  /** One that isn't copied was moved here, so it's nowhere else. */
  const moved = (o: ItemOffer | undefined, key: string) => { if (!o || o.copies) return; const was = now.current.find((f) => f.key !== key && f.thing?.id === o.id); if (!was) return; update((all) => all.filter((f) => f !== was)); if (was.placement) gone.current.add(was.placement.id); };
  /** A discovery grants this: a new one of a kind, or one the world has. */
  const grant = (discovery: string, what: FindKind | ItemOffer): string => {
    const o = "thing" in what ? what : undefined, k = kind(what.is)!, mine = o && !o.copies && now.current.find((f) => f.thing?.id === o.id && f.in === discovery);
    if (mine) return mine.key;
    const key = crypto.randomUUID(), to = FIRST_TO[k.sort as Granted], values: Values = o ? o.thing.values : Object.fromEntries(k.blanks.map((b) => [b.key, b.starts])), says = o?.words?.values ?? {}; // What it starts as: whatever isn't that by the time it's made was changed here.
    update((all) => [...all, { key, is: k.is, placement: null, thing: null, words: null, values, says, at: { x: 0, y: 0 }, in: discovery, as: "grant", to, target: null }]);
    note(null);
    queue(async () => {
      const sent = find(key), d = find(discovery);
      if (!sent || !d?.thing) return;
      const r = await addGrant(scope, d.thing.id, { ...(o ? { from: o.id } : { is: k.is }), to: sent.to ?? to }).catch(lost);
      if (!r.ok) { update((all) => all.filter((f) => f.key !== key)); return note(r.message); }
      const { discovery: has, grant: placement, thing, parts } = r.value, f = find(key), words = (k.words && parts.find((p) => p.id === thing.values[k.words!.key])) || null;
      having(discovery, has, kind(d.is)?.grants?.key);
      moved(o, key);
      if (o) where(o.id, { id: has.id, name: has.name });
      seen.current.delete(placement.id);
      if (!f) return void (await letGo({ in: discovery, as: "grant" }, placement.id));
      put(key, { placement, thing, words, values: changedSince(f.values, values, thing.values), says: changedSince(f.says, says, words?.values ?? {}) });
      if (f.to !== sent.to || f.target) aim(key, { to: f.to, target: f.target });
      if (f.values !== values) save(key);
    });
    return key;
  };
  /** Gives a discovery what sets it off or gives it away, that what it has, or an item a discovery: a new one, made there. */
  const give = (owner: string, as: "trigger" | "carried" | "cue", is: string): string => {
    const key = crypto.randomUUID(), values: Values = Object.fromEntries((as === "carried" ? kind(is)!.blanks : finds.parts[is] ?? []).map((b) => [b.key, b.starts])), says: Values = {};
    update((all) => [...all, { key, is, placement: null, thing: null, words: null, values, says, at: { x: 0, y: 0 }, in: owner, as }]);
    note(null);
    queue(async () => {
      const o = find(owner), field = fieldOf({ in: owner, as });
      if (!find(key) || !o?.thing || !field) return;
      const r = await addPart(scope, o.thing.id, field, { is, values: {} }).catch(lost);
      if (!r.ok) { update((all) => all.filter((f) => f.key !== key)); return note(r.message); }
      const { made, owner: has } = r.value, f = find(key);
      having(owner, has, field);
      seen.current.delete(made.id);
      if (!f) return void (await letGo({ in: owner, as }, made.id));
      put(key, { thing: made, values: changedSince(f.values, values, made.values) });
      if (f.values !== values) save(key);
    });
    return key;
  };
  /** Takes it out of what has it, which is all that did. */
  const letGo = async (f: Pick<Find, "in" | "as">, id: string) => {
    const d = find(f.in!), g = fieldOf(f);
    if (!d?.thing || !g) return null;
    gone.current.add(id);
    const r = await saveHeld(scope, d.thing, { ...d.thing.values, [g]: f.as === "trigger" ? null : idsIn(d.thing.values[g]).filter((x) => x !== id) }, true).catch(lost);
    if (r.ok) having(d.key, r.value, g); else gone.current.delete(id);
    return r.ok ? null : r.message;
  };
  /** These with all that's in them, and in that. */
  const withAll = (keys: string[]) => { const all = now.current.filter((f) => keys.includes(f.key)); for (const f of all) all.push(...now.current.filter((x) => x.in === f.key && !all.includes(x))); return all; };
  /** What a discovery no longer grants, or isn't set off by any more, or an item has no more. */
  const take = (key: string) => {
    const was = find(key);
    if (!was?.in) return;
    const all = withAll([key]), its = all.map(savedAs).filter((x) => x !== undefined);
    for (const f of all) { clearTimeout(timers.current.get(f.key)); timers.current.delete(f.key); where(f.thing?.id, null); }
    its.forEach((id) => gone.current.add(id));
    update((now) => now.filter((f) => !all.includes(f)));
    note(null);
    if (savedAs(was)) queue(async () => {
      const bad = await letGo(was, savedAs(was)!);
      if (!bad) return;
      its.forEach((id) => gone.current.delete(id));
      for (const f of all) { where(f.thing?.id, { id: find(f.in!)?.thing?.id ?? "", name: "" }); back(f, bad); }
    });
  };
  const off = (keys: string[]) => {
    // What's in one goes with it.
    const all = withAll(keys), saved = all.filter((f) => savedAs(f)), ids = saved.filter((f) => !f.in).map((f) => f.placement!.id);
    for (const f of all) { clearTimeout(timers.current.get(f.key)); timers.current.delete(f.key); where(f.thing?.id, null); }
    saved.forEach((f) => gone.current.add(savedAs(f)!));
    update((x) => x.filter((f) => !all.includes(f)));
    note(null);
    if (ids.length) queue(async () => {
      const r = await takeOff(scope, level, ids).catch(lost);
      if (r.ok) return;
      saved.forEach((f) => gone.current.delete(savedAs(f)!));
      for (const f of saved) { where(f.thing?.id, { id: level, name: "" }); back(f, r.message); }
    });
  };
  const save = (key: string) => {
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    queue(async () => {
      const f = find(key);
      if (!f?.thing || JSON.stringify(f.values) === JSON.stringify(f.thing.values)) return;
      const r = await saveHeld(scope, f.thing, f.values, true).catch(lost), is = find(key);
      if (!is) return;
      if (r.ok) return put(key, { thing: r.value, values: changedSince(is.values, f.values, r.value.values) });
      put(key, { values: f.thing.values });
      note(r.message);
    });
  };
  /** `soon`: once they've stopped typing. */
  const change = (key: string, values: Values, soon = false) => {
    note(null);
    put(key, { values });
    if (!soon) return save(key);
    clearTimeout(timers.current.get(key));
    timers.current.set(key, setTimeout(() => save(key), 500));
  };
  /** What's said about it, for one of those it's for. The first makes what holds that. */
  const say = (key: string, part: string, s: string) => {
    const f = find(key);
    if (!f) return;
    note(null);
    put(key, { says: { ...f.says, [part]: s || null } });
    queue(async () => {
      const f = find(key), k = f && kind(f.is)?.words;
      if (!f?.thing || !k) return;
      const failed = (message: string) => { put(key, { says: { ...find(key)?.says, [part]: f.words?.values[part] ?? null } }); note(message); };
      if (f.words) {
        const r = await saveHeld(scope, f.words, { ...f.words.values, [part]: s || null }, true).catch(lost);
        return r.ok ? put(key, { words: r.value }) : failed(r.message);
      }
      const r = await addPart(scope, f.thing.id, k.key, { is: k.is, values: { [part]: s || null } }).catch(lost);
      if (!r.ok) return failed(r.message);
      put(key, { words: r.value.made, thing: r.value.owner, values: { ...(find(key)?.values ?? r.value.owner.values), [k.key]: r.value.made.id } });
    });
  };
  /** After the level's measured anew: where each is now, and what sets it off. */
  const measured = (is: Map<string, HeldThing>) => update((all) => all.map((f) => { const t = f.as === "trigger" && f.thing && is.get(f.thing.id); if (t) return { ...f, thing: t, values: t.values }; const p = f.placement && is.get(f.placement.id), at = p?.values[finds.position] as Spot | undefined; return p && at && !f.in ? { ...f, placement: p, at } : f; }));
  const flush = () => [...timers.current.keys()].forEach(save);
  /** What a modifier can change, and which of it this one does. */
  const targetsOf = (f: Find) => (f.in ? kind(find(f.in)?.is ?? "")?.grants?.targets : undefined) ?? [], targetOf = (f: Find) => targetsOf(f).flatMap((t) => t.which).find((w) => w.value === f.target);
  return { ready: !!given, parts: finds.parts, here: here.filter((f) => !f.in), /** What sets a discovery off, or what gives it away. */ triggersOf: (key: string) => { const its = here.filter((f) => f.in === key); return here.filter((f) => f.as === "trigger" && (its.includes(f) || its.some((c) => c.as === "cue" && c.key === f.in))); }, partsOf: (key: string, as: NonNullable<Find["as"]>) => here.filter((f) => f.in === key && f.as === as), triggerAt: (key: string): Piece | undefined => { const f = find(key); return f?.as === "trigger" ? f : undefined; }, grant, give, aim, targetsOf, take, items, kinds: finds.kinds, kind, find, place, move, off, change, say, measured, flush, called: (f: Find) => calledFind(kind(f.is), f.values, targetOf(f)?.label), waiting: () => timers.current.size > 0 };
}
export type UseFinds = ReturnType<typeof useFinds>;

const LOOK: Record<Sort, { color: string; shape: ReactNode }> = {
  discovery: { color: "#7fc8e8", shape: <><circle cx={-2} cy={-2} r={6.5} strokeWidth={2.6} /><path d="M3 3l6 6" strokeWidth={3.2} /></> },
  item: { color: "#c9a7f0", shape: <path d="M-8-3h16l-1.6 11H-6.4zM-4-3c0-7 8-7 8 0" strokeWidth={2.4} /> },
  loot: { color: "#f2c14e", shape: <><ellipse cy={-4} rx={7.5} ry={3.4} strokeWidth={2.3} /><path d="M-7.5-4v8.5c0 4.5 15 4.5 15 0V-4M-7.5.4c0 4.4 15 4.4 15 0" strokeWidth={2.3} /></> },
};
function SortIcon({ sort, size }: { sort: Sort; size: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="-12 -12 24 24" fill="none" stroke={LOOK[sort].color} strokeLinecap="round" strokeLinejoin="round" className="shrink-0">{LOOK[sort].shape}</svg>;
}
/** Where something to find is, as big on any picture: what it is by its color and its shape, with what it's called. */
export function FindMark({ at, sort, name, px, on = false, faint = false }: { at: Spot; sort: Sort; name: string; px: number; on?: boolean; faint?: boolean }) {
  return (
    <g transform={`translate(${at.x} ${at.y}) scale(${px})`} opacity={faint ? 0.7 : 1}>
      <circle r={14} fill="#11161d" stroke={on ? "#ffc400" : LOOK[sort].color} strokeWidth={on ? 3 : 1.8} strokeDasharray={faint ? "5 4" : undefined} />
      <g fill="none" stroke={LOOK[sort].color} strokeLinecap="round" strokeLinejoin="round" transform="scale(.75)">{LOOK[sort].shape}</g>
      <text y={29} textAnchor="middle" fontSize={12} fontWeight={600} strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: "stroke" }} className="pointer-events-none fill-fg stroke-surface-1">{name}</text>
    </g>
  );
}

/** What's put down next: a new one of a kind, or an item once it's chosen. */
export type Adding = { sort: Sort; what: FindKind | ItemOffer | null };
/** What sets a discovery off, as it's changed on the map: which is open, and the shape its area is being drawn as. */
type Triggering = { open: string | null; show: (key: string | null) => void; kind: (is: string) => Kind | undefined; tool: Shape | null; draw: (shape: Shape) => void; /** What the map is measured in. */ unit: string; shapes: readonly (readonly [Shape, string])[] };
/** The effects there are to choose from, and what opens one, or makes one, for what has it: `chosen` is told of whichever it has then. */
type Having = { all: Fx[]; /** What the system that some come with is called. */ from?: string; open: (how: { id: string } | { make: Fx["kind"] }, from: string, chosen: (id: string) => void) => void };
const H3 = "m-0 text-small font-semibold text-fg-secondary";


/** The Discoveries layer: what can be put down and what's there, or, one step in, the item to put down or what the chosen one says. */
export function FindSettings({ finds, trigger, effects, sel, pick, adding, add, campaign, level, library, home, fresh, note }: {
  finds: UseFinds; trigger: Triggering; effects: Having; sel: string | null; pick: (key: string | null) => void; adding: Adding | null; add: (what: Adding | null) => void; campaign: boolean; level: string; library: Media; home: string; /** It was put down just now, so it's named next. */ fresh: string | null; note: string | null;
}) {
  const [asked, setAsked] = useState(""), [clearing, setClearing] = useState(false), chosen = finds.here.find((f) => f.key === sel), says = note && <p role="alert" className="m-0 text-small text-danger">{note}</p>;
  if (chosen) return <Chosen key={chosen.key} f={chosen} finds={finds} library={library} home={home} back={() => pick(null)} campaign={campaign} trigger={trigger} effects={effects} fresh={chosen.key === fresh} note={says} />;
  if (adding?.sort === "item") {
    const up = adding.what && "thing" in adding.what ? adding.what : null;
    return <PickItem title="Put an item on the map" from="Discoveries" finds={finds} chosen={up} choose={(o) => add({ sort: "item", what: o })} back={() => add(null)} campaign={campaign} here={level} says={up ? `Click the map to ${up.on ? "move" : "put"} ${up.name} there. Press Esc or go back to cancel.` : "Choose an item, then click the map to put it there."} note={says} />;
  }
  const q = asked.trim().toLowerCase(), found = finds.here.filter((f) => finds.called(f).toLowerCase().includes(q)).map((f, i) => ({ f, i })).sort((x, y) => finds.called(x.f).localeCompare(finds.called(y.f), undefined, { numeric: true }) || x.i - y.i).map((x) => x.f), n = finds.here.length;
  const kinds = (s: Sort) => finds.kinds.filter((k) => k.placed && k.sort === s), sorts = adding ? kinds(adding.sort) : [];
  return <>
    <h2 className="m-0 px-4 pb-3 pt-3 text-heading text-fg">Discoveries</h2>
    {!finds.ready ? <p className="m-0 px-4 text-small text-fg-secondary">This world’s system has no discoveries, items or loot for a level yet. Open the system once, and it does.</p> : <>
      <section aria-label="Put something on the map" className="flex flex-col gap-2.5 border-b border-line-subtle px-4 pb-4">
        <h3 className={H3}>Put something on the map</h3>
        <div className="grid grid-cols-3 gap-1.5">{SORTS.map((s) => { const on = adding?.sort === s; return <button key={s} type="button" aria-pressed={on} disabled={!kinds(s).length} onClick={() => { setClearing(false); add(on ? null : { sort: s, what: s === "item" ? null : kinds(s)[0]! }); }} className={`flex h-16 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[6px] border text-small font-semibold text-fg disabled:cursor-default disabled:opacity-45 ${on ? "border-amber bg-amber-tint" : "border-line bg-surface-2"}`}><SortIcon sort={s} size={20} />{SORT_NAMES[s]}</button>; })}</div>
        {adding && sorts.length > 1 && <Select aria-label="What it is" value={adding.what?.is} onChange={(e) => add({ ...adding, what: sorts.find((k) => k.is === e.target.value)! })}>{sorts.map((k) => <option key={k.is} value={k.is}>{nice(asWords(k.name))}</option>)}</Select>}
        {adding && <p className="m-0 text-small text-fg-secondary">Click the map to put {adding.sort === "loot" ? "loot" : "a discovery"} there. Press Esc to cancel.</p>}
      </section>
      <section aria-label="On this level" className="min-h-0 flex-1 overflow-auto px-4 pb-3 pt-3">
        <h3 className={`${H3} mb-1.5`}>On this level</h3>
        {!!n && <Input type="search" aria-label="Search this level" placeholder="Search this level" value={asked} onChange={(e) => setAsked(e.target.value)} />}
        <ul className="-mx-2 m-0 mt-1.5 list-none p-0">
          {!n && <li className="px-2 text-small text-fg-secondary">Nothing yet.</li>}
          {!!n && !found.length && <li className="px-2 text-small text-fg-secondary">Nothing here matches that.</li>}
          {found.map((f) => <li key={f.key}><button type="button" onClick={() => pick(f.key)} className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-[6px] border-0 bg-transparent px-2 text-left text-small text-fg hover:bg-surface-2"><SortIcon sort={finds.kind(f.is)!.sort as Sort} size={18} /><span className="min-w-0 flex-1 truncate">{finds.called(f)}</span></button></li>)}
        </ul>
      </section>
      <div className="flex flex-col gap-2 border-t border-line-subtle px-4 py-3 empty:hidden">
        {says}
        {!!n && (clearing ? (
          <div role="alertdialog" aria-label="Clear discoveries" className="flex flex-col gap-2.5 rounded-[6px] bg-danger-tint p-3">
            <p className="m-0 text-small text-fg">Take {n === 1 ? "the 1 thing there is to find" : `all ${n} things there are to find`} off this level? This can’t be undone.</p>
            <div className="flex gap-2"><Button kind="danger" onClick={() => { setClearing(false); finds.off(finds.here.map((f) => f.key)); }}>Clear {n === 1 ? "it" : "them all"}</Button><Button autoFocus onClick={() => setClearing(false)}>Keep {n === 1 ? "it" : "them"}</Button></div>
          </div>
        ) : <Button kind="danger" className="w-full" onClick={() => { setClearing(true); add(null); }}>Clear discoveries</Button>)}
      </div>
    </>}
  </>;
}
/** One step into the layer, with the way back to all of it. */
function Step({ title, from = "Discoveries", back, action, children }: { title: string; /** What it's one step into. */ from?: string; back: () => void; action?: ReactNode; children: ReactNode }) {
  return <>
    <div className="flex flex-col items-start gap-1.5 border-b border-line-subtle px-4 pb-3.5 pt-4">
      <button type="button" onClick={back} className="flex max-w-full cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-small text-fg-secondary hover:text-fg"><Icon name="back" className="size-3.5 shrink-0" /><span className="truncate">{from}</span></button>
      <div className="flex w-full items-baseline justify-between gap-3"><h2 className="m-0 min-w-0 truncate text-heading text-fg">{title}</h2>{action}</div>
    </div>
    <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-auto px-4 pb-4 pt-3.5">{children}</div>
  </>;
}
/** Which of the world's items it is. */
function PickItem({ title, from, finds, chosen, choose, back, campaign, here, says, note }: { title: string; from: string; finds: UseFinds; chosen: ItemOffer | null; choose: (o: ItemOffer) => void; back: () => void; campaign: boolean; /** The level or the discovery it goes in. */ here: string; says: string; note: ReactNode }) {
  const [query, setQuery] = useState(""), q = query.trim().toLowerCase(), could = finds.items.filter((o) => o.name.toLowerCase().includes(q));
  return (
    <Step title={title} from={from} back={back}>
      {finds.items.length ? <>
        <Input type="search" autoFocus aria-label="Search items" placeholder="Search items" value={query} onChange={(e) => setQuery(e.target.value)} />
        <ul className="m-0 list-none p-0">{could.map((o) => <li key={o.id}><button type="button" aria-pressed={o.id === chosen?.id} onClick={() => choose(o)} className={`flex h-9 w-full cursor-pointer items-center gap-2 rounded-[6px] border px-2.5 text-left text-small text-fg ${o.id === chosen?.id ? "border-amber bg-amber-tint" : "border-transparent bg-transparent hover:bg-surface-2"}`}><span className="min-w-0 flex-1 truncate">{o.name}</span>{o.on && <span className="max-w-[45%] shrink-0 truncate text-fg-secondary">{o.on.id === here ? "Here" : o.on.name}</span>}</button></li>)}</ul>
        {!could.length && <p className="m-0 text-small text-fg-secondary">No item matches that.</p>}
        {!!could.length && <p className="m-0 text-small text-fg-secondary">{says}</p>}
      </> : <p className="m-0 text-small text-fg-secondary">This {campaign ? "campaign" : "world"} has no items yet.</p>}
      {note}
    </Step>
  );
}
type Its = { f: Find; finds: UseFinds; library: Media; home: string; back: () => void; note: ReactNode };
const TICK = "m-0 mt-0.5 size-4 shrink-0 cursor-pointer accent-amber disabled:cursor-default";
/** What reveals a discovery, each on by itself, and who it's revealed to. The game master always can. */
function Reveals({ f, r, finds, trigger, from, back, note }: { f: Find; r: Reveal; finds: UseFinds; trigger: Triggering; from: string; back: () => void; note: ReactNode }) {
  const id = useId(), when = f.values[r.when.key], t = finds.partsOf(f.key, "trigger")[0], k = t && trigger.kind(t.is), area = t && k ? areaOf(k, t) : null, put = (values: Find["values"]) => finds.change(f.key, { ...f.values, ...values }), item = f.as === "carried" ? finds.find(f.in!) : undefined;
  const way = (name: string, help: string, on: boolean, flip: ((on: boolean) => void) | null, inner?: ReactNode) => (
    <div className={`rounded-[8px] border ${on && flip ? "border-amber bg-amber-tint/30" : "border-line"}`}>
      <label className={`flex gap-2.5 px-3 py-2.5 text-small text-fg ${flip ? "cursor-pointer" : ""}`}><input type="checkbox" className={TICK} checked={on} disabled={!flip} onChange={(e) => flip?.(e.target.checked)} /><span>{name}<span className="block text-[12px] leading-4 text-fg-secondary">{help}</span></span></label>
      {on && inner && <div className="flex flex-col gap-2 pb-3 pl-[38px] pr-3">{inner}</div>}
    </div>
  );
  return (
    <Step title="When it’s revealed" from={from} back={back}>
      {note}
      <p className="m-0 text-[12px] leading-4 text-fg-secondary">The first of these to happen reveals it.</p>
      <div className="flex flex-col gap-2">
        {item ? way("Item", `A character takes or uses ${finds.called(item)}`, when != null, (on) => put({ [r.when.key]: on ? r.when.choices[0]! : null }),
          <label className="grid grid-cols-[80px_minmax(0,1fr)] items-center gap-2 text-small text-fg">When<Select aria-label="When" value={String(when ?? "")} onChange={(e) => put({ [r.when.key]: e.target.value })}>{Object.entries(ITEM_WHEN).map(([v, says]) => <option key={v} value={v}>{says}</option>)}</Select></label>)
        : way("Proximity", "A character enters its area", !!t, (on) => { if (on) finds.give(f.key, "trigger", r.trigger.of[0]!); else if (t) finds.take(t.key); },
          t && k && <button type="button" onClick={() => trigger.show(t.key)} className="flex min-h-9 w-full cursor-pointer items-center gap-2 rounded-[6px] border border-line bg-surface-2 px-2.5 text-left text-small text-fg hover:border-line-strong"><span className="shrink-0 text-fg-secondary">Trigger</span><span className="min-w-0 flex-1 truncate">{String(t.values[nameKey(k) ?? ""] ?? "").trim() || <span className="text-fg-muted">Not named yet</span>}{!area && <span className="block text-[12px] leading-4 text-fg-secondary">No area yet</span>}</span><Icon name="back" className="size-3.5 shrink-0 rotate-180 text-fg-secondary" /></button>)}
        {way("GM’s discretion", "You reveal it when the moment is right", true, null)}
      </div>
      <Field id={`${id}-to`} label="Revealed to"><Select id={`${id}-to`} value={String(f.values[r.audience.key] ?? r.audience.starts ?? "")} onChange={(e) => put({ [r.audience.key]: e.target.value })}>{Object.entries(SHOWN_TO).map(([v, says]) => <option key={v} value={v}>{says}</option>)}</Select></Field>
    </Step>
  );
}
/** The one that's chosen, or, one step further in, when it's revealed, what sets it off, or one of the things that are in it, which is the same again. */
function Chosen({ f, campaign, fresh, trigger, effects, from, ...its }: Its & { campaign: boolean; fresh: boolean; trigger: Triggering; effects: Having; from?: string }) {
  const { finds } = its, [seen, setSeen] = useState(false), [open, setOpen] = useState<string | null>(null), [made, setMade] = useState<string | null>(null), [picking, setPicking] = useState(false), [when, setWhen] = useState(false), k = finds.kind(f.is)!, grants = finds.partsOf(f.key, "grant"), carried = finds.partsOf(f.key, "carried"), g = [...grants, ...carried].find((x) => x.key === open), name = finds.called(f), out = () => { setOpen(null); setPicking(false); };
  const show = (key: string) => { setPicking(false); setMade(key); setOpen(key); }, add = (what: FindKind | ItemOffer) => show(finds.grant(f.key, what));
  const t = finds.triggersOf(f.key).find((x) => x.key === trigger.open), set = t && trigger.kind(t.is);
  if (g) return <Chosen key={g.key} f={g} {...its} campaign={campaign} trigger={trigger} effects={effects} from={name} back={out} fresh={g.key === made} />;
  if (picking) return <PickItem title="Grant an item" from={name} finds={finds} chosen={null} choose={add} back={out} campaign={campaign} here={f.thing?.id ?? ""} says="Choose the item this discovery grants." note={its.note} />;
  if (t && set) {
    const gives = t.in !== f.key, close = () => { setWhen(!gives); setSeen(true); trigger.show(null); };
    return (
      <Step title="Trigger" from={gives ? name : "When it’s revealed"} back={close} action={!gives && <button type="button" onClick={() => { close(); finds.take(t.key); }} className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-small text-danger">Remove</button>}>
        {its.note}
        <TriggerFields p={t} k={set} library={its.library} home={its.home} unit={trigger.unit} tool={trigger.tool} draw={trigger.draw} change={finds.change} shapes={trigger.shapes} />
      </Step>
    );
  }
  if (when && k.reveal) return <Reveals f={f} r={k.reveal} finds={finds} trigger={trigger} from={name} back={() => { setWhen(false); setSeen(true); }} note={its.note} />;
  return <One f={f} k={k} {...its} from={from} fresh={fresh && !made && !seen} reveal={k.reveal ? () => setWhen(true) : undefined}>
    {k.grants && <Grants kinds={finds.kinds.filter((x) => k.grants!.of.includes(x.is))} targets={!!k.grants.targets.length} here={grants} finds={finds} open={setOpen} add={(x) => (x.sort === "item" ? setPicking(true) : add(x))} />}
    {k.cues && f.as !== "carried" && <Effects cues={k.cues} here={finds.partsOf(f.key, "cue")} owner={f.key} finds={finds} trigger={trigger} effects={effects} name={name} />}
    {k.carries && <Carries kinds={finds.kinds.filter((x) => k.carries!.of.includes(x.is))} here={carried} finds={finds} open={setOpen} add={(x) => show(finds.give(f.key, "carried", x.is))} />}
  </One>;
}
/** The discoveries in an item, one on a line with what reveals it, and a way to put another in it. */
function Carries({ kinds, here, finds, open, add }: { kinds: FindKind[]; here: Find[]; finds: UseFinds; open: (key: string) => void; add: (k: FindKind) => void }) {
  return (
    <section aria-label="Discoveries" className="flex flex-col gap-1.5 border-t border-line-subtle pt-3">
      <div className="flex items-center justify-between gap-2"><h3 className="m-0 text-body-strong text-fg">Discoveries</h3>{kinds.map((k) => <button key={k.is} type="button" onClick={() => add(k)} className="cursor-pointer border-0 bg-transparent px-0 py-1 text-small font-semibold text-amber">＋ Add {kinds.length > 1 ? nice(asWords(k.name)) : "a discovery"}</button>)}</div>
      <p className="m-0 -mt-1.5 text-[12px] leading-4 text-fg-muted">They go wherever it goes</p>
      {here.map((d) => { const k = finds.kind(d.is)!, blank = !(k.named && String(d.values[k.named] ?? "").trim()); return <button key={d.key} type="button" onClick={() => open(d.key)} className="flex w-full cursor-pointer items-center gap-2.5 rounded-[6px] border border-line bg-surface-2 px-2.5 py-1.5 text-left text-small text-fg hover:border-line-strong"><SortIcon sort="discovery" size={18} /><span className="min-w-0 flex-1"><span className={`block truncate ${blank ? "text-fg-muted" : ""}`}>{blank ? "Not named yet" : finds.called(d)}</span>{k.reveal && <span className="block text-[12px] leading-4 text-fg-secondary">{revealedBy(k.reveal, d.values, { carried: true, trigger: false }).by}</span>}</span><Icon name="back" className="size-3.5 shrink-0 rotate-180 text-fg-secondary" /></button>; })}
    </section>
  );
}
/** A menu under what opens it, for the keyboard too: `box` holds both. */
function useMenu() {
  const [menu, setMenu] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setMenu(false); };
    box.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [menu]);
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); setMenu(false); return box.current?.querySelector<HTMLElement>("[aria-haspopup]")?.focus(); }
    const by = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0, all = [...(box.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    if (by) { e.preventDefault(); all[(all.indexOf(document.activeElement as HTMLElement) + by + all.length) % all.length]?.focus(); }
  };
  return { menu, setMenu, box, keys: menu ? keys : undefined };
}
const CELL = "flex h-9 w-full cursor-pointer items-center gap-1.5 rounded-[6px] border border-line bg-surface-2 px-2.5 text-left text-small text-fg hover:border-line-strong", ITEM = "block w-full cursor-pointer truncate rounded-[4px] border-0 bg-transparent px-2.5 py-1.5 text-left text-small text-fg hover:bg-amber-tint focus-visible:bg-amber-tint";
/** What gives a discovery away: what sets it off, and the effect it has. It can have any number, and for now one is added here (Loren, 2027-01-01). */
function Effects({ cues, here, owner, ...its }: { cues: NonNullable<FindKind["cues"]>; here: Find[]; owner: string; finds: UseFinds; trigger: Triggering; effects: Having; /** What the discovery's called. */ name: string }) {
  const remove = (c: Find) => <button type="button" aria-label="Remove this effect" onClick={() => its.finds.take(c.key)} className="cursor-pointer self-end border-0 bg-transparent px-0 py-1 text-small text-danger">Remove</button>;
  return (
    <section aria-label="Effects" className="flex flex-col gap-1.5 border-t border-line-subtle pt-3">
      <div className="flex items-center justify-between"><h3 className="m-0 text-body-strong text-fg">Effects</h3>
        {here.length === 1 ? remove(here[0]!) : !here.length && <button type="button" onClick={() => its.finds.give(owner, "cue", cues.is)} className="cursor-pointer border-0 bg-transparent px-0 py-1 text-small font-semibold text-amber">＋ Add an effect</button>}
      </div>
      {here.map((c) => <Pair key={c.key} c={c} cues={cues} {...its}>{here.length > 1 && remove(c)}</Pair>)}
    </section>
  );
}
function Pair({ c, cues, finds, trigger, effects, name, children }: { c: Find; cues: NonNullable<FindKind["cues"]>; finds: UseFinds; trigger: Triggering; effects: Having; name: string; children: ReactNode }) {
  const { menu, setMenu, box, keys } = useMenu(), id = useId(), t = finds.partsOf(c.key, "trigger")[0], k = t && trigger.kind(t.is), e = effects.all.find((x) => x.id === c.values[cues.effect.key]);
  const all = [...effects.all].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })), called = (x: Fx) => x.name || "No name", at = t && k && String(t.values[nameKey(k) ?? ""] ?? "").trim();
  const choose = (is: string) => { const now = finds.find(c.key); if (now && now.values[cues.effect.key] !== is) finds.change(c.key, { ...now.values, [cues.effect.key]: is }); }, open = (how: { id: string } | { make: Fx["kind"] }) => { setMenu(false); effects.open(how, name, choose); };
  const label = "mb-1 block text-[12px] leading-4 text-fg-secondary", item = (says: string, does: () => void) => <button type="button" role="menuitem" onClick={does} className={ITEM}>{says}</button>;
  return <>
    <div className="grid grid-cols-2 gap-2">
      <div className="min-w-0"><span id={`${id}-t`} className={label}>Trigger</span>
        <button type="button" aria-labelledby={`${id}-t ${id}-ts`} onClick={() => trigger.show(t?.key ?? finds.give(c.key, "trigger", cues.trigger.of[0]!))} className={CELL}><span id={`${id}-ts`} className="min-w-0 flex-1 truncate">{at || (t && k && areaOf(k, t) ? <span className="text-fg-muted">No name</span> : "Set where")}</span><Icon name="back" className="size-3.5 shrink-0 rotate-180 text-fg-secondary" /></button></div>
      <div ref={box} className="relative min-w-0" onKeyDown={keys}><span id={`${id}-e`} className={label}>Effect</span>
        <button type="button" aria-haspopup="menu" aria-expanded={menu} aria-labelledby={`${id}-e ${id}-es`} onClick={() => setMenu(!menu)} className={`${CELL} ${menu ? "border-amber" : ""}`}><span id={`${id}-es`} className="min-w-0 flex-1 truncate">{e ? called(e) : "Choose one"}</span><Icon name="chevD" className="size-3.5 shrink-0 text-fg-secondary" /></button>
        {menu && <div ref={intoView} role="menu" aria-labelledby={`${id}-e`} className="absolute right-0 top-full z-10 mt-1 w-[286px] rounded-[6px] border border-amber bg-surface-2 p-1 shadow-lg">
          {!!all.length && <div className="mb-1 max-h-[220px] overflow-auto border-b border-line-subtle pb-1">{all.map((x) => <button key={x.id} type="button" role="menuitem" aria-current={x === e || undefined} onClick={() => { setMenu(false); choose(x.id); }} className={`${ITEM} flex items-center gap-2 ${x === e ? "bg-amber-tint" : ""}`}><span className="min-w-0 flex-1 truncate">{called(x)}</span><span className="shrink-0 text-fg-muted">{x.kind === "visual" ? "Visual" : "Audio"}{x.system && effects.from && ` · ${effects.from}`}</span></button>)}</div>}
          {e && item(`Open ${called(e)}…`, () => open({ id: e.id }))}
          {item("Create a visual effect…", () => open({ make: "visual" }))}
          {item("Create an audio effect…", () => open({ make: "audio" }))}
        </div>}
      </div>
    </div>
    {children}
  </>;
}
/** What a discovery grants, one on a line, and what it could grant besides. */
function Grants({ kinds, targets, here, finds, open, add }: { kinds: FindKind[]; targets: boolean; here: Find[]; finds: UseFinds; open: (key: string) => void; add: (k: FindKind) => void }) {
  const { menu, setMenu, box, keys } = useMenu(), label = (k: FindKind) => (kinds.filter((x) => x.sort === k.sort).length > 1 ? nice(asWords(k.name)) : GRANT_NAMES[k.sort as Granted]);
  return (
    <section aria-label="Grants" className="flex flex-col gap-1.5 border-t border-line-subtle pt-3">
      <div ref={box} className="relative flex items-center justify-between" onKeyDown={keys}>
        <h3 className="m-0 text-body-strong text-fg">Grants</h3>
        <button type="button" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} className="cursor-pointer border-0 bg-transparent px-0 py-1 text-small font-semibold text-amber">＋ Add a grant</button>
        {menu && <div ref={intoView} role="menu" aria-label="What it grants" className="absolute right-0 top-full z-10 w-[190px] rounded-[6px] border border-amber bg-surface-2 p-1 shadow-lg">{GRANTS.flatMap((s) => kinds.filter((k) => k.sort === s)).map((k) => {
          const none = k.sort === "modifier" && !targets;
          return <button key={k.is} type="button" role="menuitem" aria-disabled={none} onClick={() => { if (none) return; setMenu(false); add(k); }} className={`block w-full rounded-[4px] border-0 bg-transparent px-2.5 py-1.5 text-left text-small ${none ? "cursor-default text-fg-muted" : "cursor-pointer text-fg hover:bg-amber-tint focus-visible:bg-amber-tint"}`}>{label(k)}{none && <span className="block text-[12px] leading-4">Nothing a character has can be modified yet</span>}</button>;
        })}</div>}
      </div>
      {here.map((g) => { const k = finds.kind(g.is)!, blank = !(k.named ? String(g.values[k.named] ?? "").trim() : (k.value && g.values[k.value.key] != null) || (k.type && g.values[k.type.key])); return <button key={g.key} type="button" onClick={() => open(g.key)} className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-[6px] border border-line bg-surface-2 px-2.5 text-left text-small text-fg hover:border-line-strong"><span className="w-[74px] shrink-0 truncate text-fg-secondary">{label(k)}</span><span className={`min-w-0 flex-1 truncate ${blank ? "text-fg-muted" : ""}`}>{blank ? "Not filled in yet" : finds.called(g)}</span><Icon name="back" className="size-3.5 shrink-0 rotate-180 text-fg-secondary" /></button>; })}
    </section>
  );
}
/** Opened at the foot of a panel, it would be cut off. */
const intoView = (el: HTMLElement | null) => { el?.scrollIntoView({ block: "nearest" }); };

/** What a modifier changes, by its kind and then which one, and by how much. */
function Modifies({ f, finds, type, value, library, set }: { f: Find; finds: UseFinds; type: HeldBlank; value: HeldBlank; library: Media; set: (b: HeldBlank, s: string) => void }) {
  const id = useId(), all = finds.targetsOf(f), t = all.find((x) => x.type === f.values[type.key]), what = t && asWords(t.type), an = what && (/^[aeiou]/.test(what) ? "an " : "a ") + what, whole = !!t?.which.length;
  const says = (at: string, name: string, help: string) => <><label htmlFor={at} className="text-small text-fg-secondary">{name}</label><span id={`${at}-hint`} className="-mt-0.5 text-[12px] leading-4 text-fg-muted">{help}</span></>;
  return (
    <>
      <div className="flex flex-col gap-1">
        {says(`${id}-type`, "Modifies", "The kind of thing it changes")}
        <Select id={`${id}-type`} aria-describedby={`${id}-type-hint`} value={t?.type ?? ""} onChange={(e) => { finds.aim(f.key, { to: f.to, target: null }); set(type, e.target.value); }}>{!t && <option value="">—</option>}{all.map((x) => <option key={x.type} value={x.type}>{nice(asWords(x.type))}</option>)}</Select>
      </div>
      {whole && <div className="flex flex-col gap-1">
        {says(`${id}-which`, `Which ${what}`, t.later ? "Every character has these. For any other, choose when it’s revealed." : "Every character has these")}
        <Select id={`${id}-which`} aria-describedby={`${id}-which-hint`} value={f.target ?? ""} onChange={(e) => finds.aim(f.key, { to: f.to, target: e.target.value || null })}>{(!f.target || t.later) && <option value="">{t.later ? "Choose when it’s revealed" : `Choose ${an}`}</option>}{t.which.map((w) => <option key={w.value} value={w.value}>{w.label}</option>)}</Select>
      </div>}
      {t && !whole && <div className="flex flex-col gap-1 text-small text-fg-secondary">Which {what}<span className="-mt-0.5 text-[12px] leading-4 text-fg-muted">You choose when it’s revealed, from any they have then.</span></div>}
      {t && (!whole || t.later || f.target) && <div className="[&_label]:text-small"><HeldSetting id={`${id}-value`} b={{ ...value, label: nice(asWords(value.label)) }} library={library} value={f.values} set={(s) => set(value, s)} /></div>}
    </>
  );
}

/** What one of them is and what's said about it, each saved as it's changed; and who it goes to, when a discovery grants it. */
function One({ f, k, finds, library, home, from, back, fresh, note, reveal, children }: Its & { k: FindKind; from?: string; fresh: boolean; /** Opens when it's revealed. */ reveal?: () => void; children?: ReactNode }) {
  const id = useId(), { named, value, type, veracity, words } = k, set = (b: HeldBlank, s: string) => finds.change(f.key, { ...f.values, ...valuesFrom([b], { [b.key]: s }) }), hint = `${id}-hint`, found = k.sort === "discovery", how = k.reveal && revealedBy(k.reveal, f.values, { carried: f.as === "carried", trigger: !!finds.partsOf(f.key, "trigger").length }), to = f.to && f.to in GOES_TO ? f.to : "";
  const pick = (b: HeldBlank, at: string, hint?: string) => <Select id={at} aria-describedby={hint} value={String(f.values[b.key] ?? "")} onChange={(e) => set(b, e.target.value)}><option value="">—</option>{b.choices.map((c) => <option key={c} value={c}>{nice(asWords(c))}</option>)}</Select>;
  const choice = (b: HeldBlank) => <Field id={`${id}-${b.key}`} label={nice(asWords(b.label))}>{pick(b, `${id}-${b.key}`)}</Field>;
  return (
    <Step title={nice(asWords(k.name))} from={from} back={back} action={<button type="button" onClick={() => { back(); if (f.in) finds.take(f.key); else finds.off([f.key]); }} className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-small text-danger">{k.sort === "item" && !f.in ? "Take off the map" : "Remove"}</button>}>
      {note}
      {f.as === "grant" && <div className="flex flex-col gap-1 border-b border-line-subtle pb-3.5">
        <label htmlFor={`${id}-to`} className="text-small text-fg-secondary">Goes to</label>
        <span id={`${id}-to-hint`} className="-mt-0.5 text-[12px] leading-4 text-fg-muted">Who gets it from this discovery</span>
        <Select id={`${id}-to`} aria-describedby={`${id}-to-hint`} value={to} onChange={(e) => finds.aim(f.key, { to: e.target.value })}>{!to && <option value="">—</option>}{Object.entries(GOES_TO).map(([v, says]) => <option key={v} value={v}>{says}</option>)}</Select>
      </div>}
      {named && <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-small text-fg-secondary">{nice(asWords(k.blanks.find((b) => b.key === named)!.label))}</label>
        {found && <span id={hint} className="-mt-0.5 text-[12px] leading-4 text-fg-muted">Players see it once it’s revealed.</span>}
        <Input id={id} autoFocus={fresh && k.sort !== "item"} aria-describedby={found ? hint : undefined} maxLength={120} value={String(f.values[named] ?? "")} onChange={(e) => finds.change(f.key, { ...f.values, [named]: e.target.value || null }, true)} />
      </div>}
      {reveal && k.reveal && <button type="button" onClick={reveal} className="-mt-1 flex w-full cursor-pointer items-center gap-2 rounded-[6px] border border-line bg-surface-2 px-2.5 py-1 text-left text-small text-fg hover:border-line-strong"><span className="w-[74px] shrink-0 text-fg-secondary">Revealed</span><span className="min-w-0 flex-1">{how!.by}<span className="block text-[12px] leading-4 text-fg-secondary">{how!.to}</span></span><Icon name="back" className="size-3.5 shrink-0 rotate-180 text-fg-secondary" /></button>}
      {veracity && <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-true`} className="text-small text-fg-secondary">{nice(asWords(veracity.label))}</label>
        <span id={`${id}-true-hint`} className="-mt-0.5 text-[12px] leading-4 text-fg-muted">Known only by the GM</span>
        {pick(veracity, `${id}-true`, `${id}-true-hint`)}
      </div>}
      {k.sort === "modifier" && type && value ? <Modifies f={f} finds={finds} type={type} value={value} library={library} set={set} /> : (value || type) && <div className="grid grid-cols-2 gap-2 [&_label]:text-small">{value && <HeldSetting id={`${id}-value`} b={{ ...value, label: nice(asWords(value.label)) }} library={library} value={f.values} set={(s) => set(value, s)} />}{type && choice(type)}</div>}
      {words && <section aria-label={nice(asWords(words.label))} className="flex flex-col gap-3 border-t border-line-subtle pt-3.5"><h3 className="m-0 text-body-strong text-fg">{nice(asWords(words.label))}</h3><Described id={`${id}-says`} parts={words.parts} values={f.says} save={(part, s) => finds.say(f.key, part, s)} /></section>}
      {children}
      {k.more && f.thing && <Link href={`${home}/things/${f.thing.id}`} className="self-start text-small text-fg-secondary">Other fields</Link>}
    </Step>
  );
}
