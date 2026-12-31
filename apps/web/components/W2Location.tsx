"use client";
import { useEffect, useRef, useState, useTransition, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { useRouter } from "next/navigation";
import type { Level, Light, ScopeRef, Structure } from "@wanderlust/contracts";
import { SoftLight } from "./MapParts";
import { Button, Field, Input } from "@wanderlust/ui";
import { mapFeet, markerDiameter, scaleFromMarker, type Point } from "@wanderlust/engine/mapScale";
import { addLevel, addLocation, saveLevel } from "../app/maps-actions";
import { uploadFile } from "../lib/upload";
import { useTokenSpace } from "./SystemLists";
import { clampZoom, zoomLabel } from "../lib/mapWords";
import { checkMediaFile } from "@wanderlust/client";

/**
 * W2, "Build a world" step 2 (Figma page 1, frames 2–3): adding a location with its map, the map's scale, and the
 * map added to a location that has none. A map starts from its background image (Loren, 2026-12-21); the scale is
 * one token's space on the map (Loren: "squares are irrelevant… 5 ft"). The old app's location and its Map layer are
 * the baseline; generating a map from a description is a later slice.
 */

/** The first level a new location's map goes on. */
const FIRST_LEVEL = "Ground level";

/** The map image, checked as it's chosen (type and size, in the media library's words). */
function MapFile({ id, onFile, onProblem, disabled }: { id: string; onFile: (f: File | null) => void; onProblem: (m: string | null) => void; disabled?: boolean }) {
  return (
    <Input id={id} type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={disabled} className="py-1"
      onChange={(e) => {
        const f = e.currentTarget.files?.[0] ?? null;
        const bad = f ? checkMediaFile(f) : null;
        onProblem(bad ? bad.message : null);
        onFile(bad ? null : f);
      }} />
  );
}

/** A new location: its name and its map image, in one action; then the scale step. */
export function NewLocationForm({ scope, base, parent }: { scope: ScopeRef; base: string; parent: string | null }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  const [busy, start] = useTransition();
  const waits = !name.trim() ? "Name it first." : !file ? "Choose its map image." : null;
  const create = () => start(async () => {
    if (!file || !name.trim()) return;
    setNote(null);
    let made: string | null = null;
    try {
      const at = await addLocation(scope, { name: name.trim(), description: "", parent });
      if (!at.ok) return setNote(at.message);
      // From here the location exists: if the map can't be added, Location offers to add it (no second location).
      made = at.value.id;
      const image = await uploadFile(scope.worldId, file, "map", setSent);
      if (!image.ok) return router.push(`${base}/maps/${made}?note=${encodeURIComponent(image.message)}`);
      const level = await addLevel(scope, { name: FIRST_LEVEL, location: made, map: image.value.id }, null);
      if (!level.ok) return router.push(`${base}/maps/${made}?note=${encodeURIComponent(level.message)}`);
      router.push(`${base}/maps/levels/${level.value.id}/scale`);
    } catch {
      const lost = "The connection dropped. Try again.";
      if (made) return router.push(`${base}/maps/${made}?note=${encodeURIComponent(lost)}`);
      setNote(lost);
    }
  });
  return (
    <form className="flex max-w-[640px] flex-col gap-5" onSubmit={(e) => { e.preventDefault(); create(); }}>
      <Field id="location-name" label="Name">
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus disabled={busy} />
      </Field>
      <Field id="location-map" label="Its map" hint="An image of the place from above. It's the map's background; you set its scale next.">
        <MapFile id="location-map" onFile={setFile} onProblem={setNote} disabled={busy} />
      </Field>
      <div className="flex items-center gap-3">
        <Button kind="primary" type="submit" disabled={!!waits || busy} aria-describedby={waits ? "location-waits" : undefined}>Create location</Button>
        <a href={base} className="text-small text-fg-secondary">Cancel</a>
        {waits && <span id="location-waits" className="text-small text-fg-secondary">{waits}</span>}
        {busy && sent !== null && <span className="text-small text-fg-secondary">Sending the map… {Math.round(sent * 100)}%</span>}
      </div>
      {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
    </form>
  );
}

/** A location with no map yet: its map image, on its first level (or a new one); then the scale step. */
export function AddMap({ scope, base, location, level }: { scope: ScopeRef; base: string; location: string; level: Level | null }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const add = () => start(async () => {
    if (!file) return;
    setNote(null);
    try {
      const image = await uploadFile(scope.worldId, file, "map", () => {});
      if (!image.ok) return setNote(image.message);
      const saved = level ? await saveLevel(scope, level, { map: image.value.id }) : await addLevel(scope, { name: FIRST_LEVEL, location, map: image.value.id }, null);
      if (!saved.ok) return setNote(saved.message);
      router.push(`${base}/maps/levels/${saved.value.id}/scale`);
    } catch {
      setNote("The connection dropped. Try again.");
    }
  });
  return (
    <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); add(); }}>
      <Field id="add-map" label="Its map" hint="An image of the place from above. It's the map's background; you set its scale next.">
        <MapFile id="add-map" onFile={setFile} onProblem={setNote} disabled={busy} />
      </Field>
      <div className="flex items-center gap-3">
        <Button kind="primary" type="submit" disabled={!file || busy} aria-describedby={!file ? "add-map-waits" : undefined}>Add the map</Button>
        {!file && <span id="add-map-waits" className="text-small text-fg-secondary">Choose its map image.</span>}
      </div>
      {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
    </form>
  );
}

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

