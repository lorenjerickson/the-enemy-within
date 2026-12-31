"use client";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { HeldBlank, HeldThing, HeldValue, MediaAsset, ScopeRef } from "@wanderlust/contracts";
import type { Shape } from "@wanderlust/engine/system/area";
import { numberedIn } from "@wanderlust/engine/system/numbered";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { Button, Field, Input, Select } from "@wanderlust/ui";
import { addPart, offTheMap, putOn, saveHeld, whatsIn } from "../app/holds-actions";
import { valuesFrom } from "../lib/held";
import type { Spot } from "../lib/level-board";
import { idsIn, insideOf, changedSince, isPlayers, keyIn, nameOf, offered, under, type Cast, type Kin, type Offer, type Token, type Who } from "../lib/level-tokens";
import type { Media } from "./HeldEditor";
import { HeldSetting, plainly } from "./HeldSetting";
import { ShapeIcon } from "./LightLayer";
import { MediaField } from "./MediaField";

/** What the map editor's Tokens layer is made of: who's on the level, each drawn as big as a token is, who else can be put there, and what each is set to. */
const told = (b: HeldBlank) => nice(asWords(b.label)), LOST = "That wasn’t saved. Check your connection, then try again.";
type Values = HeldThing["values"];

/** Everyone on the level as it is now. It's saved behind, in the order it was done, through the editor's own `queue`. */
export function useTokens({ scope, level, cast, idle, queue, note }: { scope: ScopeRef; level: string; cast: Cast; /** Whether nothing is on its way. */ idle: () => boolean; queue: (does: () => Promise<void>) => void; note: (says: string | null) => void }) {
  const [here, setHere] = useState(cast.here), now = useRef(cast.here), [offers, setOffers] = useState(cast.offers), [parts, setParts] = useState(cast.parts), own = useRef(cast.parts), timers = useRef(new Map<string, ReturnType<typeof setTimeout>>()), seen = useRef(new Set(cast.here.map((t) => t.key))), gone = useRef(new Set<string>());
  const kin = (is: string) => cast.kin.find((k) => k.is === is), update = (to: (all: Token[]) => Token[]) => setHere((now.current = to(now.current))), find = (key: string) => now.current.find((t) => t.key === key), put = (key: string, to: Partial<Token>) => update((all) => all.map((t) => (t.key === key ? { ...t, ...to } : t)));
  const keep = (t: HeldThing) => setParts((own.current = { ...own.current, [t.id]: t })), where = (id: string, on: Offer["on"]) => setOffers((all) => all.map((o) => (o.id === id && !o.copies ? { ...o, on } : o)));
  // What's on the level by now, changed here or somewhere else.
  useEffect(() => {
    if (!idle() || timers.current.size) return;
    const had = new Set(seen.current), given = cast.here.filter((t) => !gone.current.has(t.key));
    given.forEach((t) => seen.current.add(t.key));
    update((all) => [...all.filter((t) => !t.thing || given.some((g) => g.key === t.thing!.id) || !had.has(t.thing.id)).map((t) => {
      const g = given.find((x) => x.key === t.thing?.id), newer = (a: HeldThing | null | undefined, b: HeldThing | null) => !!a && (!b || a.revision > b.revision);
      return !g ? t : { ...t, ...(newer(g.thing, t.thing) ? { thing: g.thing, values: g.values } : {}), ...(newer(g.token, t.token) ? { token: g.token, at: g.at, art: g.art } : {}) };
    }), ...given.filter((g) => !all.some((t) => t.thing?.id === g.key))]);
    setOffers(cast.offers);
    setParts((own.current = cast.parts));
  }, [cast]); // eslint-disable-line react-hooks/exhaustive-deps
  /** What was saved, with what's been changed here since that was sent. */
  const settle = (key: string, r: { thing: HeldThing; token: HeldThing | null }, sent: Token) => { const t = find(key); if (t) put(key, { thing: r.thing, token: r.token, values: changedSince(t.values, sent.values, r.thing.values) }); };
  const back = (key: string, was: Token | undefined, says: string) => { update((all) => (was ? (all.some((t) => t.key === key) ? all.map((t) => (t.key === key ? was : t)) : [...all, was]) : all.filter((t) => t.key !== key))); note(says); };
  const on = (is: string, at: Spot) => ({ level: { id: level, field: kin(is)!.field }, at });
  const move = (key: string, at: Spot) => {
    const was = find(key);
    if (!was) return;
    put(key, { at });
    note(null);
    queue(async () => {
      const t = find(key);
      if (!t?.thing || t.at !== at) return; // Moved again since, or taken off.
      const r = await putOn(scope, t.thing.id, on(t.is, at)).catch(() => ({ ok: false as const, message: LOST }));
      if (r.ok) settle(key, r.value, { ...t, values: t.thing.values }); else back(key, was, r.message);
    });
  };
  /** Puts someone down there: another of a creature, or a character, wherever they were. */
  const place = (o: Offer, at: Spot) => {
    const mine = !o.copies && now.current.find((t) => t.thing?.id === o.id || t.key === o.id), k = kin(o.is)!;
    if (mine) return move(mine.key, at);
    const key = o.copies ? crypto.randomUUID() : o.id, name = k.blanks.find((b) => b.key === "name" && b.type === "text")?.key, called = o.copies ? numberedIn(o.name, now.current.map((t) => nameOf(kin(t.is), t.values))) : o.name;
    update((all) => [...all, { key, is: o.is, thing: null, token: null, values: { ...o.thing.values, ...(name ? { [name]: called } : {}) }, at, art: o.art }]);
    gone.current.delete(o.id);
    where(o.id, { id: level, name: "" });
    note(null);
    queue(async () => {
      const sent = find(key);
      if (!sent) return; // Taken off before it was saved.
      const r = await putOn(scope, o.id, on(o.is, sent.at)).catch(() => ({ ok: false as const, message: LOST }));
      if (!r.ok) { where(o.id, o.on); return back(key, undefined, r.message); }
      seen.current.delete(r.value.thing.id);
      const t = find(key);
      if (!t) return void (await putOn(scope, r.value.thing.id, null));
      settle(key, r.value, sent);
      // A copy has its own of what it was given.
      const its = k.blanks.filter((b) => b.type === "pick" && b.token !== "token").flatMap((b) => idsIn(r.value.thing.values[b.key])).filter((id) => !own.current[id]);
      if (its.length) (await whatsIn(scope, its).catch(() => [])).forEach(keep);
      if (t.at !== sent.at) await putOn(scope, r.value.thing.id, on(o.is, t.at)).then((m) => m.ok && settle(key, m.value, { ...t, values: r.value.thing.values }));
    });
  };
  const off = (keys: string[]) => {
    const all = now.current.filter((t) => keys.includes(t.key));
    for (const t of all) { clearTimeout(timers.current.get(t.key)); timers.current.delete(t.key); if (t.thing) { gone.current.add(t.thing.id); where(t.thing.id, null); } }
    update((x) => x.filter((t) => !keys.includes(t.key)));
    note(null);
    const saved = all.filter((t) => t.thing);
    if (saved.length) queue(async () => {
      const ids = saved.map((t) => t.thing!.id), r = await offTheMap(scope, ids).catch(() => ({ left: ids, message: LOST }));
      for (const t of saved) if (r.left.includes(t.thing!.id)) { gone.current.delete(t.thing!.id); where(t.thing!.id, { id: level, name: "" }); back(t.key, t, r.message); }
    });
  };
  const save = (key: string) => {
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    queue(async () => {
      const t = find(key);
      if (!t?.thing || JSON.stringify(t.values) === JSON.stringify(t.thing.values)) return;
      const r = await saveHeld(scope, t.thing, t.values, true).catch(() => ({ ok: false as const, message: LOST }));
      if (r.ok) return settle(key, { thing: r.value, token: find(key)?.token ?? t.token }, t);
      put(key, { values: t.thing.values });
      note(r.message);
    });
  };
  /** `soon`: once they've stopped typing. */
  const change = (key: string, values: Values, soon = false) => {
    note(null);
    const t = find(key);
    put(key, { values });
    if (t?.thing) setOffers((all) => all.map((o) => (o.id === t.thing!.id ? { ...o, name: nameOf(kin(o.is), values), player: isPlayers(kin(o.is), values) } : o)));
    if (!soon) return save(key);
    clearTimeout(timers.current.get(key));
    timers.current.set(key, setTimeout(() => save(key), 500));
  };
  const look = (key: string, art: string | null) => {
    const was = find(key), field = was && kin(was.is)?.token.art;
    if (!was || !field) return;
    put(key, { art });
    note(null);
    if (!cast.offers.find((o) => o.id === was.thing?.id)?.copies) setOffers((all) => all.map((o) => (o.id === was.thing?.id ? { ...o, art } : o)));
    queue(async () => {
      const token = find(key)?.token;
      if (!token) return;
      const r = await saveHeld(scope, token, { ...token.values, [field]: art }, true).catch(() => ({ ok: false as const, message: LOST }));
      if (r.ok) return put(key, { token: r.value });
      put(key, { art: was.art });
      note(r.message);
    });
  };
  /** Changes what it has of its own in one of its fields, `at` one of its keys when it has those, or gives it one with that. */
  const within = (key: string, b: HeldBlank, at: string | null, says: Values) => {
    note(null);
    queue(async () => {
      const t = find(key), id = t?.thing && under(t.thing.values[b.key], at), has = id ? own.current[id] : undefined, is = b.of[0]!, named = keyIn(b, cast.blanks[is] ?? []);
      if (!t?.thing || (id && !has)) return note("That wasn’t saved. Reload the page, then try again.");
      const r = has ? await saveHeld(scope, has, { ...has.values, ...says }, true).catch(() => ({ ok: false as const, message: LOST })) : await addPart(scope, t.thing.id, b.key, { is, values: { ...says, ...(named && at !== null ? { [named]: at } : {}) } }, at).catch(() => ({ ok: false as const, message: LOST }));
      if (!r.ok) return note(r.message);
      if (!("owner" in r.value)) return keep(r.value);
      const { made, owner } = r.value;
      keep(made);
      put(key, { thing: owner, values: { ...(find(key)?.values ?? owner.values), [b.key]: owner.values[b.key]! } });
    });
  };
  /** After the level's measured anew: where their tokens are now. */
  const measured = (is: Map<string, HeldThing>) => update((all) => all.map((t) => { const token = t.token && is.get(t.token.id), at = token?.values[kin(t.is)!.token.position] as Spot | undefined; const thing = t.thing && is.get(t.thing.id); return { ...t, ...(token && at ? { token, at } : {}), ...(thing ? { thing } : {}) }; }));
  const flush = () => [...timers.current.keys()].forEach(save);
  return { here, offers, parts, blanks: cast.blanks, kin, find, place, move, off, change, look, within, measured, flush, waiting: () => timers.current.size > 0 };
}
export type Tokens = ReturnType<typeof useTokens>;

