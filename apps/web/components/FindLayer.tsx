"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { HeldBlank, HeldThing, ScopeRef } from "@wanderlust/contracts";
import { numberedIn } from "@wanderlust/engine/system/numbered";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { Button, Field, Icon, Input, Select } from "@wanderlust/ui";
import { addGrant, addPart, placeFind, saveHeld, takeOff } from "../app/holds-actions";
import { valuesFrom } from "../lib/held";
import type { Spot } from "../lib/level-board";
import { calledFind, FIRST_TO, GOES_TO, GRANT_NAMES, GRANTS, type Granted, SORT_NAMES, SORTS, type Find, type FindKind, type Finds, ITEM_WHEN, type ItemOffer, type Reveal, revealedBy, SHOWN_TO, type Sort } from "../lib/level-finds";
import { changedSince, idsIn } from "../lib/level-tokens";
import { Described } from "./Described";
import type { Media } from "./HeldControl";
import { HeldSetting } from "./HeldSetting";

/** What the map editor's Discoveries layer is made of: what there is to find on the level, putting more there, and what each says. */
const LOST = "That wasn’t saved. Check your connection, then try again.", lost = () => ({ ok: false as const, message: LOST });
type Values = HeldThing["values"];
const NONE: Finds = { position: "", kinds: [], here: [], items: [] };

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
    update((all) => [...all.filter((f) => !f.placement || there.some((g) => g.key === f.placement!.id) || !had.has(f.placement.id)).map((f) => {
      const g = there.find((x) => x.key === f.placement?.id), newer = (a: HeldThing | null, b: HeldThing | null) => !!a && (!b || a.revision > b.revision);
      return !g ? f : { ...f, ...(newer(g.thing, f.thing) ? { thing: g.thing, values: g.values } : {}), ...(newer(g.placement, f.placement) ? { placement: g.placement, at: g.at, to: g.to, target: g.target } : {}), ...(newer(g.words, f.words) ? { words: g.words, says: g.says } : {}) };
    }), ...there.filter((g) => !all.some((f) => f.placement?.id === g.key)).map((g) => (g.in ? { ...g, in: all.find((f) => f.placement?.id === g.in)?.key ?? g.in } : g))]);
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
  /** What a discovery has now for what it grants: whatever else of it was changed meanwhile stays. */
  const having = (key: string, discovery: HeldThing) => { const f = find(key), g = f && kind(f.is)?.grants?.key; if (f && g) put(key, { thing: discovery, values: { ...f.values, [g]: discovery.values[g] ?? null } }); };
  /** One that isn't copied was moved here, so it's nowhere else. */
  const moved = (o: ItemOffer | undefined, key: string) => { if (!o || o.copies) return; const was = now.current.find((f) => f.key !== key && f.thing?.id === o.id); if (!was) return; update((all) => all.filter((f) => f !== was)); if (was.placement) gone.current.add(was.placement.id); };
  /** A discovery grants this: a new one of a kind, or one the world has. */
  const grant = (discovery: string, what: FindKind | ItemOffer): string => {
    const o = "thing" in what ? what : undefined, k = kind(what.is)!, mine = o && !o.copies && now.current.find((f) => f.thing?.id === o.id && f.in === discovery);
    if (mine) return mine.key;
    const key = crypto.randomUUID(), to = FIRST_TO[k.sort as Granted], values: Values = o ? o.thing.values : Object.fromEntries(k.blanks.map((b) => [b.key, b.starts])), says = o?.words?.values ?? {}; // What it starts as: whatever isn't that by the time it's made was changed here.
    update((all) => [...all, { key, is: k.is, placement: null, thing: null, words: null, values, says, at: { x: 0, y: 0 }, in: discovery, to, target: null }]);
    note(null);
    queue(async () => {
      const sent = find(key), d = find(discovery);
      if (!sent || !d?.thing) return;
      const r = await addGrant(scope, d.thing.id, { ...(o ? { from: o.id } : { is: k.is }), to: sent.to ?? to }).catch(lost);
      if (!r.ok) { update((all) => all.filter((f) => f.key !== key)); return note(r.message); }
      const { discovery: has, grant: placement, thing, parts } = r.value, f = find(key), words = (k.words && parts.find((p) => p.id === thing.values[k.words!.key])) || null;
      having(discovery, has);
      moved(o, key);
      if (o) where(o.id, { id: has.id, name: has.name });
      seen.current.delete(placement.id);
      if (!f) return void (await ungrant(discovery, placement.id));
      put(key, { placement, thing, words, values: changedSince(f.values, values, thing.values), says: changedSince(f.says, says, words?.values ?? {}) });
      if (f.to !== sent.to || f.target) aim(key, { to: f.to, target: f.target });
      if (f.values !== values) save(key);
    });
    return key;
  };
  const ungrant = async (discovery: string, id: string) => {
    const d = find(discovery), g = d && kind(d.is)?.grants?.key;
    if (!d?.thing || !g) return null;
    gone.current.add(id);
    const r = await saveHeld(scope, d.thing, { ...d.thing.values, [g]: idsIn(d.thing.values[g]).filter((x) => x !== id) }, true).catch(lost);
    if (r.ok) having(discovery, r.value); else gone.current.delete(id);
    return r.ok ? null : r.message;
  };
  /** A discovery no longer grants this. */
  const take = (key: string) => {
    const was = find(key);
    if (!was?.in) return;
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    where(was.thing?.id, null);
    update((all) => all.filter((f) => f.key !== key));
    note(null);
    if (was.placement) queue(async () => { const bad = await ungrant(was.in!, was.placement!.id); if (bad) { where(was.thing?.id, { id: find(was.in!)?.thing?.id ?? "", name: "" }); back(was, bad); } });
  };
  const off = (keys: string[]) => {
    // What a discovery grants goes with it.
    const all = now.current.filter((f) => keys.includes(f.key) || keys.includes(f.in ?? "")), saved = all.filter((f) => f.placement), ids = saved.filter((f) => !f.in).map((f) => f.placement!.id);
    for (const f of all) { clearTimeout(timers.current.get(f.key)); timers.current.delete(f.key); where(f.thing?.id, null); }
    saved.forEach((f) => gone.current.add(f.placement!.id));
    update((x) => x.filter((f) => !all.includes(f)));
    note(null);
    if (ids.length) queue(async () => {
      const r = await takeOff(scope, level, ids).catch(lost);
      if (r.ok) return;
      saved.forEach((f) => gone.current.delete(f.placement!.id));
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
  /** After the level's measured anew: where each is now. */
  const measured = (is: Map<string, HeldThing>) => update((all) => all.map((f) => { const p = f.placement && is.get(f.placement.id), at = p?.values[finds.position] as Spot | undefined; return p && at && !f.in ? { ...f, placement: p, at } : f; }));
  const flush = () => [...timers.current.keys()].forEach(save);
  /** What a modifier can change, and which of it this one does. */
  const targetsOf = (f: Find) => (f.in ? kind(find(f.in)?.is ?? "")?.grants?.targets : undefined) ?? [], targetOf = (f: Find) => targetsOf(f).flatMap((t) => t.which).find((w) => w.value === f.target);
  return { ready: !!given, here: here.filter((f) => !f.in), grantsOf: (key: string) => here.filter((f) => f.in === key), grant, aim, targetsOf, take, items, kinds: finds.kinds, kind, find, place, move, off, change, say, measured, flush, called: (f: Find) => calledFind(kind(f.is), f.values, targetOf(f)?.label), waiting: () => timers.current.size > 0 };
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

/** How near reveals one, until the game master says how near. */
const NEAR = 10;
/** What's put down next: a new one of a kind, or an item once it's chosen. */
export type Adding = { sort: Sort; what: FindKind | ItemOffer | null };
const H3 = "m-0 text-small font-semibold text-fg-secondary";


/** The Discoveries layer: what can be put down and what's there, or, one step in, the item to put down or what the chosen one says. */
export function FindSettings({ finds, sel, pick, adding, add, campaign, level, library, home, unit, fresh, note }: {
  finds: UseFinds; /** What the map is measured in. */ unit: string; sel: string | null; pick: (key: string | null) => void; adding: Adding | null; add: (what: Adding | null) => void; campaign: boolean; level: string; library: Media; home: string; /** It was put down just now, so it's named next. */ fresh: string | null; note: string | null;
}) {
  const [asked, setAsked] = useState(""), [clearing, setClearing] = useState(false), chosen = finds.here.find((f) => f.key === sel), says = note && <p role="alert" className="m-0 text-small text-danger">{note}</p>;
  if (chosen) return <Chosen key={chosen.key} f={chosen} finds={finds} library={library} home={home} back={() => pick(null)} campaign={campaign} unit={unit} fresh={chosen.key === fresh} note={says} />;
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
function Reveals({ f, r, finds, unit, from, back, campaign, note }: { f: Find; r: Reveal; finds: UseFinds; unit: string; from: string; back: () => void; campaign: boolean; note: ReactNode }) {
  const id = useId(), near = f.values[r.within.key], by = f.values[r.by.key], [item, setItem] = useState(by != null), put = (values: Find["values"]) => finds.change(f.key, { ...f.values, ...values }), line = "grid grid-cols-[80px_minmax(0,1fr)] items-center gap-2 text-small text-fg";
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
        {way("Proximity", "A character comes near it", near != null, (on) => put({ [r.within.key]: on ? NEAR : null }),
          <label className="grid grid-cols-[80px_64px_1fr] items-center gap-2 text-small text-fg">Within<Input aria-label={`Within, in ${unit}`} key={String(near)} type="number" min={1} defaultValue={String(near ?? "")} onBlur={(e) => { const n = Number(e.target.value); if (n > 0) { if (n !== near) put({ [r.within.key]: n }); } else e.target.value = String(near ?? ""); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} /><span className="text-fg-secondary">{unit} of it</span></label>)}
        {way("Item", "A character takes or uses an item", item, (on) => { setItem(on); if (!on && by != null) put({ [r.by.key]: null }); },
          finds.items.length ? <>
            <label className={line}>Item<Select aria-label="Item" value={String(by ?? "")} onChange={(e) => put({ [r.by.key]: e.target.value || null })}>{by == null && <option value="">Choose an item</option>}{finds.items.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></label>
            <label className={line}>When<Select aria-label="When" value={String(f.values[r.when.key] ?? r.when.starts ?? "")} onChange={(e) => put({ [r.when.key]: e.target.value })}>{Object.entries(ITEM_WHEN).map(([v, says]) => <option key={v} value={v}>{says}</option>)}</Select></label>
          </> : <p className="m-0 text-small text-fg-secondary">This {campaign ? "campaign" : "world"} has no items yet.</p>)}
        {way("GM’s discretion", "You reveal it when the moment is right", true, null)}
      </div>
      <Field id={`${id}-to`} label="Revealed to"><Select id={`${id}-to`} value={String(f.values[r.audience.key] ?? r.audience.starts ?? "")} onChange={(e) => put({ [r.audience.key]: e.target.value })}>{Object.entries(SHOWN_TO).map(([v, says]) => <option key={v} value={v}>{says}</option>)}</Select></Field>
    </Step>
  );
}
/** The one that's chosen, or, one step further in, when it's revealed, one of the things a discovery grants or the item it's about to. */
function Chosen({ f, campaign, fresh, unit, ...its }: Its & { campaign: boolean; fresh: boolean; unit: string }) {
  const { finds } = its, [seen, setSeen] = useState(false), [open, setOpen] = useState<string | null>(null), [made, setMade] = useState<string | null>(null), [picking, setPicking] = useState(false), [when, setWhen] = useState(false), k = finds.kind(f.is)!, inIt = finds.grantsOf(f.key), g = inIt.find((x) => x.key === open), name = finds.called(f), out = () => { setOpen(null); setPicking(false); };
  const add = (what: FindKind | ItemOffer) => { const key = finds.grant(f.key, what); setPicking(false); setMade(key); setOpen(key); };
  if (g) return <One key={g.key} f={g} k={finds.kind(g.is)!} {...its} from={name} back={out} fresh={g.key === made} />;
  if (picking) return <PickItem title="Grant an item" from={name} finds={finds} chosen={null} choose={add} back={out} campaign={campaign} here={f.thing?.id ?? ""} says="Choose the item this discovery grants." note={its.note} />;
  if (when && k.reveal) return <Reveals f={f} r={k.reveal} finds={finds} unit={unit} from={name} back={() => { setWhen(false); setSeen(true); }} campaign={campaign} note={its.note} />;
  return <One f={f} k={k} {...its} fresh={fresh && !made && !seen} reveal={k.reveal ? () => setWhen(true) : undefined}>{k.grants && <Grants kinds={finds.kinds.filter((x) => k.grants!.of.includes(x.is))} targets={!!k.grants.targets.length} here={inIt} finds={finds} open={setOpen} add={(x) => (x.sort === "item" ? setPicking(true) : add(x))} />}</One>;
}
/** What a discovery grants, one on a line, and what it could grant besides. */
function Grants({ kinds, targets, here, finds, open, add }: { kinds: FindKind[]; targets: boolean; here: Find[]; finds: UseFinds; open: (key: string) => void; add: (k: FindKind) => void }) {
  const [menu, setMenu] = useState(false), box = useRef<HTMLDivElement>(null), label = (k: FindKind) => (kinds.filter((x) => x.sort === k.sort).length > 1 ? nice(asWords(k.name)) : GRANT_NAMES[k.sort as Granted]);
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
  return (
    <section aria-label="Grants" className="flex flex-col gap-1.5 border-t border-line-subtle pt-3">
      <div ref={box} className="relative flex items-center justify-between" onKeyDown={menu ? keys : undefined}>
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
  const id = useId(), { named, value, type, veracity, words } = k, set = (b: HeldBlank, s: string) => finds.change(f.key, { ...f.values, ...valuesFrom([b], { [b.key]: s }) }), hint = `${id}-hint`, found = k.sort === "discovery", to = f.to && f.to in GOES_TO ? f.to : "";
  const pick = (b: HeldBlank, at: string, hint?: string) => <Select id={at} aria-describedby={hint} value={String(f.values[b.key] ?? "")} onChange={(e) => set(b, e.target.value)}><option value="">—</option>{b.choices.map((c) => <option key={c} value={c}>{nice(asWords(c))}</option>)}</Select>;
  const choice = (b: HeldBlank) => <Field id={`${id}-${b.key}`} label={nice(asWords(b.label))}>{pick(b, `${id}-${b.key}`)}</Field>;
  return (
    <Step title={nice(asWords(k.name))} from={from} back={back} action={<button type="button" onClick={() => { back(); if (f.in) finds.take(f.key); else finds.off([f.key]); }} className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-small text-danger">{k.sort === "item" && !f.in ? "Take off the map" : "Remove"}</button>}>
      {note}
      {f.in && <div className="flex flex-col gap-1 border-b border-line-subtle pb-3.5">
        <label htmlFor={`${id}-to`} className="text-small text-fg-secondary">Goes to</label>
        <span id={`${id}-to-hint`} className="-mt-0.5 text-[12px] leading-4 text-fg-muted">Who gets it from this discovery</span>
        <Select id={`${id}-to`} aria-describedby={`${id}-to-hint`} value={to} onChange={(e) => finds.aim(f.key, { to: e.target.value })}>{!to && <option value="">—</option>}{Object.entries(GOES_TO).map(([v, says]) => <option key={v} value={v}>{says}</option>)}</Select>
      </div>}
      {named && <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-small text-fg-secondary">{nice(asWords(k.blanks.find((b) => b.key === named)!.label))}</label>
        {found && <span id={hint} className="-mt-0.5 text-[12px] leading-4 text-fg-muted">Players see it once it’s revealed.</span>}
        <Input id={id} autoFocus={fresh && k.sort !== "item"} aria-describedby={found ? hint : undefined} maxLength={120} value={String(f.values[named] ?? "")} onChange={(e) => finds.change(f.key, { ...f.values, [named]: e.target.value || null }, true)} />
      </div>}
      {reveal && k.reveal && <button type="button" onClick={reveal} className="-mt-1 flex w-full cursor-pointer items-center gap-2 rounded-[6px] border border-line bg-surface-2 px-2.5 py-1 text-left text-small text-fg hover:border-line-strong"><span className="w-[74px] shrink-0 text-fg-secondary">Revealed</span><span className="min-w-0 flex-1">{revealedBy(k.reveal, f.values).by}<span className="block text-[12px] leading-4 text-fg-secondary">{revealedBy(k.reveal, f.values).to}</span></span><Icon name="back" className="size-3.5 shrink-0 rotate-180 text-fg-secondary" /></button>}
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
