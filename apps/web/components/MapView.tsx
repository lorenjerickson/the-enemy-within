"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import type { Point } from "@wanderlust/engine/mapScale";
import { Button } from "@wanderlust/ui";
import { clampZoom, zoomLabel } from "../lib/mapWords";

/**
 * W2: pan and zoom on a map (Loren, 2026-12-22: "the map can be panned and zoomed, which is an absolute requirement"),
 * as the play map does it (F6P4, the old play map): the SVG's view over the image, the wheel zooming toward the pointer,
 * 25% to 800% (clampZoom), a drag to pan, and the keyboard. Zoom 1 is the whole map.
 */
export function useMapView(svg: RefObject<SVGSVGElement | null>, W: number, H: number) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  // The same picture measured anew is seen as it was.
  const [size, setSize] = useState(W);
  if (size !== W) { setSize(W); setPan({ x: (pan.x * W) / size, y: (pan.y * W) / size }); }
  const w = W / zoom, h = H / zoom, x = (W - w) / 2 + pan.x, y = (H - h) / 2 + pan.y;
  const now = useRef({ zoom, pan, W, H });
  now.current = { zoom, pan, W, H };
  /** Zoom by a factor, keeping a spot (the pointer, or the middle) where it is. */
  const zoomBy = (f: number, at?: Point) => {
    const { zoom: z0, pan: p0, W: w_, H: h_ } = now.current;
    const z1 = clampZoom(z0 * f);
    const w0 = w_ / z0, h0 = h_ / z0, w1 = w_ / z1, h1 = h_ / z1;
    const x0 = (w_ - w0) / 2 + p0.x, y0 = (h_ - h0) / 2 + p0.y;
    const spot = at ?? { x: x0 + w0 / 2, y: y0 + h0 / 2 };
    const fx = (spot.x - x0) / w0, fy = (spot.y - y0) / h0;
    setZoom(z1);
    setPan({ x: spot.x - fx * w1 - (w_ - w1) / 2, y: spot.y - fy * h1 - (h_ - h1) / 2 });
  };
  /** Pan by a distance on screen, in CSS pixels. */
  const panBy = (dx: number, dy: number) => {
    const scale = svg.current?.getScreenCTM()?.a || 1;
    setPan((v) => ({ x: v.x - dx / scale, y: v.y - dy / scale }));
  };
  const fit = () => { setZoom(1); setPan({ x: 0, y: 0 }); };
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const m = el.getScreenCTM();
      const at = m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : undefined;
      zoomBy(Math.exp(-e.deltaY * 0.0015), at ? { x: at.x, y: at.y } : undefined);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [svg]); // eslint-disable-line react-hooks/exhaustive-deps
  return { viewBox: `${x} ${y} ${w} ${h}`, zoom, zoomBy, panBy, fit };
}

/** The zoom controls over a map: out, the zoom, in, and the whole map. */
export function ZoomControls({ view }: { view: ReturnType<typeof useMapView> }) {
  return (
    <div role="group" aria-label="Zoom" className="flex items-center gap-1 rounded-[8px] border border-line bg-surface-1/95 p-1">
      <Button kind="ghost" onClick={() => view.zoomBy(1 / 1.25)} aria-label="Zoom out" disabled={view.zoom <= 0.25}>−</Button>
      <span className="min-w-12 text-center text-small text-fg-secondary" aria-live="polite">{zoomLabel(view.zoom)}</span>
      <Button kind="ghost" onClick={() => view.zoomBy(1.25)} aria-label="Zoom in" disabled={view.zoom >= 8}>+</Button>
      <Button kind="ghost" onClick={view.fit}>Whole map</Button>
    </div>
  );
}