/** Its picture in a circle, or the first letter of its name while it has none. */
export function Face({ name, url, size }: { name: string; url: string | null | undefined; size: number }) {
  return url ? <img src={url} alt="" loading="lazy" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
    : <span aria-hidden="true" className="grid shrink-0 place-items-center rounded-full bg-[#33506f] font-semibold text-fg" style={{ width: size, height: size, fontSize: size * 0.42 }}>{name.trim().slice(0, 1).toUpperCase() || "?"}</span>;
}
/** A token on the map, as big as it is there. */
export function TokenMark({ at, r, px, name, url, on = false, faint = false }: { at: Spot; r: number; px: number; name: string; url: string | null | undefined; on?: boolean; faint?: boolean }) {
  const id = useId();
  return (
    <g opacity={faint ? 0.7 : 1}>
      <circle cx={at.x} cy={at.y} r={r + 1.5 * px} fill="#0f1217" />
      {url ? <><clipPath id={id}><circle cx={at.x} cy={at.y} r={r} /></clipPath><image href={url} x={at.x - r} y={at.y - r} width={r * 2} height={r * 2} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${id})`} /></>
        : <><circle cx={at.x} cy={at.y} r={r} fill="#33506f" /><text x={at.x} y={at.y} dominantBaseline="central" textAnchor="middle" fontSize={r} fontWeight={700} fill="#f4f1ea">{name.trim().slice(0, 1).toUpperCase() || "?"}</text></>}
      <circle cx={at.x} cy={at.y} r={r} fill="none" stroke={on ? "#ffc400" : "#ede7db"} strokeWidth={(on ? 3 : 1.6) * px} strokeDasharray={faint ? `${5 * px} ${4 * px}` : undefined} className="edge" />
      <text transform={`translate(${at.x} ${at.y + r}) scale(${px})`} y={16} textAnchor="middle" fontSize={12} fontWeight={600} strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: "stroke" }} className="pointer-events-none fill-fg stroke-surface-1">{name}</text>
    </g>
  );
}

const H3 = "m-0 text-small font-semibold text-fg-secondary", SECTION = "flex flex-col gap-3 border-b border-line-subtle px-4 pb-4 pt-3";
/** Where the party starts, in a campaign. `elsewhere`: the level they start on, when it isn't this one. */
export type Start = { drawn: boolean; elsewhere: string | null; tool: Shape | null; draw: (s: Shape) => void; remove: () => void };

/** The Tokens layer: who can be put on the map, who's there, and what the chosen one is set to. */
export function TokenSettings({ tokens, sel, pick, offer, choose, start, campaign, level, assets, added, worldId, home, note }: {
  tokens: Tokens; sel: string | null; pick: (key: string | null) => void; /** Who's put down next. */ offer: string | null; choose: (id: string | null) => void; start: Start | null; campaign: boolean; level: string; assets: MediaAsset[]; added: (a: MediaAsset) => void; worldId: string; home: string; note: string | null;
}) {
  const [query, setQuery] = useState(""), [who, setWho] = useState<Who>("anyone"), [asked, setAsked] = useState(""), [clearing, setClearing] = useState(false), list = useRef<HTMLUListElement>(null);
  useEffect(() => { if (sel) { setClearing(false); list.current?.querySelector(`[data-row="${sel}"]`)?.scrollIntoView({ block: "nearest" }); } }, [sel]);
  const url = (id: string | null) => (id ? assets.find((a) => a.id === id)?.url : null), called = (t: Token) => nameOf(tokens.kin(t.is), t.values), chosen = tokens.here.find((t) => t.key === sel);
  // One that's being named keeps its place until it's let go.
  const was = useRef<{ key: string | null; name: string }>({ key: null, name: "" });
  if (was.current.key !== sel) was.current = { key: sel, name: chosen ? called(chosen) : "" };
  const by = (t: Token) => (t.key === sel ? was.current.name : called(t)), q = asked.trim().toLowerCase(), found = tokens.here.filter((t) => t.key === sel || called(t).toLowerCase().includes(q)).map((t, i) => ({ t, i })).sort((a, b) => by(a.t).localeCompare(by(b.t), undefined, { numeric: true }) || a.i - b.i).map((x) => x.t);
  const could = offered(tokens.offers, query, campaign ? who : "anyone"), up = tokens.offers.find((o) => o.id === offer);
  const tile = (o: Offer) => { const says = o.on ? (o.on.id === level ? "Here" : o.on.name) : campaign && o.player ? "Player" : null; return (
    <li key={o.id}><button type="button" aria-pressed={o.id === offer} onClick={() => choose(o.id === offer ? null : o.id)} className={`flex w-full cursor-pointer flex-col items-center gap-1 rounded-[6px] border px-0.5 py-2 text-small text-fg ${o.id === offer ? "border-amber bg-amber-tint" : "border-transparent bg-transparent hover:bg-surface-2"}`}><Face name={o.name} url={url(o.art)} size={48} /><span className="max-w-full truncate">{o.name}</span>{says && <span className="max-w-full truncate text-[12px] text-fg-secondary">{says}</span>}</button></li>); };
  const group = (title: string, them: Offer[]) => !!them.length && <div><h4 className="m-0 mb-1 text-small font-semibold text-fg">{title}</h4><ul className="m-0 grid list-none grid-cols-3 gap-1 p-0">{them.map(tile)}</ul></div>;
  return <>
    <div className="min-h-0 flex-1 overflow-auto">
      {start && <section aria-label="Starting area" className={`${SECTION} pt-0`}>
        <h3 className={H3}>Starting area</h3>
        <p className="m-0 text-small text-fg-secondary">{start.tool ? "Drag on the map to draw it, or click to put it there." : start.drawn ? "Player characters start inside it. Choose a shape to draw it again." : start.elsewhere ? `The party starts on ${start.elsewhere}. Draw an area here to start them here instead.` : "Choose a shape, then draw where the player characters start."}</p>
        <div className="grid grid-cols-3 gap-1.5">{(["circle", "cone", "rectangle"] as const).map((s) => <button key={s} type="button" aria-pressed={s === start.tool} onClick={() => start.draw(s)} className={`flex cursor-pointer flex-col items-center gap-1 rounded-[6px] border px-0 py-1.5 text-[11px] font-semibold text-fg ${s === start.tool ? "border-amber bg-amber-tint" : "border-line bg-surface-2"}`}><ShapeIcon shape={s} />{nice(s)}</button>)}</div>
        {start.drawn && <button type="button" onClick={start.remove} className="cursor-pointer self-start border-0 bg-transparent p-0 text-small font-semibold text-danger">Remove the starting area</button>}
      </section>}
      {chosen ? <div className={`${SECTION} ${start ? "" : "pt-0"}`}><Button className="w-full" onClick={() => pick(null)}>Put someone else on the map</Button></div> : <section aria-label="Put someone on the map" className={`${SECTION} ${start ? "" : "pt-0"}`}>
        <h3 className={H3}>Put someone on the map</h3>
        {tokens.offers.length ? <>
          <Input type="search" aria-label="Search creatures and characters" placeholder="Search creatures and characters" value={query} onChange={(e) => setQuery(e.target.value)} />
          {campaign && <Field id="controlled-by" label="Controlled by"><Select value={who} onChange={(e) => setWho(e.target.value as Who)}><option value="anyone">Anyone</option><option value="gm">Game master</option><option value="player">Player</option></Select></Field>}
          {group("Characters", could.filter((o) => o.character))}
          {group("Creatures", could.filter((o) => !o.character))}
          {!could.length && <p className="m-0 text-small text-fg-secondary">Nobody matches that.</p>}
          {up && <p className="m-0 text-small text-fg-secondary">{up.copies ? `Click the map to put ${/^[aeiou]/i.test(up.name) ? "an" : "a"} ${up.name.toLowerCase()} down. Click again for another.` : up.on ? `Click the map to move ${up.name} there.` : `Click the map to put ${up.name} there.`}</p>}
        </> : <p className="m-0 text-small text-fg-secondary">This {campaign ? "campaign" : "world"} has no creatures or characters yet.</p>}
      </section>}
      <section aria-label="On this level" className="px-4 pb-3 pt-3">
        <h3 className={`${H3} mb-1.5`}>On this level</h3>
        {!!tokens.here.length && <Input type="search" aria-label="Search this level" placeholder="Search this level" value={asked} onChange={(e) => setAsked(e.target.value)} />}
        <ul ref={list} className="-mx-2 m-0 mt-1.5 list-none p-0">
          {!tokens.here.length && <li className="px-2 text-small text-fg-secondary">Nobody yet.</li>}
          {!!tokens.here.length && !found.length && <li className="px-2 text-small text-fg-secondary">Nobody here matches that.</li>}
          {found.map((t) => { const open = t.key === sel; return (
            <li key={t.key} data-row={t.key} className={`rounded-[6px] ${open ? "outline outline-1 outline-amber" : ""}`}>
              <button type="button" aria-expanded={open} onClick={() => pick(open ? null : t.key)} className="flex min-h-10 w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-2.5 py-1 text-left text-small text-fg"><Face name={called(t)} url={url(t.art)} size={28} /><span className="min-w-0 flex-1 truncate">{called(t)}</span></button>
              {open && <One key={t.key} t={t} k={tokens.kin(t.is)!} tokens={tokens} url={url(t.art)} library={{ worldId, assets, added }} home={home} />}
            </li>); })}
        </ul>
      </section>
    </div>
    <div className="flex flex-col gap-2 border-t border-line-subtle px-4 py-3 empty:hidden">
      {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
      {!!tokens.here.length && (clearing ? (
        <div role="alertdialog" aria-label="Clear tokens" className="flex flex-col gap-2.5 rounded-[6px] bg-danger-tint p-3">
          <p className="m-0 text-small text-fg">Take {tokens.here.length === 1 ? "the 1 token" : `all ${tokens.here.length} tokens`} off this level? This can’t be undone.</p>
          <div className="flex gap-2"><Button kind="danger" onClick={() => { setClearing(false); pick(null); tokens.off(tokens.here.map((t) => t.key)); }}>Clear {tokens.here.length === 1 ? "it" : "them all"}</Button><Button autoFocus onClick={() => setClearing(false)}>Keep {tokens.here.length === 1 ? "it" : "them"}</Button></div>
        </div>
      ) : <Button kind="danger" className="w-full" onClick={() => { setClearing(true); pick(null); choose(null); }}>Clear tokens</Button>)}
    </div>
  </>;
}

/** What one of them is set to, each saved as it's changed. A copy's are its own; a character's are that character's everywhere. */
function One({ t, k, tokens, url, library, home }: { t: Token; k: Kin; tokens: Tokens; url: string | null | undefined; library: Media; home: string }) {
  const [changing, setChanging] = useState(false), v = t.values, name = k.blanks.find((b) => b.key === "name" && b.type === "text" && !b.many && !b.keys), control = k.blanks.find((b) => b.key === k.control), rest = k.blanks.filter((b) => b !== name && b !== control), plain = rest.filter(plainly), inside = rest.filter((b) => insideOf(b, k));
  const more = rest.some((b) => b.token !== "token" && !plainly(b) && !inside.includes(b)), set = (b: HeldBlank, s: string) => tokens.change(t.key, { ...v, ...valuesFrom([b], { [b.key]: s }) }), art = tokens.kin(t.is)!.token.blanks.find((b) => b.token === "art");
  useEffect(() => setChanging(false), [t.art]);
  return (
    <div className="flex flex-col gap-3 px-2.5 pb-3 pt-1">
      {name && <Field id="token-name" label="Name"><Input value={String(v[name.key] ?? "")} maxLength={120} onChange={(e) => tokens.change(t.key, { ...v, [name.key]: e.target.value || null }, true)} /></Field>}
      {control && <Field id="token-control" label="Controlled by"><Select value={String(v[control.key] ?? control.starts ?? "")} onChange={(e) => set(control, e.target.value)}>{control.choices.map((c) => <option key={c} value={c}>{nice(asWords(c))}</option>)}</Select></Field>}
      {art && <div><span className="mb-1.5 block text-small text-fg-secondary">Picture</span><div className="flex items-center gap-3"><Face name={nameOf(k, v)} url={url} size={56} /><Button aria-expanded={changing} onClick={() => setChanging(!changing)}>{changing ? "Cancel" : t.art ? "Change picture" : "Choose a picture"}</Button></div>
        {changing && <div className="mt-3"><MediaField {...library} label="Picture" value={t.art ?? ""} set={(id) => tokens.look(t.key, id || null)} /></div>}</div>}
      {plain.map((b) => <HeldSetting key={b.key} id={`token-${b.key}`} b={{ ...b, label: told(b) }} library={library} value={v} set={(s) => set(b, s)} />)}
      {inside.map((b) => { const body = (at: string | null) => (insideOf(b, k) === "choice" ? <Choose t={t} k={k} b={b} at={at} tokens={tokens} /> : <Few t={t} b={b} at={at} tokens={tokens} library={library} />); return b.keys
        ? <Fold key={b.key} title={told(b)}>{insideOf(b, k) === "fields" && fieldsOf(b, tokens).length === 1 ? <div className="grid grid-cols-3 gap-2">{b.keys.map((at) => <Few key={at} t={t} b={b} at={at} tokens={tokens} library={library} called={nice(asWords(at))} />)}</div> : b.keys.map((at) => <div key={at}>{insideOf(b, k) === "fields" && <span className="mb-1.5 block text-small font-semibold text-fg">{nice(asWords(at))}</span>}{body(at)}</div>)}</Fold>
        : insideOf(b, k) === "choice" ? <div key={b.key}>{body(null)}</div>
        : <fieldset key={b.key} className="m-0 min-w-0 border-0 p-0"><legend className="mb-1.5 p-0 text-small font-semibold text-fg">{told(b)}</legend>{body(null)}</fieldset>; })}
      {more && t.thing && <Link href={`${home}/things/${t.thing.id}`} className="text-small text-fg-secondary">Other fields</Link>}
      <span><Button kind="danger" onClick={() => tokens.off([t.key])}>Take off the map</Button></span>
    </div>
  );
}
function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-[6px] border border-line bg-canvas">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-9 w-full cursor-pointer items-center gap-2 border-0 bg-transparent px-2.5 text-left text-small text-fg"><span className="min-w-0 flex-1 truncate">{title}</span><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="shrink-0 text-fg-secondary"><path d={open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} /></svg></button>
      {open && <div className="flex flex-col gap-3 px-2.5 pb-3 pt-1">{children}</div>}
    </div>
  );
}
/** What's filled in of what a field holds: its plain fields, but for the one its key says already. */
const fieldsOf = (b: HeldBlank, tokens: Tokens) => { const blanks = tokens.blanks[b.of[0]!] ?? [], named = keyIn(b, blanks); return blanks.filter((x) => plainly(x) && x.key !== named); };
/** What it has of its own there, by the few fields that has. `called`: what its one field is called there. */
function Few({ t, b, at, tokens, library, called }: { called?: string; t: Token; b: HeldBlank; at: string | null; tokens: Tokens; library: Media }) {
  const id = under(t.values[b.key], at), values = (id && tokens.parts[id]?.values) || {}, shown = fieldsOf(b, tokens), small = !called && shown.every((x) => x.type === "number");
  return <div className={small ? "grid grid-cols-3 gap-2" : "flex flex-col gap-3"}>{shown.map((x) => <HeldSetting key={x.key} id={`token-${b.key}-${at ?? ""}-${x.key}`} b={{ ...x, label: called ?? told(x) }} library={library} value={values} set={(s) => tokens.within(t.key, b, at, valuesFrom([x], { [x.key]: s }))} />)}</div>;
}
/** Which of what the world has it has there. One that's copied is its own from then on. */
function Choose({ t, k, b, at, tokens }: { t: Token; k: Kin; b: HeldBlank; at: string | null; tokens: Tokens }) {
  const has = t.values[b.key], id = under(has, at), made = id ? tokens.parts[id]?.source?.id : undefined, choices = k.choices[b.key]!.filter((c) => c.id !== made && (at === null || !c.under || c.under === at)), [last, setLast] = useState(""), there = id && !choices.some((c) => c.id === id);
  const set = (to: string) => { setLast((choices.find((c) => c.id === to)?.name ?? "").replace(/^A copy of /, "")); tokens.change(t.key, { ...t.values, [b.key]: at === null ? to || null : { ...(has && typeof has === "object" ? (has as Record<string, HeldValue>) : {}), [at]: to || null } as HeldValue }); };
  return <Field id={`token-${b.key}-${at ?? ""}`} label={at === null ? told(b) : nice(asWords(at))}><Select value={id ?? ""} onChange={(e) => set(e.target.value)}><option value="">Nothing</option>{there && <option value={id}>{tokens.parts[id]?.name ?? (last || "Its own")}</option>}{choices.map((c) => <option key={c.id} value={c.id}>{c.name.replace(/^A copy of /, "")}</option>)}</Select></Field>;
}
