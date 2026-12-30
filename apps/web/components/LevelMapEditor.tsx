"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { HeldBlank, HeldThing, MediaAsset, ScopeRef } from "@wanderlust/contracts";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { Button, Field, Input, Select } from "@wanderlust/ui";
import { addHeld, saveHeld, takeOff } from "../app/holds-actions";
import { typedFrom, valuesFrom, type Choice } from "../lib/held";
import { homeOf } from "../lib/held-at";
import { within, type Spot } from "../lib/level-board";
import { bent, shifted, snapped } from "../lib/level-lines";
import { downOf, far, roundLength } from "../lib/level-scale";
import type { Coming, Way } from "../lib/level-ways";
import { broken, calledIn, canOpen, drawnOf, flipped, goesIn, gripsOn, kindName, LAYERS, lengthOf, lineOf, nameKey, slid, startsAs, stateOf, straight, wallAt, type Kind, type Layer, type NewLevel, type Piece } from "../lib/map-editor";
import { putBack } from "../lib/way-back";
import { Control, type Media } from "./HeldEditor";
import { LevelLight } from "./LevelLight";
import { cutOff, Lands, Outline, type Mark } from "./LevelPicture";
import { MediaField } from "./MediaField";
import { StructureMark, toneOf } from "./StructureMark";
import { useTokenSpace } from "./SystemLists";
import { useLive } from "./useLive";
import { useMapView, ZoomControls } from "./W2Location";

type Drag = { x: number; y: number; from: Spot; moved: boolean } & ({ kind: "pan" } | { kind: "press"; on: string | null } | { kind: "move"; key: string } | { kind: "grip"; key: string; grip: string } | { kind: "draw"; start: Spot; on: string | null });
/** Which layer something on the level is in, when it isn't a structure. The area a campaign's party starts in is in none, so it's always there. */
const layerOf = (m: Mark): Layer | null => (m.light ? "Lighting" : m.ground ? "Terrain" : m.area ? (m.own ? null : "Hazards") : "Tokens");
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const CHECK = "h-4 w-4 accent-amber";

/**
 * A level's map, edited where it's seen (Loren, 2026-12-30: "I want the original Layers approach back"). The layers are on the left;
 * the chosen one's tools and what's in it are on the right. A tool stays on until it's put away, everything is saved as it's
 * done, and nothing leaves the map. Structure is the first layer that's here; the others say where theirs are until they are too.
 */