/**
 * Location's map (W2, Figma frame 3): it fills the view; the wheel or the buttons zoom, a drag pans, and the keyboard
 * does both (+ and −, the arrows, 0 for the whole map).
 */
export function LocationMap({ mapUrl, label, background, light }: {
  mapUrl: string; label: string; background: string;
  /** W3: its lighting, drawn as the map editor draws it. */
  light?: { lights: Light[]; walls: Structure[]; perFoot: number; illumination: number };
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [image, setImage] = useState<{ width: number; height: number } | null>(null);
  useEffect(() => {
    const probe = new Image();
    probe.onload = () => setImage({ width: probe.naturalWidth, height: probe.naturalHeight });
    probe.src = mapUrl;
  }, [mapUrl]);
  const W = image?.width ?? 1000, H = image?.height ?? 1000;
  const view = useMapView(svg, W, H);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 200 : 60;
    const keys: Record<string, () => void> = {
      "+": () => view.zoomBy(1.25), "=": () => view.zoomBy(1.25), "-": () => view.zoomBy(1 / 1.25), "0": view.fit,
      ArrowLeft: () => view.panBy(step, 0), ArrowRight: () => view.panBy(-step, 0), ArrowUp: () => view.panBy(0, step), ArrowDown: () => view.panBy(0, -step),
    };
    const k = keys[e.key];
    if (!k) return;
    e.preventDefault();
    k();
  };
  return (
    <>
      <svg ref={svg} viewBox={view.viewBox} preserveAspectRatio="xMidYMid meet" role="application" tabIndex={0} onKeyDown={key}
        aria-label={`${label}. Scroll or press plus and minus to zoom, drag or use the arrows to pan, 0 for the whole map.`}
        className="absolute inset-0 h-full w-full touch-none cursor-grab active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
        style={{ background }}
        onPointerDown={(e) => { svg.current?.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; view.panBy(e.clientX - d.x, e.clientY - d.y); drag.current = { x: e.clientX, y: e.clientY }; }}
        onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        {image && <image href={mapUrl} width={W} height={H} />}
        {image && light && <SoftLight {...light} view={{ width: W, height: H }} />}
      </svg>
      <div className="absolute bottom-5 right-5"><ZoomControls view={view} /></div>
    </>
  );
}

type Marker = { x: number; y: number; d: number };


/**
 * The map's scale: the GM clicks the space one token takes up and fits the circle to it (drag inside to move it, its
 * handle to size it; or with the keyboard: arrows move it, + and - size it). Done saves the scale and the map's size
 * in feet, and opens Location. As the level page's scale marker (F4a, M36), on its own, at one token's space.
 */
