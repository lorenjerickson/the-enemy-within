"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { Spot } from "../lib/level-board";
import { downOf, far, roundLength } from "../lib/level-scale";
import { useMapView, ZoomControls } from "./W2Location";

/** Something on the level, where its position says it is. */
export type Mark = { id: string; name: string; at: Spot };
type Drag = { x: number; y: number; from: Spot; moved: boolean; mark?: Mark };

/**
 * A level as its picture shows it, measured by how far across the picture is: one unit of the drawing is one of the
 * system's (feet, say), so whatever is put on it goes where its position says. The bar is a round distance at any zoom.
 * While something is being placed a click says where; what's there is dragged to move it, and clicked to open it.
 */
export function LevelPicture({ url, across, unit, marks = [], chosen = null, placing = false, place, move, open, children }: {
  url: string | null; across: number | null; unit: string; marks?: Mark[]; chosen?: string | null; placing?: boolean;
  place?: (at: Spot, size: { across: number; down: number }) => void; move?: (id: string, at: Spot, size: { across: number; down: number }) => void; open?: (id: string) => void;
  /** What to do with it, over the picture; `ready` once it can be measured. */ children?: (ready: boolean) => ReactNode;
}) {
  const svg = useRef<SVGSVGElement>(null), drag = useRef<Drag | null>(null);
  const [image, setImage] = useState<{ url: string; width: number; height: number } | null>(null), [failed, setFailed] = useState<string | null>(null), [wide, setWide] = useState(0), [carried, setCarried] = useState<Mark | null>(null);
  useEffect(() => {
    if (!url) return;
    const probe = new Image();
    probe.onload = () => setImage({ url, width: probe.naturalWidth, height: probe.naturalHeight });
    probe.onerror = () => setFailed(url);
    probe.src = url;
    return () => { probe.onload = probe.onerror = null; };
  }, [url]);
  const now = image?.url === url ? image : null, W = across && across > 0 ? across : 100, H = now ? downOf(W, now) : W, size = { across: W, down: H }, ready = !!now && !!across && across > 0;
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
  const perUnit = wide * view.zoom, bar = across && perUnit ? roundLength(140 / perUnit) : null, px = perUnit ? 1 / perUnit : 0;
  const spot = (e: { clientX: number; clientY: number }): Spot => { const m = svg.current?.getScreenCTM(); const p = m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : { x: 0, y: 0 }; return { x: p.x, y: p.y }; };
  const at = (d: Drag, e: PointerEvent): Spot => { const p = spot(e); return { x: d.mark!.at.x + p.x - d.from.x, y: d.mark!.at.y + p.y - d.from.y }; };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const id = (e.target as Element).closest("[data-mark]")?.getAttribute("data-mark");
    svg.current?.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, from: spot(e), moved: false, mark: placing ? undefined : marks.find((m) => m.id === id) };
  };
  const over = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4)) return;
    d.moved = true;
    if (d.mark) return setCarried({ ...d.mark, at: at(d, e) });
    view.panBy(e.clientX - d.x, e.clientY - d.y);
    Object.assign(d, { x: e.clientX, y: e.clientY });
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    setCarried(null);
    if (!d) return;
    if (d.mark) return d.moved ? move?.(d.mark.id, at(d, e), size) : open?.(d.mark.id);
    if (placing && !d.moved) place?.(spot(e), size);
  };
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 200 : 60, keys: Record<string, () => void> = {
      "+": () => view.zoomBy(1.25), "=": () => view.zoomBy(1.25), "-": () => view.zoomBy(1 / 1.25), "0": view.fit,
      ArrowLeft: () => view.panBy(step, 0), ArrowRight: () => view.panBy(-step, 0), ArrowUp: () => view.panBy(0, step), ArrowDown: () => view.panBy(0, -step),
      // In the middle of what's shown.
      ...(placing ? { Enter: () => { const [x, y, w, h] = view.viewBox.split(" ").map(Number) as [number, number, number, number]; place?.({ x: x + w / 2, y: y + h / 2 }, size); } } : {}),
    }, k = keys[e.key];
    if (k) { e.preventDefault(); k(); }
  };
  const markKey = (m: Mark) => (e: KeyboardEvent) => {
    const by = e.shiftKey ? 5 : 1, to: Record<string, Spot> = { ArrowLeft: { x: -by, y: 0 }, ArrowRight: { x: by, y: 0 }, ArrowUp: { x: 0, y: -by }, ArrowDown: { x: 0, y: by } }, d = to[e.key];
    if (e.key === "Enter" || e.key === " ") open?.(m.id); else if (d) move?.(m.id, { x: m.at.x + d.x, y: m.at.y + d.y }, size); else return;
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
          aria-label={`The level. Scroll or press plus and minus to zoom, drag or use the arrows to pan, 0 for the whole picture.${placing ? " Click where it goes, or press Enter for the middle." : ""}`}
          className={`absolute inset-0 h-full w-full touch-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber ${placing ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"}`} style={now ? undefined : { visibility: "hidden" }}
          onPointerDown={down} onPointerMove={over} onPointerUp={up} onPointerCancel={() => { drag.current = null; setCarried(null); }}>
          {now && <image href={now.url} width={W} height={H} preserveAspectRatio="none" />}
          {ready && !!px && marks.map((m) => (carried?.id === m.id ? carried : m)).map((m) => (
            <g key={m.id} data-mark={m.id} transform={`translate(${m.at.x} ${m.at.y}) scale(${px})`} role="button" tabIndex={0} aria-label={`${m.name}, ${far(m.at.x, unit)} across and ${far(m.at.y, unit)} down`} aria-pressed={m.id === chosen} onKeyDown={markKey(m)}
              className={`focus-visible:outline-none [&:focus-visible>circle]:stroke-fg ${placing ? "pointer-events-none" : "cursor-pointer"}`}>
              <circle r={13} strokeWidth={3} className={m.id === chosen ? "fill-amber stroke-fg" : "fill-surface-1 stroke-amber"} />
              <text textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={700} className={m.id === chosen ? "fill-bg" : "fill-fg"}>{m.name.trim().slice(0, 1).toUpperCase()}</text>
              <text y={28} textAnchor="middle" fontSize={12} fontWeight={600} strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: "stroke" }} className="fill-fg stroke-surface-1">{m.name}</text>
            </g>
          ))}
        </svg>
        {now && bar && <div className="pointer-events-none absolute bottom-4 left-4 rounded-[6px] bg-surface-1/95 px-2 py-1.5 text-small text-fg"><div aria-hidden="true" className="mb-1 h-1.5 border-x border-b border-fg" style={{ width: bar * perUnit }} />{far(bar, unit)}</div>}
        {now && <div className="absolute bottom-4 right-4"><ZoomControls view={view} /></div>}
      </div>
      {now && <p className="m-0 text-small text-fg-secondary">{across ? `${far(W, unit)} across and ${far(H, unit)} down.` : "Fill in how far across the picture is, and the level can be measured."}</p>}
    </div>
  );
}