export function LevelMapEditor({ scope, level, back, url, across, without, kinds, pieces: given, others, lands, ways, leadsTo, newLevel, media, chosen, live }: {
  scope: ScopeRef; /** Where changes made somewhere else are heard. */ live: string; level: { id: string; name: string }; back: { href: string; name: string }; url: string; across: number; without: number | null;
  kinds: Kind[]; pieces: Piece[]; /** What else is on it, which its own layers don't change here yet. */ others: Mark[]; lands: Coming[]; ways: Way[];
  /** The levels a way can lead to, and where a new one goes. */ leadsTo: Choice[]; newLevel: NewLevel | null; media: MediaAsset[]; chosen: string | null;
}) {
  const router = useRouter(), { unit } = useTokenSpace(), levelPage = `${homeOf(scope)}/things/${level.id}`;
  const kind = useMemo(() => new Map(kinds.map((k) => [k.is, k])), [kinds]), of = (p: Piece) => kind.get(p.is)!;
  const [pieces, setPieces] = useState(given), now = useRef(given), [note, setNote] = useState<string | null>(null);
  const [layer, setLayer] = useState<Layer | null>(chosen ? "Structure" : null), [hidden, setHidden] = useState<ReadonlySet<Layer>>(new Set()), [tool, setTool] = useState<string | null>(null), [copy, setCopy] = useState(""), [sel, setSel] = useState<string | null>(chosen), [clearing, setClearing] = useState(false), [query, setQuery] = useState("");
  const [drag, setDrag] = useState<Drag | null>(null), [line, setLine] = useState<Spot[] | null>(null);

  // What's here is what's true; it's saved behind, one thing after another, in the order it was done.
  const tail = useRef(Promise.resolve()), waiting = useRef(0), rest = useRef<ReturnType<typeof setTimeout>>(undefined), timers = useRef(new Map<string, ReturnType<typeof setTimeout>>()), seen = useRef(new Set(given.map((p) => p.key))), removed = useRef(new Set<string>());
  /** Shows what else changed, once nothing is on its way: a refresh in between would hold up what's being saved. */
  const fresh = () => { clearTimeout(rest.current); rest.current = setTimeout(() => { if (!waiting.current && !timers.current.size) router.refresh(); }, 1000); };
  useLive(live, scope, fresh);
  useEffect(() => () => clearTimeout(rest.current), []);
  const update = (to: (all: Piece[]) => Piece[]) => setPieces((now.current = to(now.current)));
  const find = (key: string) => now.current.find((p) => p.key === key), put = (key: string, to: (p: Piece) => Piece) => update((all) => all.map((p) => (p.key === key ? to(p) : p)));
  const queue = (does: () => Promise<void>) => {
    waiting.current++;
    tail.current = tail.current.then(does).catch(() => setNote("That wasn’t saved. Check your connection, then try again.")).finally(() => { waiting.current--; fresh(); });
  };
  const off = (things: Piece[]) => {
    const ids = things.flatMap((p) => (p.thing ? [p.thing.id] : []));
    ids.forEach((id) => removed.current.add(id));
    if (ids.length) queue(async () => {
      const r = await takeOff(scope, level.id, ids).catch(() => ({ ok: false as const, message: "That wasn’t removed. Check your connection, then try again." }));
      if (r.ok) return;
      ids.forEach((id) => removed.current.delete(id));
      update((all) => [...all, ...things.filter((p) => p.thing && !all.some((x) => x.key === p.key))]);
      setNote(r.message);
    });
  };
  /** `copying`: which of the world's own it's a copy of. */
  const add = (k: Kind, values: Piece["values"], copying?: HeldThing): string => {
    const key = crypto.randomUUID();
    update((all) => [...all, { key, is: k.is, thing: null, values }]);
    setNote(null);
    queue(async () => {
      const sent = find(key)?.values;
      if (!sent) return; // Removed again before it was saved.
      const r = await addHeld(scope, { in: { thing: level.id, field: k.field, under: null }, is: k.is, ...(copying ? { from: copying.id, values: { [k.line]: sent[k.line]! } } : { values: sent }) }, true).catch(() => ({ ok: false as const, message: "That wasn’t saved. Check your connection, then try again." }));
      if (!r.ok) { update((all) => all.filter((p) => p.key !== key)); return setNote(r.message); }
      if (!find(key)) return off([{ key, is: k.is, thing: r.value, values: r.value.values }]);
      put(key, (p) => ({ ...p, thing: r.value, values: p.values === sent ? r.value.values : p.values }));
    });
    return key;
  };
  const save = (key: string) => {
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    queue(async () => {
      const p = find(key);
      if (!p?.thing || same(p.values, p.thing.values)) return;
      const sent = p.values, r = await saveHeld(scope, p.thing, sent, true).catch(() => ({ ok: false as const, message: "That wasn’t saved. Check your connection, then try again." }));
      if (r.ok) return put(key, (x) => ({ ...x, thing: r.value, values: x.values === sent ? r.value.values : x.values }));
      put(key, (x) => ({ ...x, values: x.thing!.values }));
      setNote(r.message);
    });
  };
  /** `soon`: once they've stopped typing. */
  const change = (key: string, values: Piece["values"], soon = false) => {
    setNote(null);
    put(key, (p) => ({ ...p, values }));
    if (!soon) return save(key);
    clearTimeout(timers.current.get(key));
    timers.current.set(key, setTimeout(() => save(key), 500));
  };
  const remove = (key: string) => { const p = find(key); if (!p) return; clearTimeout(timers.current.get(key)); timers.current.delete(key); update((all) => all.filter((x) => x.key !== key)); setSel(null); setNote(null); off([p]); };
  const clear = () => { const all = now.current; update(() => []); setSel(null); setClearing(false); setNote(null); off(all); };
  // What's on the level by now, changed here or somewhere else: all but what's still on its way from here.
  useEffect(() => {
    if (waiting.current) return;
    const at = new Map(now.current.flatMap((p) => (p.thing ? [[p.thing.id, p] as const] : []))), here = given.filter((g) => !removed.current.has(g.key));
    const had = new Set(seen.current);
    given.forEach((g) => seen.current.add(g.key));
    update((all) => [...all.filter((p) => !p.thing || here.some((g) => g.key === p.thing!.id) || !had.has(p.thing.id)).map((p) => {
      const g = here.find((x) => x.key === p.thing?.id);
      return !g || g.thing!.revision <= p.thing!.revision ? p : { ...p, thing: g.thing, values: same(p.values, p.thing!.values) ? g.values : p.values };
    }), ...here.filter((g) => !at.has(g.key))]);
  }, [given]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const leaving = (e: BeforeUnloadEvent) => { if (waiting.current || timers.current.size) e.preventDefault(); };
    window.addEventListener("beforeunload", leaving);
    return () => window.removeEventListener("beforeunload", leaving);
  }, []);

  const svg = useRef<SVGSVGElement>(null), [image, setImage] = useState<{ width: number; height: number } | null>(null), [wide, setWide] = useState(0);
  useEffect(() => { const i = new Image(); i.onload = () => setImage({ width: i.naturalWidth, height: i.naturalHeight }); i.onerror = () => setNote("The picture couldn’t be loaded. Reload the page to try again."); i.src = url; return () => { i.onload = i.onerror = null; }; }, [url]);
  const W = across, H = image ? downOf(W, image) : W, view = useMapView(svg, W, H);
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const measure = () => setWide(Math.min(el.clientWidth / W, el.clientHeight / H)), box = new ResizeObserver(measure);
    measure();
    box.observe(el);
    return () => box.disconnect();
  }, [W, H]);
  const perUnit = wide * view.zoom, px = perUnit ? 1 / perUnit : 0, bar = perUnit ? roundLength(140 / perUnit) : null;

  const structures = layer === "Structure" && !hidden.has("Structure"), drawing = tool && structures ? kind.get(tool) ?? null : null, picked = pieces.find((p) => p.key === sel) ?? null;
  const spot = (e: { clientX: number; clientY: number }): Spot => { const m = svg.current?.getScreenCTM(), p = m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : { x: 0, y: 0 }; return { x: p.x, y: p.y }; };
  const inside = (p: Spot) => within(p, W, H);
  const lines = (but?: string, only: (k: Kind) => boolean = () => true) => now.current.flatMap((p) => { const l = p.key !== but && only(of(p)) && lineOf(of(p), p); return l ? [l] : []; });
  const walls = (but?: string) => lines(but, (k) => !goesIn(k) && k.built !== "levelTransition");
  /** Where an end goes: a door's or a window's onto the wall it's in, any other's to meet what's near. `from`: its other end. */
  const settle = (p: Spot, k: Kind, from: Spot | null, shift: boolean, but?: string): Spot => {
    if (goesIn(k)) {
      const mine = from && wallAt(from, walls(but), 0.2), on = mine ? wallAt(p, [mine.side], Infinity) : wallAt(p, walls(but), 22 * px);
      if (on) return inside(on.at);
    }
    const q = shift && from ? straight(from, p) : p;
    return inside(snapped(inside(q), lines(but), 10 * px));
  };
  /** The line that's being drawn or changed, with the pointer here. */
  const reshaped = (d: Drag, e: PointerEvent): Spot[] | null => {
    const p = spot(e);
    if (d.kind === "draw" && drawing) return [d.start, settle(p, drawing, d.start, e.shiftKey)];
    if (d.kind !== "grip" && d.kind !== "move") return null;
    const piece = find(d.key), l = piece && lineOf(of(piece), piece);
    if (!piece || !l) return null;
    if (d.kind === "move") { const by = { x: p.x - d.from.x, y: p.y - d.from.y }; return goesIn(of(piece)) ? slid(l, by, walls(d.key), 22 * px, W, H) : shifted(l, by, W, H); }
    const n = Number(d.grip.split(" ")[1]);
    return bent(l, d.grip, settle(p, of(piece), l[n ? n - 1 : 1]!, e.shiftKey, d.key));
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    svg.current?.setPointerCapture(e.pointerId);
    const at = { x: e.clientX, y: e.clientY, from: spot(e), moved: false }, on = (e.target as Element).closest("[data-piece]")?.getAttribute("data-piece") ?? null, grip = (e.target as Element).closest("[data-grip]")?.getAttribute("data-grip");
    if (e.button === 2 || e.button === 1) return setDrag({ ...at, kind: "pan" });
    if (e.button !== 0) return;
    if (structures && grip && sel) return setDrag({ ...at, kind: "grip", key: sel, grip });
    if (drawing && !drawing.full) return setDrag({ ...at, kind: "draw", start: settle(at.from, drawing, null, false), on });
    setDrag(structures && on && on === sel ? { ...at, kind: "move", key: on } : { ...at, kind: "press", on: structures ? on : null });
  };
  const over = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag || (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4)) return;
    if (drag.kind === "pan" || drag.kind === "press") { view.panBy(e.clientX - drag.x, e.clientY - drag.y); return setDrag({ ...drag, x: e.clientX, y: e.clientY, moved: true }); }
    if (!drag.moved) setDrag({ ...drag, moved: true });
    setLine(reshaped(drag, e));
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag, l = d?.moved ? reshaped(d, e) : null;
    setDrag(null);
    setLine(null);
    if (!d || d.kind === "pan") return;
    if (l && d.kind === "draw" && drawing) { if (lengthOf(l) > 0.3) { const from = drawing.copies.find((c) => c.id === copy); add(drawing, startsAs(drawing, level.id, l, from), from); setSel(null); } return; }
    if (l && (d.kind === "grip" || d.kind === "move")) { const p = find(d.key)!; return change(d.key, { ...p.values, [of(p).line]: { points: l } }); }
    if (d.moved || d.kind === "grip") return;
    const on = d.kind === "move" ? d.key : d.on, p = on ? find(on) : undefined;
    if (p && e.shiftKey && of(p).built !== "levelTransition" && !of(p).full) {
      const k = of(p), two = broken(lineOf(k, p)!, d.from), name = nameKey(k);
      if (two) { change(p.key, { ...p.values, [k.line]: { points: two[0] } }); add(k, { ...p.values, ...(name ? { [name]: null } : {}), [k.line]: { points: two[1] } }); }
    }
    setSel(p?.key ?? null);
  };
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 200 : 60, by = e.shiftKey ? 5 : 1, piece = structures && picked && !drawing ? picked : null;
    const nudge = (x: number, y: number) => { const k = of(piece!), l = lineOf(k, piece!); if (l) change(piece!.key, { ...piece!.values, [k.line]: { points: goesIn(k) ? slid(l, { x, y }, walls(piece!.key), 0.2, W, H) : shifted(l, { x, y }, W, H) } }); };
    const go = (x: number, y: number) => () => (piece ? nudge(x * by, y * by) : view.panBy(-x * step, -y * step));
    const keys: Record<string, () => void> = {
      "+": () => view.zoomBy(1.25), "=": () => view.zoomBy(1.25), "-": () => view.zoomBy(1 / 1.25), "0": view.fit, ArrowLeft: go(-1, 0), ArrowRight: go(1, 0), ArrowUp: go(0, -1), ArrowDown: go(0, 1),
      Escape: () => { if (drag) { setDrag(null); setLine(null); } else if (sel) setSel(null); else setTool(null); },
      ...(piece ? { Delete: () => remove(piece.key), Backspace: () => remove(piece.key) } : {}),
      // In the middle of what's shown; it's chosen, so the arrows move it from there.
      ...(drawing && !drawing.full ? { Enter: () => { const [x, y, w, h] = view.viewBox.split(" ").map(Number) as [number, number, number, number], a = settle({ x: x + w / 2, y: y + h / 2 }, drawing, null, false), k = add(drawing, startsAs(drawing, level.id, [a, settle({ x: a.x + w / 10, y: a.y }, drawing, a, false)])); setTool(null); setSel(k); } } : {}),
    }, does = keys[e.key];
    if (does) { e.preventDefault(); does(); }
  };

  // As they are right now, with the one in hand where it is: the walls open around it, and light goes through it, while it's dragged.
  const shown = pieces.map((p) => { const l = lineOf(of(p), p); return { p, k: of(p), line: drag?.moved && line && (drag.kind === "grip" || drag.kind === "move") && drag.key === p.key ? line : l, ...stateOf(of(p), p) }; }).flatMap((x) => (x.line ? [{ ...x, line: x.line }] : []));
  const ghost = drag?.kind === "draw" && line && drawing ? line : null, inWalls = [...shown.filter((x) => goesIn(x.k)).map((x) => x.line), ...(ghost && goesIn(drawing!) ? [ghost] : [])];
  const marks = useMemo((): Mark[] => [...others, ...shown.map((x) => ({ id: x.p.key, name: "", at: x.line[0]!, line: x.line, blocks: x.blocks }))], [others, pieces, line]); // eslint-disable-line react-hooks/exhaustive-deps
  const cuts = useMemo(() => new Map(others.flatMap((m) => { const cut = m.area && cutOff(m.area, m.stoppedBy, marks); return cut ? [[m.id, cut] as const] : []; })), [others, marks]);
  const lights = useMemo(() => others.flatMap((m) => (m.area && m.light ? [{ ...m.light, id: m.id, area: m.area, cut: cuts.get(m.id) ?? null }] : [])), [others, cuts]);
  const count = (l: Layer) => (l === "Structure" ? pieces.length : others.filter((m) => layerOf(m) === l).length);
  const middle = ghost && { x: (ghost[0]!.x + ghost[1]!.x) / 2, y: (ghost[0]!.y + ghost[1]!.y) / 2 };

  return (
    <div className="relative h-full min-h-[560px] overflow-hidden bg-map-ground">
      <svg ref={svg} viewBox={view.viewBox} preserveAspectRatio="xMidYMid meet" role="application" tabIndex={0} onKeyDown={key} onPointerDown={down} onPointerMove={over} onPointerUp={up} onPointerCancel={() => { setDrag(null); setLine(null); }} onContextMenu={(e) => e.preventDefault()}
        aria-label={`The map of ${level.name}. Scroll or press plus and minus to zoom, drag with the right button or use the arrows to pan, 0 for the whole map.${drawing ? ` Drag to draw a ${kindName(drawing).toLowerCase()}, or press Enter for one in the middle.` : ""}`}
        className={`absolute inset-y-0 left-[250px] h-full touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber ${layer ? "w-[calc(100%-610px)]" : "w-[calc(100%-250px)]"} ${drawing ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"}`}>
        {image && !hidden.has("Map") && <image href={url} width={W} height={H} preserveAspectRatio="none" />}
        {image && !hidden.has("Lighting") && <LevelLight lights={lights} without={without ?? 1} width={W} height={H} />}
        {image && !!px && others.map((m) => {
          const its = layerOf(m), mine = its === layer;
          // A light is seen by what it lights, but for when it's the one that's looked at.
          if ((its && hidden.has(its)) || (m.light && !mine)) return null;
          return (
            <g key={m.id} className="pointer-events-none">
              {m.area ? <Outline area={m.area} cut={cuts.get(m.id)} px={px} className={m.light ? "fill-transparent stroke-amber/60" : m.ground ? "fill-fg/15 stroke-fg/60" : "fill-amber/20 stroke-amber"} /> : <circle cx={m.at.x} cy={m.at.y} r={13 * px} strokeWidth={3 * px} className="fill-surface-1 stroke-amber" />}
              {(mine || !m.area || m.own) && <text transform={`translate(${m.at.x} ${m.at.y}) scale(${px})`} y={m.area ? 4 : 28} textAnchor="middle" fontSize={12} fontWeight={600} strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: "stroke" }} className="fill-fg stroke-surface-1">{m.name}</text>}
            </g>
          );
        })}
        {image && !!px && !hidden.has("Structure") && <>
          {[...shown].sort((a, b) => Number(goesIn(a.k)) - Number(goesIn(b.k))).map(({ p, k, line: l, open, locked }) => (
            <g key={p.key} data-piece={p.key} className={structures && !drawing ? "cursor-pointer" : undefined}>
              <title>{calledIn(k, p)}</title>
              <StructureMark line={l} drawn={k.built === "wall" ? drawnOf(l, inWalls) : [l]} built={k.built} open={open} locked={locked} px={px} on={structures && p.key === sel} />
            </g>
          ))}
          {ghost && <g className="pointer-events-none"><StructureMark line={ghost} drawn={drawing!.built === "wall" ? drawnOf(ghost, inWalls) : [ghost]} built={drawing!.built} px={px} faint /></g>}
          {/* Where lines end, so that the next can meet them. */}
          {drawing && shown.flatMap((x) => gripsOn(x.line).map((g) => <circle key={x.p.key + g.grip} cx={g.at.x} cy={g.at.y} r={4 * px} fill="#fff" stroke="#1b1307" strokeWidth={1.5 * px} className="pointer-events-none" />))}
          {structures && !drawing && shown.filter((x) => x.p.key === sel).flatMap((x) => gripsOn(x.line).map((g) => <g key={g.grip} data-piece={x.p.key} data-grip={g.grip} className="cursor-crosshair"><circle cx={g.at.x} cy={g.at.y} r={12 * px} fill="transparent" /><circle cx={g.at.x} cy={g.at.y} r={7 * px} fill="#ffc400" stroke="#1b1307" strokeWidth={2 * px} /></g>))}
          <Lands lands={lands} W={W} H={H} px={px} unit={unit} />
          {middle && <g transform={`translate(${middle.x} ${middle.y}) scale(${px})`} className="pointer-events-none"><rect x={-34} y={-42} width={68} height={24} rx={6} className="fill-canvas" /><text y={-25} textAnchor="middle" fontSize={13} fontWeight={600} className="fill-fg">{far(lengthOf(ghost!), unit)}</text></g>}
        </>}
      </svg>
      {bar && image && <div className="pointer-events-none absolute bottom-5 left-[270px] rounded-[6px] bg-surface-1/95 px-2 py-1.5 text-small text-fg"><div aria-hidden="true" className="mb-1 h-1.5 border-x border-b border-fg" style={{ width: bar * perUnit }} />{far(bar, unit)}</div>}

      <aside className="absolute left-5 top-5 flex max-h-[calc(100%-40px)] w-[220px] flex-col rounded-[8px] border border-line bg-surface-1">
        <header className="border-b border-line-subtle px-4 py-3">
          <Link href={back.href} className="inline-flex max-w-full items-center gap-1.5 text-small text-fg-secondary no-underline hover:text-fg"><span aria-hidden="true">←</span><span className="truncate">Back to {back.name}</span></Link>
          <h1 className="m-0 mt-3 break-words text-body font-semibold text-fg">{level.name}</h1>
        </header>
        <nav aria-label="Layers" className="min-h-0 overflow-auto px-2 py-3">
          <h2 className="m-0 mb-1 px-2 text-small font-semibold text-fg">Layers</h2>
          <ul className="m-0 list-none p-0">{LAYERS.map((l) => { const on = layer === l, eye = !hidden.has(l); return (
            <li key={l} className="flex items-center">
              <button type="button" aria-pressed={eye} aria-label={`Show ${l}`} title={eye ? `Hide ${l}` : `Show ${l}`} onClick={() => setHidden((h) => { const n = new Set(h); if (!n.delete(l)) n.add(l); return n; })} className={`grid h-8 w-9 shrink-0 cursor-pointer place-items-center border-0 bg-transparent p-0 ${eye ? "text-fg-secondary" : "text-fg-muted"}`}>
                <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" opacity={eye ? 1 : 0.5} />{eye ? <circle cx="12" cy="12" r="3" /> : <path d="M4 20 20 4" />}</svg>
              </button>
              <button type="button" aria-pressed={on} onClick={() => { setLayer(on ? null : l); setTool(null); setSel(null); setClearing(false); }} className={`flex h-8 min-w-0 flex-1 cursor-pointer items-center justify-between rounded-[6px] border-0 px-2 text-left text-small ${on ? "bg-amber-tint font-semibold text-fg" : "bg-transparent text-fg hover:bg-surface-2"}`}><span>{l}</span>{" "}{!!count(l) && <span className="font-normal text-fg-secondary">{count(l)}</span>}</button>
            </li>); })}</ul>
        </nav>
      </aside>

      {layer && (
        <aside aria-label={layer} className="absolute bottom-5 right-5 top-5 flex w-[330px] flex-col overflow-hidden rounded-[8px] border border-line bg-surface-1">
          <h2 className="m-0 px-4 pb-3 pt-3 text-heading text-fg">{layer}</h2>
          {layer !== "Structure" ? <Elsewhere layer={layer} names={others.filter((m) => layerOf(m) === layer).map((m) => m.name)} levelPage={levelPage} /> : <>
            <div className="flex flex-col gap-2.5 border-b border-line-subtle px-4 pb-3.5">
              <div className="grid grid-cols-2 gap-2">
                {kinds.map((k) => <button key={k.is} type="button" aria-pressed={tool === k.is} disabled={k.full} onClick={() => { setTool(tool === k.is ? null : k.is); setCopy(""); setSel(null); setHidden((h) => { const n = new Set(h); n.delete("Structure"); return n; }); }} className={`flex h-10 min-w-0 cursor-pointer items-center gap-2 rounded-[6px] border px-2.5 text-left text-small font-semibold text-fg disabled:cursor-default disabled:opacity-45 ${tool === k.is ? "border-amber bg-amber-tint" : "border-line bg-surface-2"}`}><span aria-hidden="true" className="h-[5px] w-4 shrink-0 rounded-full" style={{ background: toneOf(k.built) }} /><span className="truncate">{kindName(k)}</span></button>)}
              </div>
              <p className="m-0 min-h-[54px] text-small text-fg-secondary">{!kinds.length ? "This system has nothing to draw on a level." : drawing ? goesIn(drawing) ? `Drag along a wall to put a ${kindName(drawing).toLowerCase()} in it. The wall opens around it.` : `Drag to draw a ${kindName(drawing).toLowerCase()}, then another. Ends that meet are joined. Hold Shift for a straight line.` : "Choose what to draw, or click something on the map to change it. Shift-click a line to break it in two."}</p>
              {!!drawing?.copies.length && <Select aria-label="Copy of" value={copy} onChange={(e) => setCopy(e.target.value)}><option value="">A new {kindName(drawing).toLowerCase()}</option>{drawing.copies.map((c) => <option key={c.id} value={c.id}>A copy of {c.name}</option>)}</Select>}
              {!!pieces.length && (clearing ? (
                <div role="alertdialog" aria-label="Clear structures" className="flex flex-col gap-2.5 rounded-[6px] bg-danger-tint p-3">
                  <p className="m-0 text-small text-fg">Clear {pieces.length === 1 ? "the 1 structure" : `all ${pieces.length} structures`} on this level? This can’t be undone.</p>
                  <div className="flex gap-2"><Button kind="danger" onClick={clear}>Clear {pieces.length === 1 ? "it" : "them all"}</Button><Button autoFocus onClick={() => setClearing(false)}>Keep {pieces.length === 1 ? "it" : "them"}</Button></div>
                </div>
              ) : <Button kind="danger" className="w-full" onClick={() => { setClearing(true); setSel(null); setTool(null); }}>Clear structures</Button>)}
              {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
            </div>
            <Rows pieces={pieces} of={of} sel={sel} query={query} setQuery={setQuery} unit={unit} pick={(k) => { setSel(k === sel ? null : k); setTool(null); }}>
              {(p) => <Settings key={p.key} p={p} k={of(p)} unit={unit} home={homeOf(scope)} change={(v, soon) => change(p.key, v, soon)} remove={() => remove(p.key)} leadsTo={leadsTo} way={ways.find((w) => w.id === p.thing?.id)} newLevel={newLevel}
                media={media} worldId={scope.worldId} make={async (values) => { const r = await addHeld(scope, { in: newLevel!.in, is: newLevel!.is, values }); if (!r.ok) return r.message; const to = of(p).blanks.find((b) => b.leads === "to")!, is = find(p.key); if (is) change(p.key, { ...is.values, [to.key]: r.value.id }); return null; }}
                back={async (b) => { await tail.current; const r = await putBack(scope, b); if (!r.ok) return setNote(r.message); router.push(`${homeOf(scope)}/things/${b.in.thing}/map?on=${r.value.id}`); }} />}
            </Rows>
          </>}
        </aside>
      )}
      <div className={`absolute bottom-5 ${layer ? "right-[370px]" : "right-5"}`}><ZoomControls view={view} /></div>
      {note && layer !== "Structure" && <p role="alert" className="absolute left-1/2 top-5 m-0 -translate-x-1/2 rounded-[8px] border border-line bg-surface-1 px-4 py-2 text-small text-danger">{note}</p>}
    </div>
  );
}

