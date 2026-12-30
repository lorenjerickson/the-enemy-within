"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { Shape } from "@wanderlust/engine/system/area";
import { around, reached, stopping } from "@wanderlust/engine/system/reach";
import { type Drawn, type Grip, cornersOf, dragged, gripsOf, middleOf, pulled } from "../lib/level-areas";
import { bent, cornersAndMiddles, halfway, joined, shifted, snapped } from "../lib/level-lines";
import { type Light, type Spot, within } from "../lib/level-board";
import { downOf, far, roundLength } from "../lib/level-scale";
import { Button } from "@wanderlust/ui";
import { LevelLight } from "./LevelLight";
import { useMapView, ZoomControls } from "./W2Location";

/** Something on the level, where its position says it is, or all that its area takes up. */
export type Mark = { id: string; name: string; at: Spot; area?: Drawn; line?: Spot[]; /** How its line is told from others. */ tone?: number; /** There's a way through it. */ open?: boolean; /** What stops its area, and what its line stops. */ stoppedBy?: string[]; blocks?: string[]; /** It's what the ground is here: what it blocks stops at its edge. */ ground?: boolean; /** It lights the level. */ light?: Light; /** Its name isn't its own, so a line does without until it's open. */ unnamed?: boolean; /** The level it leads to; null while it isn't said. */ leads?: string | null };
const calledOn = (m: Mark) => (m.leads ? (m.unnamed ? `To ${m.leads}` : `${m.name}, to ${m.leads}`) : m.name);
/** A colour for each kind of line there is on a level, over again when there are more. */
export const TONES = [{ stroke: "stroke-fg", swatch: "bg-fg" }, { stroke: "stroke-teal", swatch: "bg-teal" }, { stroke: "stroke-amber", swatch: "bg-amber" }, { stroke: "stroke-success", swatch: "bg-success" }, { stroke: "stroke-danger", swatch: "bg-danger" }];
export const toneOf = (n = 0) => TONES[n % TONES.length]!;
type Drag = { x: number; y: number; from: Spot; moved: boolean; mark?: Mark; grip?: string; draws?: Shape };
const lined = (m: Mark, line: Spot[]): Mark => ({ ...m, line, at: line[0]! });
const linesOf = (marks: Mark[], but?: string) => marks.flatMap((m) => (m.line && m.id !== but ? [m.line] : []));
const moved = (m: Mark, at: Spot): Mark => ({ ...m, at, ...(m.area ? { area: { ...m.area, ...at } } : {}) });
const sizeOf = (m: Mark) => (m.area ? Math.max(m.area.length ?? 0, m.area.width ?? 0, (m.area.radius ?? 0) * 2) : 0);
/** A line, with an edge that shows it on any picture and room around it to take hold of. */
function Joined({ points, px, className, wide = 5, open }: { points: Spot[]; px: number; className: string; wide?: number; /** Only its ends are there, with a trace of it between them. */ open?: boolean }) {
  const at = points.map((p) => `${p.x},${p.y}`).join(" "), one = { points: at, fill: "none", strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return <><polyline {...one} strokeWidth={18 * px} stroke="transparent" /><polyline {...one} strokeWidth={(wide + 3) * px} className="stroke-canvas" />{open ? <>
    <polyline {...one} strokeWidth={1.5 * px} strokeDasharray={`${3 * px} ${5 * px}`} className={className} />
    {[[points[0]!, points[1]!], [points.at(-1)!, points.at(-2)!]].map(([end, on], i) => { const far = Math.hypot(on!.x - end!.x, on!.y - end!.y) || 1, x = (on!.x - end!.x) / far, y = (on!.y - end!.y) / far, w = 9 * px; return <line key={i} x1={end!.x - y * w} y1={end!.y + x * w} x2={end!.x + y * w} y2={end!.y - x * w} strokeWidth={wide * px} strokeLinecap="round" className={className} />; })}
  </> : <polyline {...one} strokeWidth={wide * px} className={className} />}</>;
}
/** As far as an area gets before a line on the level, or the edge of its ground, stops it; null when it's all of itself. */
const cutOff = (area: Drawn, by: string[] | undefined, marks: Mark[]): Spot[] | null => (by?.length ? reached(area, stopping(marks.flatMap((m) => (m.line ? [{ line: m.line, stops: !!m.blocks?.some((b) => by.includes(b)) }] : []))).concat(marks.flatMap((m) => (m.ground && m.area && m.blocks?.some((b) => by.includes(b)) ? around(m.area.shape === "circle" ? { x: m.area.x, y: m.area.y, radius: m.area.radius! } : cornersOf(m.area)) : [])))) : null);
/** The outline of an area, or of what it reaches, and for a line, room around it to take hold of. */
function Outline({ area, px, className, cut, color }: { area: Drawn; px: number; className: string; /** Its own, in place of the class's. */ color?: string; cut?: Spot[] | null }) {
  if (!cut && area.shape === "circle") return <circle cx={area.x} cy={area.y} r={area.radius!} strokeWidth={3 * px} style={{ stroke: color }} className={className} />;
  const points = (cut ?? cornersOf(area)).map((p) => `${p.x},${p.y}`).join(" ");
  return area.shape === "line" ? <><polyline points={points} strokeWidth={18 * px} stroke="transparent" fill="none" /><polyline points={points} strokeWidth={5 * px} strokeLinecap="round" style={{ stroke: color }} className={className} /></> : <polygon points={points} strokeWidth={3 * px} strokeLinejoin="round" style={{ stroke: color }} className={className} />;
}

/**
 * A level as its picture shows it, measured by how far across the picture is: one unit of the drawing is one of the
 * system's (feet, say), so whatever is put on it goes where its position says. The bar is a round distance at any zoom.
 * While something is being placed a click says where, a drag draws the shape it takes up, or each click
 * is a line's next corner. What's there is dragged to
 * move it and clicked to open it; an open area has grips to turn it and change its size.
 */
export function LevelPicture({ url, across, unit, marks = [], chosen = null, placing = null, tone, stoppedBy, without = null, lands = [], place, draw, join, change, open, children }: {
  url: string | null; across: number | null; unit: string; marks?: Mark[]; chosen?: string | null; /** What the next one put here is: at a spot, a shape to draw, or a line. */ placing?: "spot" | "joined" | Shape | null; tone?: number; /** What stops the area of the next one. */ stoppedBy?: string[]; /** How light it is with no lights on, 0 to 1. */ without?: number | null; /** Where what comes here one way from another level lands. */ lands?: { id: string; name: string; at: Spot; from: { name: string } }[];
  place?: (at: Spot) => void; draw?: (area: Drawn) => void; join?: (points: Spot[]) => void; change?: (to: Mark) => void; open?: (id: string) => void;
  /** What to do with it, over the picture; `ready` once it can be measured. */ children?: (ready: boolean) => ReactNode;
}) {
  const svg = useRef<SVGSVGElement>(null), drag = useRef<Drag | null>(null);
  const [image, setImage] = useState<{ url: string; width: number; height: number } | null>(null), [failed, setFailed] = useState<string | null>(null), [wide, setWide] = useState(0), [carried, setCarried] = useState<Mark | null>(null), [drawing, setDrawing] = useState<Drawn | null>(null), [corners, setCorners] = useState<Spot[]>([]), [next, setNext] = useState<Spot | null>(null);
  useEffect(() => { setCorners([]); setNext(null); }, [placing]);
  useEffect(() => {
    if (!url) return;
    const probe = new Image();
    probe.onload = () => setImage({ url, width: probe.naturalWidth, height: probe.naturalHeight });
    probe.onerror = () => setFailed(url);
    probe.src = url;
    return () => { probe.onload = probe.onerror = null; };
  }, [url]);
  const now = image?.url === url ? image : null, W = across && across > 0 ? across : 100, H = now ? downOf(W, now) : W, ready = !!now && !!across && across > 0;
  const view = useMapView(svg, W, H);
  // How many pixels of the screen one unit takes.
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const measure = () => setWide(Math.min(el.clientWidth / W, el.clientHeight / H));
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, [W, H, now]);
  const all = useMemo(() => marks.map((m) => (carried?.id === m.id ? carried : m)), [marks, carried]), cuts = useMemo(() => new Map(all.flatMap((m) => { const cut = m.area && cutOff(m.area, m.stoppedBy, all); return cut ? [[m.id, cut] as const] : []; })), [all]);
  const lights = useMemo(() => all.flatMap((m) => (m.area && m.light ? [{ ...m.light, id: m.id, area: m.area, cut: cuts.get(m.id) ?? null }] : [])), [all, cuts]);
  const perUnit = wide * view.zoom, bar = across && perUnit ? roundLength(140 / perUnit) : null, px = perUnit ? 1 / perUnit : 0;
  const spot = (e: { clientX: number; clientY: number }): Spot => { const m = svg.current?.getScreenCTM(); const p = m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : { x: 0, y: 0 }; return { x: p.x, y: p.y }; };
  const inside = (p: Spot) => within(p, W, H);
  const near = (p: Spot, lines: Spot[][]) => inside(snapped(inside(p), lines, 10 * px));
  /** Where a line's next corner goes: it can meet its own first ones too. */
  const corner = (p: Spot) => near(p, [...linesOf(marks), ...corners.map((c) => [c])]);
  const finish = () => { if (corners.length > 1) join?.(corners); };
  const add = (p: Spot) => { const all = joined([...corners, p]); if (all.length === corners.length) finish(); else setCorners(all); };
  /** What's being dragged, as it is with the pointer here. */
  const at = (d: Drag, e: PointerEvent): Mark => { const p = spot(e), m = d.mark!; return m.line ? lined(m, d.grip ? bent(m.line, d.grip, near(p, [...linesOf(marks, m.id), ...m.line.flatMap((c, i) => (d.grip === `corner ${i}` ? [] : [[c]]))])) : shifted(m.line, { x: p.x - d.from.x, y: p.y - d.from.y }, W, H)) : d.grip ? { ...m, area: pulled(m.area!, d.grip as Grip, p) } : moved(m, inside({ x: m.at.x + p.x - d.from.x, y: m.at.y + p.y - d.from.y })); };
  const drawn = (d: Drag, e: PointerEvent) => dragged(d.draws!, inside(d.from), inside(spot(e)));
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const on = (e.target as Element).closest("[data-mark]"), id = on?.getAttribute("data-mark"), grip = (e.target as Element).closest("[data-grip]")?.getAttribute("data-grip");
    svg.current?.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, from: spot(e), moved: false, ...(placing ? (placing === "spot" || placing === "joined" ? {} : { draws: placing }) : { mark: marks.find((m) => m.id === id), ...(grip ? { grip } : {}) }) };
  };
  const over = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (placing === "joined") setNext(corner(spot(e)));
    if (!d || (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4)) return;
    d.moved = true;
    if (d.draws) return setDrawing(drawn(d, e));
    if (d.mark) return setCarried(at(d, e));
    view.panBy(e.clientX - d.x, e.clientY - d.y);
    Object.assign(d, { x: e.clientX, y: e.clientY });
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    setCarried(null);
    setDrawing(null);
    if (!d) return;
    if (d.draws) { const area = d.moved && drawn(d, e); if (area) draw?.(area); return; }
    if (d.mark) return d.moved ? change?.(at(d, e)) : d.grip ? undefined : open?.(d.mark.id);
    if (d.moved) return;
    if (placing === "joined") add(corner(spot(e))); else if (placing) place?.(inside(spot(e)));
  };
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 200 : 60, keys: Record<string, () => void> = {
      "+": () => view.zoomBy(1.25), "=": () => view.zoomBy(1.25), "-": () => view.zoomBy(1 / 1.25), "0": view.fit,
      ArrowLeft: () => view.panBy(step, 0), ArrowRight: () => view.panBy(-step, 0), ArrowUp: () => view.panBy(0, step), ArrowDown: () => view.panBy(0, -step),
      // In the middle of what's shown.
      ...(placing ? { Enter: () => { const [x, y, w, h] = view.viewBox.split(" ").map(Number) as [number, number, number, number]; const mid = inside({ x: x + w / 2, y: y + h / 2 }); if (placing === "joined") return corners.length > 1 ? finish() : join?.([mid, inside({ x: mid.x + w / 8, y: mid.y })]); const area = placing === "spot" ? null : dragged(placing, mid, inside({ x: mid.x + w / 8, y: mid.y + (placing === "rectangle" ? h / 8 : 0) })); if (placing === "spot") place?.(mid); else if (area) draw?.(area); } } : {}),
      ...(placing === "joined" ? { Backspace: () => setCorners((all) => all.slice(0, -1)) } : {}),
    }, k = keys[e.key];
    if (k) { e.preventDefault(); k(); }
  };
  const markKey = (m: Mark) => (e: KeyboardEvent) => {
    const by = e.shiftKey ? 5 : 1, to: Record<string, Spot> = { ArrowLeft: { x: -by, y: 0 }, ArrowRight: { x: by, y: 0 }, ArrowUp: { x: 0, y: -by }, ArrowDown: { x: 0, y: by } }, d = to[e.key];
    if (e.key === "Enter" || e.key === " ") open?.(m.id); else if (d) change?.(m.line ? lined(m, shifted(m.line, d, W, H)) : moved(m, inside({ x: m.at.x + d.x, y: m.at.y + d.y }))); else return;
    e.preventDefault();
    e.stopPropagation();
  };
  const says = !url ? "Choose a picture to see the level here." : failed === url ? "The picture couldn’t be loaded. Reload the page to try again." : null;
  return (
    <div className="flex flex-col gap-2">
      {children?.(ready)}
      <div className="relative h-[60vh] min-h-[320px] overflow-hidden rounded-[8px] border border-line bg-surface-1">
        {says && <p className="absolute inset-0 m-0 flex items-center justify-center text-small text-fg-muted">{says}</p>}
        <svg ref={svg} viewBox={view.viewBox} preserveAspectRatio="xMidYMid meet" role="application" tabIndex={now ? 0 : -1} onKeyDown={key}
          aria-label={`The level. Scroll or press plus and minus to zoom, drag or use the arrows to pan, 0 for the whole picture.${placing === "spot" ? " Click where it goes, or press Enter for the middle." : placing === "joined" ? " Click each corner, then the last one again or Enter to finish. Backspace takes the last one away." : placing ? " Drag to draw it, or press Enter for one in the middle." : ""}`}
          className={`absolute inset-0 h-full w-full touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber ${placing ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"}`} style={now ? undefined : { visibility: "hidden" }}
          onPointerDown={down} onPointerMove={over} onPointerUp={up} onPointerCancel={() => { drag.current = null; setCarried(null); setDrawing(null); }}>
          {now && <image href={now.url} width={W} height={H} preserveAspectRatio="none" />}
          {ready && <LevelLight lights={lights} without={without ?? 1} width={W} height={H} />}
          {ready && !!px && [...all].sort((a, b) => Number(!!a.line) - Number(!!b.line) || Number(!!b.ground) - Number(!!a.ground) || sizeOf(b) - sizeOf(a) || Number(!a.area) - Number(!b.area)).map((m) => {
            const on = m.id === chosen, mid = m.line ? halfway(m.line) : m.area ? middleOf(m.area) : m.at;
            return (
              <g key={m.id} data-mark={m.id} role="button" tabIndex={0} aria-label={`${calledOn(m)}, ${m.open ? "open, " : ""}${m.line ? `line of ${m.line.length} points from ` : m.area ? `${m.area.shape}, ${cuts.has(m.id) ? "cut off, " : ""}` : ""}${far(m.at.x, unit)} across and ${far(m.at.y, unit)} down`} aria-pressed={on} onKeyDown={markKey(m)}
                className={`focus-visible:outline-none [&:focus-visible_.mark]:stroke-fg ${placing ? "pointer-events-none" : "cursor-pointer"}`}>
                {m.line && <Joined points={m.line} px={px} open={m.open} wide={on ? 7 : 5} className={`mark ${toneOf(m.tone).stroke}`} />}
                {m.area && on && cuts.has(m.id) && <g strokeDasharray={`${4 * px} ${6 * px}`} opacity={0.6} className="pointer-events-none"><Outline area={m.area} px={px / 2} className="fill-none stroke-fg" /></g>}
                {m.area && <Outline area={m.area} cut={cuts.get(m.id)} px={px} color={m.light && !on && m.light.color ? `${m.light.color}80` : undefined} className={`mark ${m.area.shape === "line" ? "fill-none" : m.light ? "fill-transparent" : m.ground ? (on ? "fill-fg/25" : "fill-fg/15") : on ? "fill-amber/35" : "fill-amber/20"} ${on ? "stroke-fg" : m.light ? "stroke-amber/50" : m.ground ? "stroke-fg/60" : "stroke-amber"}`} />}
                <g transform={`translate(${mid.x} ${mid.y}) scale(${px})`}>
                  {!m.area && !m.line && <circle r={13} strokeWidth={3} className={`mark ${on ? "fill-amber stroke-fg" : "fill-surface-1 stroke-amber"}`} />}
                  {!m.area && !m.line && <text textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={700} className={on ? "fill-canvas" : "fill-fg"}>{m.name.trim().slice(0, 1).toUpperCase()}</text>}
                  {(!m.line || on || !m.unnamed || !!m.leads) && <text y={m.line ? 20 : m.area ? (m.area.shape === "line" ? 18 : 4) : 28} textAnchor="middle" fontSize={12} fontWeight={600} strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: "stroke" }} className="fill-fg stroke-surface-1">{calledOn(m)}</text>}
                </g>
              </g>
            );
          })}
          {/* Where one lands is where it's said on the other level: here it's only shown. */}
          {ready && !!px && lands.map((l) => { const p = within(l.at, W, H), off = Math.hypot(p.x - l.at.x, p.y - l.at.y) > 0.1, says = `${l.name} from ${l.from.name} lands ${off ? "off this edge" : "here"}`, side = p.x > W * 0.8 ? "end" : p.x < W * 0.2 ? "start" : "middle"; return (
            <g key={l.id} data-lands={l.id} role="img" aria-label={`${says}, ${far(l.at.x, unit)} across and ${far(l.at.y, unit)} down`} className="pointer-events-none" transform={`translate(${off ? Math.min(Math.max(p.x, 16 * px), W - 16 * px) : p.x} ${off ? Math.min(Math.max(p.y, 16 * px), H - 34 * px) : p.y}) scale(${px})`}>
              <circle r={12} strokeWidth={6} className="fill-none stroke-canvas" /><circle r={12} strokeWidth={3} strokeDasharray="5 4" className="fill-none stroke-fg" /><circle r={3.5} className="fill-fg stroke-canvas" />
              <text x={side === "end" ? 12 : side === "start" ? -12 : 0} y={27} textAnchor={side} fontSize={12} fontWeight={600} strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: "stroke" }} className="fill-fg stroke-surface-1">{says}</text>
            </g>); })}
          {/* Over everything, so that something in the area can't be in the way of its grips. */}
          {ready && !!px && !placing && marks.filter((m) => m.id === chosen && (m.area || m.line)).map((m) => (carried?.id === m.id ? carried : m)).map((m) => (
            <g key={m.id} data-mark={m.id}>{(m.line ? cornersAndMiddles(m.line) : gripsOf(m.area!, 26 * px)).map((g) => <g key={g.grip} data-grip={g.grip} className={g.grip === "turn" ? "cursor-grab" : "cursor-crosshair"}><title>{g.does}</title><circle cx={g.at.x} cy={g.at.y} r={12 * px} fill="transparent" /><circle cx={g.at.x} cy={g.at.y} r={(g.grip.startsWith("between") ? 4 : 6) * px} strokeWidth={2 * px} className={`${g.grip === "turn" || g.grip.startsWith("between") ? "fill-amber" : "fill-fg"} stroke-canvas`} /></g>)}</g>
          ))}
          {ready && !!px && placing === "joined" && !!(corners.length || next) && <g className="pointer-events-none">
            <Joined points={[...corners, ...(next ? [next] : [])]} px={px} className={toneOf(tone).stroke} />
            {[...corners, ...(next ? [next] : [])].map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={5 * px} strokeWidth={2 * px} className="fill-fg stroke-canvas" />)}
          </g>}
          {drawing && <Outline area={drawing} cut={cutOff(drawing, stoppedBy, marks)} px={px} className={`pointer-events-none stroke-fg ${drawing.shape === "line" ? "fill-none" : "fill-amber/35"}`} />}
        </svg>
        {now && bar && <div className="pointer-events-none absolute bottom-4 left-4 rounded-[6px] bg-surface-1/95 px-2 py-1.5 text-small text-fg"><div aria-hidden="true" className="mb-1 h-1.5 border-x border-b border-fg" style={{ width: bar * perUnit }} />{far(bar, unit)}</div>}
        {placing === "joined" && !!corners.length && <div className="absolute left-4 top-4 flex gap-2"><Button type="button" kind="primary" disabled={corners.length < 2} onClick={finish}>Finish</Button><Button type="button" onClick={() => setCorners((all) => all.slice(0, -1))}>Undo corner</Button></div>}
        {now && <div className="absolute bottom-4 right-4"><ZoomControls view={view} /></div>}
      </div>
      {now && <p className="m-0 text-small text-fg-secondary">{across ? `${far(W, unit)} across and ${far(H, unit)} down.` : "Fill in how far across the picture is, and the level can be measured."}</p>}
    </div>
  );
}
