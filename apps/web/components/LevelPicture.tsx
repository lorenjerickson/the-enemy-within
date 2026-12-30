"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { downOf, far, roundLength } from "../lib/level-scale";
import { useMapView, ZoomControls } from "./W2Location";

/**
 * A level as its picture shows it, measured by how far across the picture is: one unit of the drawing is one of the
 * system's (feet, say), so whatever is put on it goes where its position says. The bar is a round distance at any zoom.
 */
export function LevelPicture({ url, across, unit }: { url: string | null; across: number | null; unit: string }) {
  const svg = useRef<SVGSVGElement>(null), drag = useRef<{ x: number; y: number } | null>(null);
  const [image, setImage] = useState<{ url: string; width: number; height: number } | null>(null), [failed, setFailed] = useState<string | null>(null), [wide, setWide] = useState(0);
  useEffect(() => {
    if (!url) return;
    const probe = new Image();
    probe.onload = () => setImage({ url, width: probe.naturalWidth, height: probe.naturalHeight });
    probe.onerror = () => setFailed(url);
    probe.src = url;
    return () => { probe.onload = probe.onerror = null; };
  }, [url]);
  const now = image?.url === url ? image : null, W = across && across > 0 ? across : 100, H = now ? downOf(W, now) : W;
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
  const perUnit = wide * view.zoom, bar = across && perUnit ? roundLength(140 / perUnit) : null;
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 200 : 60, keys: Record<string, () => void> = {
      "+": () => view.zoomBy(1.25), "=": () => view.zoomBy(1.25), "-": () => view.zoomBy(1 / 1.25), "0": view.fit,
      ArrowLeft: () => view.panBy(step, 0), ArrowRight: () => view.panBy(-step, 0), ArrowUp: () => view.panBy(0, step), ArrowDown: () => view.panBy(0, -step),
    }, k = keys[e.key];
    if (k) { e.preventDefault(); k(); }
  };
  const says = !url ? "Choose a picture to see the level here." : failed === url ? "The picture couldn’t be loaded. Reload the page to try again." : null;
  return (
    <div className="flex flex-col gap-2">
      <div className="relative h-[60vh] min-h-[320px] overflow-hidden rounded-[8px] border border-line bg-surface-1">
        {says && <p className="absolute inset-0 m-0 flex items-center justify-center text-small text-fg-muted">{says}</p>}
        <svg ref={svg} viewBox={view.viewBox} preserveAspectRatio="xMidYMid meet" role="application" tabIndex={now ? 0 : -1} onKeyDown={key}
          aria-label="The level. Scroll or press plus and minus to zoom, drag or use the arrows to pan, 0 for the whole picture."
          className="absolute inset-0 h-full w-full touch-none cursor-grab active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber" style={now ? undefined : { visibility: "hidden" }}
          onPointerDown={(e) => { svg.current?.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
          onPointerMove={(e) => { const d = drag.current; if (!d) return; view.panBy(e.clientX - d.x, e.clientY - d.y); drag.current = { x: e.clientX, y: e.clientY }; }}
          onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
          {now && <image href={now.url} width={W} height={H} preserveAspectRatio="none" />}
        </svg>
        {now && bar && <div className="pointer-events-none absolute bottom-4 left-4 rounded-[6px] bg-surface-1/95 px-2 py-1.5 text-small text-fg"><div aria-hidden="true" className="mb-1 h-1.5 border-x border-b border-fg" style={{ width: bar * perUnit }} />{far(bar, unit)}</div>}
        {now && <div className="absolute bottom-4 right-4"><ZoomControls view={view} /></div>}
      </div>
      {now && <p className="m-0 text-small text-fg-secondary">{across ? `${far(W, unit)} across and ${far(H, unit)} down.` : "Fill in how far across the picture is, and the level can be measured."}</p>}
    </div>
  );
}