export function ScaleStep({ scope, level, mapUrl, done, back }: { scope: ScopeRef; level: Level; mapUrl: string; done: string; back: { label: string; href: string } }) {
  const router = useRouter();
  const svg = useRef<SVGSVGElement>(null);
  const [image, setImage] = useState<{ width: number; height: number } | null>(null);
  // V4a: the space one token takes up, in the world's system's unit (Turn of the Century: 5 ft); the scale is pixels per that unit.
  const { space: feet } = useTokenSpace();
  const [marker, setMarker] = useState<Marker | null>(null);
  const drag = useRef<{ kind: "move"; dx: number; dy: number } | { kind: "resize" } | { kind: "pan"; x: number; y: number; at: Point; moved: boolean } | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const W = image?.width ?? 1000, H = image?.height ?? 1000;
  const view = useMapView(svg, W, H);
  // The circle's lines stay the same size on screen at any zoom.
  const stroke = Math.max(W, H) / 500 / view.zoom, dot = stroke * 4;

  // The image's own size, from a copy of it (an SVG image doesn't report it, and a cached one loads before the page
  // can hear it). A scale already set shows as the circle that set it, in the middle.
  useEffect(() => {
    const probe = new Image();
    probe.onload = () => {
      const w = probe.naturalWidth, h = probe.naturalHeight;
      setImage({ width: w, height: h });
      if (level.fields.pixelsPerFoot) setMarker((m) => m ?? { x: w / 2, y: h / 2, d: markerDiameter(level.fields.pixelsPerFoot!, feet) });
    };
    probe.onerror = () => setNote("The map couldn't be loaded. Reload the page to try again.");
    probe.src = mapUrl;
  }, [mapUrl, level.fields.pixelsPerFoot]);
  const at = (e: PointerEvent): Point => {
    const m = svg.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    if (!image) return;
    const p = at(e);
    svg.current?.setPointerCapture(e.pointerId);
    // The old editor: the right button pans (the left is kept for the tool, here the circle).
    if (e.button === 2) { drag.current = { kind: "pan", x: e.clientX, y: e.clientY, at: p, moved: true }; return; }
    if (marker && Math.hypot(p.x - (marker.x + marker.d / 2), p.y - marker.y) <= dot * 2) drag.current = { kind: "resize" };
    else if (marker && Math.hypot(p.x - marker.x, p.y - marker.y) <= marker.d / 2) drag.current = { kind: "move", dx: p.x - marker.x, dy: p.y - marker.y };
    else if (!marker) {
      setMarker({ x: p.x, y: p.y, d: Math.min(W, H) / 20 });
      drag.current = { kind: "move", dx: 0, dy: 0 };
    }
    // Outside the circle: a drag pans the map; a click without moving puts the circle there.
    else drag.current = { kind: "pan", x: e.clientX, y: e.clientY, at: p, moved: false };
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    if (d.kind === "pan") {
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) <= 4) return;
      view.panBy(e.clientX - d.x, e.clientY - d.y);
      drag.current = { ...d, x: e.clientX, y: e.clientY, moved: true };
      return;
    }
    if (!marker) return;
    const p = at(e);
    if (d.kind === "move") setMarker({ ...marker, x: p.x - d.dx, y: p.y - d.dy });
    else setMarker({ ...marker, d: Math.max(2 * Math.abs(p.x - marker.x), stroke * 4) });
  };
  const up = () => {
    const d = drag.current;
    if (d?.kind === "pan" && !d.moved && marker) setMarker({ ...marker, x: d.at.x, y: d.at.y });
    drag.current = null;
  };
  // The keyboard: the circle starts in the middle; arrows move it, + and - size it (Shift for bigger steps).
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    if (!image) return;
    const step = (e.shiftKey ? 0.05 : 0.01) * Math.min(W, H);
    const m = marker ?? { x: W / 2, y: H / 2, d: Math.min(W, H) / 20 };
    const moves: Record<string, Marker> = {
      ArrowLeft: { ...m, x: m.x - step }, ArrowRight: { ...m, x: m.x + step }, ArrowUp: { ...m, y: m.y - step }, ArrowDown: { ...m, y: m.y + step },
      "+": { ...m, d: m.d + step }, "=": { ...m, d: m.d + step }, "-": { ...m, d: Math.max(m.d - step, stroke * 4) },
    };
    const next = moves[e.key] ?? (e.key === "Enter" && !marker ? m : null);
    if (!next) return;
    e.preventDefault();
    setMarker(next);
  };
  const waits = !image ? "The map is loading." : !marker ? "Click the map first." : null;
  const save = () => start(async () => {
    if (!marker || !image) return;
    const perFoot = scaleFromMarker(marker.d, feet);
    if (!perFoot) return setNote("Make the circle bigger than nothing.");
    const pixelsPerFoot = Math.round(perFoot * 1000) / 1000;
    const r = await saveLevel(scope, level, { pixelsPerFoot, mapFeet: mapFeet(image, pixelsPerFoot) });
    if (!r.ok) return setNote(r.message);
    router.push(done);
    router.refresh();
  });

  return (
    <div className="relative min-h-0 flex-1 overflow-hidden" style={{ background: level.fields.background }}>
      <svg ref={svg} viewBox={view.viewBox} preserveAspectRatio="xMidYMid meet" role="application" tabIndex={0} onKeyDown={key}
        aria-label={`${level.fields.name}: the map. Find a space a creature of medium size would fill, click it, or press Enter and use the arrows to move the circle and plus or minus to size it. Scroll to zoom; drag outside the circle to pan.`}
        className="absolute inset-0 h-full w-full touch-none cursor-crosshair focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber" onContextMenu={(e) => e.preventDefault()} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <image href={mapUrl} width={W} height={H} />
        {marker && (
          <g>
            <circle cx={marker.x} cy={marker.y} r={marker.d / 2} fill="rgba(240,160,48,0.18)" stroke="#f0a030" strokeWidth={stroke} />
            <circle cx={marker.x + marker.d / 2} cy={marker.y} r={dot} fill="#f0a030" stroke="#111318" strokeWidth={stroke / 2} />
          </g>
        )}
      </svg>
      <section aria-label="Set the scale" className="absolute left-5 top-5 flex max-w-[420px] flex-col gap-3 rounded-[8px] border border-line bg-surface-1/95 p-4">
        <a href={back.href} className="text-small text-fg-secondary">← {back.label}</a>
        <h1 className="m-0 text-heading text-fg">Set the scale</h1>
        <p className="m-0 text-small text-fg-secondary">Find a space on the map that a creature of medium size would fill, then fit the circle to it: drag inside it to move it, and its handle to size it. Scroll to zoom in; drag outside the circle to pan.</p>
        <div className="flex items-center gap-3">
          <Button kind="primary" onClick={save} disabled={!!waits || busy} aria-describedby={waits ? "scale-waits" : undefined}>Done</Button>
          {waits && <span id="scale-waits" className="text-small text-fg-secondary">{waits}</span>}
        </div>
        {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
      </section>
      <div className="absolute bottom-5 right-5"><ZoomControls view={view} /></div>
    </div>
  );
}
