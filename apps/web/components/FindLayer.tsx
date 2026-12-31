"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { HeldBlank, HeldThing, ScopeRef } from "@wanderlust/contracts";
import { numberedIn } from "@wanderlust/engine/system/numbered";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { Button, Field, Icon, Input, Select } from "@wanderlust/ui";
import { addPart, placeFind, saveHeld, takeOff } from "../app/holds-actions";
import { valuesFrom } from "../lib/held";
import type { Spot } from "../lib/level-board";
import { calledFind, SORT_NAMES, SORTS, type Find, type FindKind, type Finds, type ItemOffer, type Sort } from "../lib/level-finds";
import { changedSince } from "../lib/level-tokens";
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
      return !g ? f : { ...f, ...(newer(g.thing, f.thing) ? { thing: g.thing, values: g.values } : {}), ...(newer(g.placement, f.placement) ? { placement: g.placement, at: g.at } : {}), ...(newer(g.words, f.words) ? { words: g.words, says: g.says } : {}) };
    }), ...there.filter((g) => !all.some((f) => f.placement?.id === g.key))]);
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
    const o = "thing" in what ? what : undefined, mine = o && !o.copies && now.current.find((f) => f.thing?.id === o.id), k = kind(what.is)!;
    if (mine) { move(mine.key, at); return mine.key; }
    const key = crypto.randomUUID(), values: Values = o ? { ...o.thing.values, ...(o.copies && k.named ? { [k.named]: numberedIn(o.name, now.current.map((f) => calledFind(kind(f.is), f.values))) } : {}) } : Object.fromEntries(k.blanks.map((b) => [b.key, b.starts]));
    update((all) => [...all, { key, is: k.is, placement: null, thing: null, words: null, values, says: o?.words?.values ?? {}, at }]);
    where(o?.id, { id: level, name: "" });
    note(null);
    queue(async () => {
      const sent = find(key);
      if (!sent) return where(o?.id, o?.on ?? null); // Taken off before it was saved.
      const r = await placeFind(scope, level, o ? { from: o.id, at: sent.at } : { is: k.is, at: sent.at }).catch(lost);
      if (!r.ok) { where(o?.id, o?.on ?? null); update((all) => all.filter((f) => f.key !== key)); return note(r.message); }
      const { placement, thing, parts } = r.value, f = find(key), words = (k.words && parts.find((p) => p.id === thing.values[k.words!.key])) || null;
      seen.current.delete(placement.id);
      if (!f) return void (await takeOff(scope, level, [placement.id]));
      put(key, { placement, thing, words, values: changedSince(f.values, sent.values, thing.values), says: changedSince(f.says, sent.says, words?.values ?? {}) });
      if (f.at !== sent.at) move(key, { ...f.at });
      if (f.values !== sent.values) save(key);
    });
    return key;
  };
  const off = (keys: string[]) => {
    const all = now.current.filter((f) => keys.includes(f.key)), saved = all.filter((f) => f.placement), ids = saved.map((f) => f.placement!.id);
    for (const f of all) { clearTimeout(timers.current.get(f.key)); timers.current.delete(f.key); where(f.thing?.id, null); }
    ids.forEach((id) => gone.current.add(id));
    update((x) => x.filter((f) => !keys.includes(f.key)));
    note(null);
    if (saved.length) queue(async () => {
      const r = await takeOff(scope, level, ids).catch(lost);
      if (r.ok) return;
      ids.forEach((id) => gone.current.delete(id));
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
  const measured = (is: Map<string, HeldThing>) => update((all) => all.map((f) => { const p = f.placement && is.get(f.placement.id), at = p?.values[finds.position] as Spot | undefined; return p && at ? { ...f, placement: p, at } : f; }));
  const flush = () => [...timers.current.keys()].forEach(save);
  return { ready: !!given, here, items, kinds: finds.kinds, kind, find, place, move, off, change, say, measured, flush, called: (f: Find) => calledFind(kind(f.is), f.values), waiting: () => timers.current.size > 0 };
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
const H3 = "m-0 text-small font-semibold text-fg-secondary";


/** The Discoveries layer: what can be put down and what's there, or, one step in, the item to put down or what the chosen one says. */
export function FindSettings({ finds, sel, pick, adding, add, campaign, level, library, home, fresh, note }: {
  finds: UseFinds; sel: string | null; pick: (key: string | null) => void; adding: Adding | null; add: (what: Adding | null) => void; campaign: boolean; level: string; library: Media; home: string; /** It was put down just now, so it's named next. */ fresh: string | null; note: string | null;
}) {
  const [asked, setAsked] = useState(""), [clearing, setClearing] = useState(false), chosen = finds.here.find((f) => f.key === sel), says = note && <p role="alert" className="m-0 text-small text-danger">{note}</p>;
  if (chosen) return <One key={chosen.key} f={chosen} k={finds.kind(chosen.is)!} finds={finds} library={library} home={home} back={() => pick(null)} fresh={chosen.key === fresh} note={says} />;
  if (adding?.sort === "item") return <PutItem finds={finds} chosen={adding.what} choose={(o) => add({ sort: "item", what: o })} back={() => add(null)} campaign={campaign} level={level} note={says} />;
  const q = asked.trim().toLowerCase(), found = finds.here.filter((f) => finds.called(f).toLowerCase().includes(q)).map((f, i) => ({ f, i })).sort((x, y) => finds.called(x.f).localeCompare(finds.called(y.f), undefined, { numeric: true }) || x.i - y.i).map((x) => x.f), n = finds.here.length;
  const kinds = (s: Sort) => finds.kinds.filter((k) => k.sort === s), sorts = adding ? kinds(adding.sort) : [];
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
          {found.map((f) => <li key={f.key}><button type="button" onClick={() => pick(f.key)} className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-[6px] border-0 bg-transparent px-2 text-left text-small text-fg hover:bg-surface-2"><SortIcon sort={finds.kind(f.is)!.sort} size={18} /><span className="min-w-0 flex-1 truncate">{finds.called(f)}</span></button></li>)}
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
function Step({ title, back, action, children }: { title: string; back: () => void; action?: ReactNode; children: ReactNode }) {
  return <>
    <div className="flex flex-col items-start gap-1.5 border-b border-line-subtle px-4 pb-3.5 pt-4">
      <button type="button" onClick={back} className="flex cursor-pointer items-center gap-1.5 border-0 bg-transparent p-0 text-small text-fg-secondary hover:text-fg"><Icon name="back" className="size-3.5" />Discoveries</button>
      <div className="flex w-full items-baseline justify-between gap-3"><h2 className="m-0 min-w-0 truncate text-heading text-fg">{title}</h2>{action}</div>
    </div>
    <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-auto px-4 pb-4 pt-3.5">{children}</div>
  </>;
}
/** Which of the world's items goes on the map. */
function PutItem({ finds, chosen, choose, back, campaign, level, note }: { finds: UseFinds; chosen: Adding["what"]; choose: (o: ItemOffer) => void; back: () => void; campaign: boolean; level: string; note: ReactNode }) {
  const [query, setQuery] = useState(""), q = query.trim().toLowerCase(), could = finds.items.filter((o) => o.name.toLowerCase().includes(q)), up = chosen && "thing" in chosen ? chosen : null;
  return (
    <Step title="Put an item on the map" back={back}>
      {finds.items.length ? <>
        <Input type="search" autoFocus aria-label="Search items" placeholder="Search items" value={query} onChange={(e) => setQuery(e.target.value)} />
        <ul className="m-0 list-none p-0">{could.map((o) => <li key={o.id}><button type="button" aria-pressed={o.id === up?.id} onClick={() => choose(o)} className={`flex h-9 w-full cursor-pointer items-center gap-2 rounded-[6px] border px-2.5 text-left text-small text-fg ${o.id === up?.id ? "border-amber bg-amber-tint" : "border-transparent bg-transparent hover:bg-surface-2"}`}><span className="min-w-0 flex-1 truncate">{o.name}</span>{o.on && <span className="shrink-0 text-fg-secondary">{o.on.id === level ? "Here" : o.on.name}</span>}</button></li>)}</ul>
        {!could.length && <p className="m-0 text-small text-fg-secondary">No item matches that.</p>}
        {!!could.length && <p className="m-0 text-small text-fg-secondary">{up ? `Click the map to ${up.on ? "move" : "put"} ${up.name} there. Press Esc or go back to cancel.` : "Choose an item, then click the map to put it there."}</p>}
      </> : <p className="m-0 text-small text-fg-secondary">This {campaign ? "campaign" : "world"} has no items yet.</p>}
      {note}
    </Step>
  );
}
/** What one of them is and what's said about it, each saved as it's changed. */
function One({ f, k, finds, library, home, back, fresh, note }: { f: Find; k: FindKind; finds: UseFinds; library: Media; home: string; back: () => void; fresh: boolean; note: ReactNode }) {
  const id = useId(), { named, value, type, words } = k, set = (b: HeldBlank, s: string) => finds.change(f.key, { ...f.values, ...valuesFrom([b], { [b.key]: s }) }), hint = `${id}-hint`;
  return (
    <Step title={nice(asWords(k.name))} back={back} action={<button type="button" onClick={() => { back(); finds.off([f.key]); }} className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-small text-danger">{k.sort === "item" ? "Take off the map" : "Remove"}</button>}>
      {note}
      {named && <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-small text-fg-secondary">Name</label>
        {k.sort === "discovery" && <span id={hint} className="-mt-0.5 text-[12px] leading-4 text-fg-muted">Players see it once it’s revealed.</span>}
        <Input id={id} autoFocus={fresh && k.sort === "discovery"} aria-describedby={k.sort === "discovery" ? hint : undefined} maxLength={120} value={String(f.values[named] ?? "")} onChange={(e) => finds.change(f.key, { ...f.values, [named]: e.target.value || null }, true)} />
      </div>}
      {(value || type) && <div className="grid grid-cols-2 gap-2">{value && <HeldSetting id={`${id}-value`} b={{ ...value, label: nice(asWords(value.label)) }} library={library} value={f.values} set={(s) => set(value, s)} />}{type && <Field id={`${id}-type`} label={nice(asWords(type.label))}><Select value={String(f.values[type.key] ?? "")} onChange={(e) => set(type, e.target.value)}><option value="">—</option>{type.choices.map((c) => <option key={c} value={c}>{nice(asWords(c))}</option>)}</Select></Field>}</div>}
      {words && <section aria-label={nice(asWords(words.label))} className="flex flex-col gap-3 border-t border-line-subtle pt-3.5"><h3 className="m-0 text-body-strong text-fg">{nice(asWords(words.label))}</h3><Described id={`${id}-says`} parts={words.parts} values={f.says} save={(part, s) => finds.say(f.key, part, s)} /></section>}
      {k.more && f.thing && <Link href={`${home}/things/${f.thing.id}`} className="self-start text-small text-fg-secondary">Other fields</Link>}
    </Step>
  );
}