/** A layer whose tools aren't here yet: what's in it, and where that's changed until they are. */
function Elsewhere({ layer, names, levelPage }: { layer: Layer; names: string[]; levelPage: string }) {
  const there = ["Lighting", "Hazards", "Terrain", "Map"].includes(layer);
  return (
    <div className="flex min-h-0 flex-col gap-3 overflow-auto px-4 pb-4 text-small text-fg-secondary">
      {!!names.length && <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-fg">{[...names].sort((a, b) => a.localeCompare(b)).map((n, i) => <li key={i}>{n}</li>)}</ul>}
      <p className="m-0">{there ? <>{layer === "Map" ? "The picture and its scale are" : `${layer} ${layer === "Lighting" || layer === "Terrain" ? "is" : "are"}`} still changed on <Link href={levelPage} className="text-fg">the level’s page</Link>. The tools for it come here next.</> : "There are no tools for this layer yet."}</p>
    </div>
  );
}

/** What's on the level, by what it is and then its name, with the chosen one's settings open in its place. */
function Rows({ pieces, of, sel, query, setQuery, unit, pick, children }: { pieces: Piece[]; of: (p: Piece) => Kind; sel: string | null; query: string; setQuery: (q: string) => void; unit: string; pick: (key: string) => void; children: (p: Piece) => ReactNode }) {
  const list = useRef<HTMLUListElement>(null), was = useRef<{ key: string | null; name: string }>({ key: null, name: "" });
  useEffect(() => { if (sel) list.current?.querySelector(`[data-row="${sel}"]`)?.scrollIntoView({ block: "nearest" }); }, [sel]);
  const chosen = pieces.find((p) => p.key === sel), called = (p: Piece) => calledIn(of(p), p);
  // One that's being named keeps its place until it's let go.
  if (was.current.key !== sel) was.current = { key: sel, name: chosen ? called(chosen) : "" };
  const by = (p: Piece) => (p.key === sel ? was.current.name : called(p)), asked = query.trim().toLowerCase();
  const found = pieces.filter((p) => p.key === sel || called(p).toLowerCase().includes(asked)).map((p, i) => ({ p, i })).sort((a, b) => by(a.p).localeCompare(by(b.p)) || a.i - b.i).map((x) => x.p);
  return <>
    <div className="px-4 pb-1.5 pt-3"><h3 className="m-0 mb-1.5 text-small font-semibold text-fg-secondary">On this level</h3><Input type="search" aria-label="Search structures" placeholder="Search structures" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
    <ul ref={list} className="m-0 min-h-0 flex-1 list-none overflow-auto px-2 pb-3 pt-1">
      {!pieces.length && <li className="px-2 text-small text-fg-secondary">Nothing drawn yet.</li>}
      {!!pieces.length && !found.length && <li className="px-2 text-small text-fg-secondary">No structure matches that.</li>}
      {found.map((p) => { const k = of(p), l = lineOf(k, p), on = p.key === sel; return (
        <li key={p.key} data-row={p.key} className={`rounded-[6px] ${on ? "outline outline-1 -outline-offset-1 outline-amber" : ""}`}>
          <button type="button" aria-expanded={on} onClick={() => pick(p.key)} className="flex h-9 w-full cursor-pointer items-center gap-2.5 border-0 bg-transparent px-2 text-left text-small text-fg"><span aria-hidden="true" className="h-[5px] w-4 shrink-0 rounded-full" style={{ background: toneOf(k.built) }} /><span className="min-w-0 flex-1 truncate">{called(p)}</span><span className="shrink-0 text-fg-secondary">{l ? far(lengthOf(l), unit) : "not drawn"}</span></button>
          {on && children(p)}
        </li>); })}
    </ul>
  </>;
}

const plainly = (b: HeldBlank) => !!b.type && !b.many && !b.keys && !b.leads && ["number", "text", "dice", "choice", "color", "media", "yes-no"].includes(b.type);
/** The settings of one that's on the level: each is saved as it's changed. */
function Settings({ p, k, home, change, remove, leadsTo, way, newLevel, media, worldId, make, back }: {
  p: Piece; k: Kind; unit: string; home: string; change: (values: HeldThing["values"], soon?: boolean) => void; remove: () => void; leadsTo: Choice[]; way: Way | undefined; newLevel: NewLevel | null; media: MediaAsset[]; worldId: string;
  /** Makes a level for it to lead to, or says why it couldn't. */ make: (values: HeldThing["values"]) => Promise<string | null>; back: (b: NonNullable<Way["back"]>) => Promise<void>;
}) {
  const v = p.values, at = (b: HeldBlank) => v[b.key] ?? b.starts, id = (b: HeldBlank) => `set-${b.key}`, name = nameKey(k), [making, setMaking] = useState(false), [busy, setBusy] = useState(false);
  const [assets, setAssets] = useState(media), library: Media = { worldId, assets, added: (a) => setAssets((all) => [a, ...all]) };
  const openable = k.blanks.find((b) => b.shuts === "openable"), can = canOpen(k, p), fixed = !!openable && !can;
  const yes = k.blanks.filter((b) => b.type === "yes-no" && !b.many && !b.keys && !b.leads), order = (b: HeldBlank) => (b.shuts === "openable" ? 0 : b.opens ? 1 : b.shuts === "locked" ? 2 : 3);
  const to = k.blanks.find((b) => b.leads === "to"), both = k.blanks.find((b) => b.leads === "both"), rest = k.blanks.filter((b) => b.key !== name && b.type !== "yes-no" && plainly(b)), more = k.blanks.some((b) => b.key !== k.line && b.leads === undefined && !b.keyed && !plainly(b));
  const check = (label: string, on: boolean, flip: (on: boolean) => void, off = false, key?: string) => <label key={key} className={`flex items-center gap-2 text-small text-fg ${off ? "opacity-45" : "cursor-pointer"}`}><input type="checkbox" className={CHECK} checked={on} disabled={off} onChange={(e) => flip(e.target.checked)} />{label}</label>;
  return (
    <div className="flex flex-col gap-3 px-2.5 pb-3 pt-1">
      {name && k.built !== "wall" && <Field id="set-name" label="Name"><Input value={String(v[name] ?? "")} maxLength={120} onChange={(e) => change({ ...v, [name]: e.target.value || null }, true)} /></Field>}
      {!!yes.length && <div className="flex flex-wrap gap-x-5 gap-y-2">{yes.sort((a, b) => order(a) - order(b)).map((b) => <span key={b.key} className={b.shuts === "openable" ? "w-full" : ""}>{check(b.shuts === "openable" ? "Can be opened" : b.label, b.shuts === "openable" ? can : at(b) === true && !(fixed && order(b) < 3), (on) => change(flipped(k, v, b, on)), fixed && (order(b) === 1 || order(b) === 2))}</span>)}</div>}
      {to && <>
        <Field id={id(to)} label="Leads to"><Select value={making ? "new" : String(v[to.key] ?? "")} onChange={(e) => { const x = e.target.value; setMaking(x === "new"); if (x !== "new") change({ ...v, [to.key]: x || null }); }}><option value="">Choose a level</option>{leadsTo.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}{newLevel && <option value="new">A new level</option>}</Select></Field>
        {making && newLevel && <Fresh of={newLevel} library={library} busy={busy} add={async (values) => { setBusy(true); const problem = await make(values).catch(() => "The level wasn’t added. Try again."); setBusy(false); if (!problem) setMaking(false); return problem; }} />}
        {both && check("Goes both ways", at(both) !== false, (on) => change({ ...v, [both.key]: on }))}
        {way?.out === "missing" && way.to && !making && <p className="m-0 flex flex-col items-start gap-2 text-small text-fg-secondary"><span><strong className="text-danger">The way back from {way.to.name} is missing.</strong></span>{way.back && <Button disabled={busy} onClick={async () => { setBusy(true); await back(way.back!); setBusy(false); }}>Add it at the same position</Button>}</p>}
        {way?.by && way.to && <p className="m-0 text-small text-fg-secondary">Comes out at {way.by.name} on {way.to.name}.</p>}
      </>}
      {k.built !== "levelTransition" && k.blanks.filter((b) => b.keyed && b.keys && !b.stopsArea).map((b) => (
        <fieldset key={b.key} className="m-0 min-w-0 border-0 p-0"><legend className="mb-1.5 p-0 text-small text-fg-secondary">{b.label}</legend><div className="grid grid-cols-2 gap-2">{b.keys!.map((n) => { const has = (at(b) ?? {}) as Record<string, boolean | null>; return check(nice(asWords(n)), has[n] === true, (on) => change({ ...v, [b.key]: { ...Object.fromEntries(b.keys!.map((x) => [x, has[x] === true])), [n]: on } }), false, n); })}</div></fieldset>
      ))}
      {rest.map((b) => <Other key={b.key} id={id(b)} b={b} library={library} value={v} set={(s) => change({ ...v, ...valuesFrom([b], { [b.key]: s }) })} />)}
      {more && p.thing && <Link href={`${home}/things/${p.thing.id}`} className="text-small text-fg-secondary">Its other fields</Link>}
      <span><Button kind="danger" onClick={remove}>Remove</Button></span>
    </div>
  );
}
/** One of the fields the designer gave it: kept once it's left, or chosen. */
function Other({ id, b, library, value, set }: { id: string; b: HeldBlank; library: Media; value: HeldThing["values"]; set: (s: string) => void }) {
  const is = typedFrom([b], value)[b.key] as string, [text, setText] = useState(is), at = b.type === "choice" || b.type === "media";
  useEffect(() => setText(is), [is]);
  const control = <Control b={b} picks={[]} media={library} value={text} set={(s) => { setText(s); if (at) set(s); }} />;
  return <div onBlur={() => { if (!at && text !== is) set(text); }}>{b.type === "media" ? <><span className="mb-1.5 block text-small text-fg-secondary">{b.label}</span>{control}</> : <Field id={id} label={b.label}>{control}</Field>}</div>;
}
/** A new level, filled in where it's needed. */
function Fresh({ of, library, busy, add }: { of: NewLevel; library: Media; busy: boolean; add: (values: HeldThing["values"]) => Promise<string | null> }) {
  const [name, setName] = useState(""), [picture, setPicture] = useState(""), [problem, setProblem] = useState<string | null>(null);
  return (
    <div role="group" aria-label="New level" className="flex flex-col gap-2.5 rounded-[6px] border border-line p-3">
      {of.name && <Field id="new-level-name" label="New level’s name"><Input value={name} maxLength={120} autoFocus onChange={(e) => setName(e.target.value)} /></Field>}
      <div className="flex flex-col gap-1.5"><span className="text-label text-fg-secondary">Its map</span><MediaField {...library} label="Its map" value={picture} set={setPicture} /></div>
      <span><Button kind="primary" disabled={busy || (!!of.name && !name.trim())} onClick={async () => setProblem(await add({ ...(of.name ? { [of.name]: name.trim() } : {}), ...(picture ? { [of.picture]: picture } : {}) }))}>Add level</Button></span>
      {problem && <p role="alert" className="m-0 text-small text-danger">{problem}</p>}
    </div>
  );
}
