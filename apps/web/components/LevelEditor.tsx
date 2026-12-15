"use client";
import { useRef, useState, useTransition, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import type { Level, LevelFields, Perspective, ScopeRef, Structure } from "@wanderlust/contracts";
import { feetBetween, feetLabel, mapFeet, markerDiameter, scaleFromMarker, type Point } from "@wanderlust/engine/mapScale";
import { endAt, pieceAt, snapEnd, straighten, toFeet, type Piece } from "@wanderlust/engine/structureLines";
import {
  addStructure, breakStructure, getLevel, listStructures, removeAllStructures, removeLevel, removeStructure, revertLevel, revertStructure, saveLevel, saveStructure,
} from "../app/maps-actions";
import { StructureShapes, StructuresPanel, WHAT, type Tool } from "./Structures";
import { useConfirm } from "./Confirm";
import { useLive } from "./useLive";

/**
 * A level's page (F4a): its look, and its map as the uploaded image it is, with what the app draws over it in SVG.
 * The GM sets the map's scale by eye, fitting a circle so many feet across (a token's size, 5 ft unless changed) over
 * something on the image, and measures in feet by dragging across the map. No grid (M36). Saved with the revision it
 * was loaded at; a save someone made meanwhile asks which to keep. F4b: its walls, doors, windows and level links are
 * drawn on the map in feet once it can be measured, and saved as they're drawn (the level's Save is for its look).
 */

type Editable = Omit<LevelFields, "location" | "position">;
const KEYS: (keyof Editable)[] = ["name", "description", "perspective", "figureHeight", "map", "pixelsPerFoot", "background", "illumination"];
const LABELS: Record<keyof Editable, string> = {
  name: "Name", description: "Description", perspective: "Seen", figureHeight: "Figure height", map: "Map image",
  pixelsPerFoot: "Scale", background: "Background", illumination: "Light",
};
const PERSPECTIVES: [Perspective, string][] = [["overhead", "From above"], ["portrait", "Side-on"], ["scenic", "Scenic (a picture, nothing to measure)"]];
const editable = (f: LevelFields): Editable => Object.fromEntries(KEYS.map((k) => [k, f[k]])) as Editable;

type Marker = { x: number; y: number; d: number };
type Drag = { kind: "measure" } | { kind: "move"; dx: number; dy: number } | { kind: "resize" }
  | { kind: "draw"; start: Point; to: Point } | { kind: "end"; id: string; end: "a" | "b"; to: Point };

export function LevelEditor({ scope, base, url, initial, images, structures, levels }: {
  scope: ScopeRef; base: string; url: string; initial: Level;
  /** The world's images to choose the map from, with addresses to show them. */
  images: { id: string; name: string; url: string }[];
  /** F4b: its structures, and its location's other levels for where a link leads. */
  structures: Structure[]; levels: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Level>(initial);
  const [form, setForm] = useState<Editable>(editable(initial.fields));
  const [conflict, setConflict] = useState<{ saved: Level; mine: Partial<Editable> } | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, startTransition] = useTransition();
  const confirm = useConfirm();
  const saving = useRef(false);
  const start = (work: () => Promise<void>) =>
    startTransition(async () => {
      saving.current = true;
      try { await work(); } finally { saving.current = false; }
    });
  const changes = (): Partial<Editable> => Object.fromEntries(KEYS.filter((k) => form[k] !== loaded.fields[k]).map((k) => [k, form[k]]));
  const dirty = Object.keys(changes()).length > 0;

  // The map: the image as uploaded (its own pixels), or the background over 100 ft square.
  const src = form.map ? images.find((i) => i.id === form.map)?.url ?? (form.map === loaded.fields.map ? loaded.mapUrl : null) : null;
  const [image, setImage] = useState<{ width: number; height: number } | null>(null);
  const view = src ? image : { width: 100, height: 100 };
  const perFoot = src ? form.pixelsPerFoot : 1; // with no image the drawing is in feet
  const size = src ? (image ? mapFeet(image, form.pixelsPerFoot) : null) : mapFeet(null, null);
  const svg = useRef<SVGSVGElement>(null);
  const [mode, setMode] = useState<"measure" | "scale">("measure");
  const [markerFeet, setMarkerFeet] = useState(5);
  const [marker, setMarker] = useState<Marker | null>(null);
  const [line, setLine] = useState<{ a: Point; b: Point } | null>(null);
  const drag = useRef<Drag | null>(null);
  const [pieces, setPieces] = useState<Structure[]>(structures);
  const [tool, setTool] = useState<Tool | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [drawing, setDrawing] = useState<{ kind: Tool["kind"]; a: Point; b: Point } | null>(null);

  useLive(url, scope, (c) => {
    if (c.ref.kind === "structure") {
      if (!saving.current) void listStructures(scope, loaded.id).then((r) => r.ok && setPieces(r.value));
      return;
    }
    if (saving.current || c.ref.id !== loaded.id || c.ref.revision <= loaded.revision) return;
    if (c.removed) return setNote({ text: "This level was removed.", error: true });
    if (dirty) return setNote({ text: "Someone saved a newer version. Your changes are kept; saving will ask which to keep." });
    void getLevel(scope, loaded.id).then((r) => {
      if (!r.ok) return;
      setLoaded(r.value);
      setForm(editable(r.value.fields));
      setNote({ text: "Updated just now." });
    });
  });

  const save = (over: Level = loaded, mine?: Partial<Editable>) =>
    start(async () => {
      setNote(null);
      const wanted = mine ?? changes();
      const r = await saveLevel(scope, over, wanted);
      if (r.ok) {
        setLoaded(r.value);
        setForm(editable(r.value.fields));
        setConflict(null);
        router.refresh();
        return setNote({ text: "Saved." });
      }
      if (r.saved) {
        setLoaded(r.saved);
        setForm({ ...editable(r.saved.fields), ...wanted });
        return setConflict({ saved: r.saved, mine: wanted });
      }
      setNote({ text: r.message, error: true });
    });
  const remove = async () => {
    if (!(await confirm({ title: `Remove ${loaded.fields.name}?`, message: "It stays in published versions.", confirm: "Remove", danger: true }))) return;
    start(async () => {
      const r = await removeLevel(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(`${base}/maps/${loaded.fields.location}`);
    });
  };
  const revert = () =>
    start(async () => {
      const r = await revertLevel(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setLoaded(r.value);
      setForm(editable(r.value.fields));
      router.refresh();
      setNote({ text: "Back to the world's." });
    });

  /** The image's own size, once it has loaded (it may have before the page was ready to hear it). */
  const measure = (el: HTMLImageElement) => {
    if (el.naturalWidth && (image?.width !== el.naturalWidth || image?.height !== el.naturalHeight)) setImage({ width: el.naturalWidth, height: el.naturalHeight });
  };
  // Pointer positions in the drawing's own units (image pixels, or feet with no image).
  const at = (e: PointerEvent): Point => {
    const m = svg.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  const startScale = () => {
    if (!view) return;
    const d = form.pixelsPerFoot && src ? markerDiameter(form.pixelsPerFoot, markerFeet) : Math.min(view.width, view.height) / 10;
    setMarker({ x: view.width / 2, y: view.height / 2, d });
    setLine(null);
    setMode("scale");
    setNote(null);
  };
  const applyScale = () => {
    if (!marker) return;
    const s = scaleFromMarker(marker.d, markerFeet);
    if (!s) return setNote({ text: "Make the circle bigger than nothing, and say how many feet across it is.", error: true });
    setForm({ ...form, pixelsPerFoot: Math.round(s * 1000) / 1000 });
    setMode("measure");
    setNote({ text: "Scale set. Save to keep it." });
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    const p = at(e);
    (e.target as Element).setPointerCapture?.(e.pointerId);
    if (mode === "scale" && marker) {
      const handle = Math.hypot(p.x - (marker.x + marker.d / 2), p.y - marker.y) <= dot * 1.6;
      if (handle) drag.current = { kind: "resize" };
      else if (Math.hypot(p.x - marker.x, p.y - marker.y) <= marker.d / 2) drag.current = { kind: "move", dx: p.x - marker.x, dy: p.y - marker.y };
      return;
    }
    if (form.perspective === "scenic" || !perFoot) return;
    if (tool && !cannot) return drawDown(e, feet(p));
    drag.current = { kind: "measure" };
    setLine({ a: p, b: p });
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = at(e);
    if (d.kind === "draw") {
      const b = feet(p);
      d.to = e.shiftKey && tool?.kind !== "link" ? straighten(d.start, b) : b;
      return setDrawing((x) => (x ? { ...x, b: d.to } : x));
    }
    if (d.kind === "end") {
      d.to = feet(p);
      return setPieces((all) => all.map((x) => (x.id === d.id ? { ...x, fields: { ...x.fields, [d.end]: d.to } } : x)));
    }
    if (d.kind === "measure") setLine((l) => (l ? { a: l.a, b: p } : l));
    else if (d.kind === "move") setMarker((m) => (m ? { ...m, x: p.x - d.dx, y: p.y - d.dy } : m));
    else setMarker((m) => (m ? { ...m, d: Math.max(2, 2 * Math.hypot(p.x - m.x, p.y - m.y)) } : m));
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    if (d?.kind === "draw") drawUp(e, d.start, d.to);
    else if (d?.kind === "end") endUp(d.id, d.end, d.to);
  };

  // F4b: drawing structures, in feet. A grab or a join reaches 10 screen pixels.
  const feet = (p: Point): Point => ({ x: p.x / (perFoot || 1), y: p.y / (perFoot || 1) });
  const reach = () => {
    const w = svg.current?.getBoundingClientRect().width;
    return view && w ? (10 * view.width) / w / (perFoot || 1) : 1;
  };
  const asPieces = (except?: string): Piece[] => pieces.filter((x) => x.id !== except).map((x) => ({ id: x.id, kind: x.fields.kind, a: x.fields.a, b: x.fields.b }));
  const lines = (except?: string) => asPieces(except).filter((x) => x.kind !== "link");
  const rounded = (p: Point) => ({ x: toFeet(p.x), y: toFeet(p.y) });
  const cannot = !view ? "Loading the map image…"
    : form.perspective === "scenic" ? "A scenic map has no walls or doors."
    : src && !form.pixelsPerFoot ? "Set this map's scale first: walls and doors are placed in feet."
    : null;
  const put = (s: Structure) => setPieces((all) => (all.some((x) => x.id === s.id) ? all.map((x) => (x.id === s.id ? s : x)) : [...all, s]));
  const reload = () => void listStructures(scope, loaded.id).then((r) => r.ok && setPieces(r.value));
  const drawDown = (e: PointerEvent<SVGSVGElement>, p: Point) => {
    const tol = reach();
    // The chosen piece's ends move; a drag from any other end draws a new piece joined there.
    const end = !e.shiftKey && selected ? endAt(asPieces().filter((x) => x.id === selected), p, tol) : null;
    if (end) {
      drag.current = { kind: "end", ...end, to: pieces.find((x) => x.id === end.id)!.fields[end.end] };
      return setSelected(end.id);
    }
    const hit = e.shiftKey ? pieceAt(asPieces(), p, tol) : null;
    if (hit && hit.kind !== "link") {
      const s = pieces.find((x) => x.id === hit.id)!;
      setSelected(s.id);
      return start(async () => {
        const r = await breakStructure(scope, s, rounded(p));
        if (!r.ok) return setNote({ text: r.message, error: true });
        put(r.value.kept);
        put(r.value.made);
        setNote({ text: `${WHAT[s.fields.kind]} broken in two.` });
      });
    }
    const a = tool!.kind === "link" ? rounded(p) : snapEnd(p, lines(), tol);
    drag.current = { kind: "draw", start: a, to: a };
    setDrawing({ kind: tool!.kind, a, b: a });
  };
  const drawUp = (e: PointerEvent<SVGSVGElement>, a: Point, to: Point) => {
    setDrawing(null);
    if (!tool) return;
    const tol = reach();
    if (Math.hypot(to.x - a.x, to.y - a.y) < tol / 2) return setSelected(pieceAt(asPieces(), a, tol)?.id ?? null);
    let b = tool.kind === "link" ? rounded(to) : snapEnd(to, lines(), tol, [a]);
    if (e.shiftKey && tool.kind !== "link") b = rounded(straighten(a, b));
    if (b.x === a.x && b.y === a.y) return;
    start(async () => {
      const r = await addStructure(scope, { kind: tool.kind, level: loaded.id, a, b, ...(tool.kind === "link" ? { leadsTo: tool.leadsTo } : {}) });
      if (!r.ok) return setNote({ text: r.message, error: true });
      put(r.value);
      setSelected(null); // so the next drag from its end draws on from there
      setNote(null);
    });
  };
  const endUp = (id: string, end: "a" | "b", dropped: Point) => {
    const s = pieces.find((x) => x.id === id);
    if (!s) return;
    const to = s.fields.kind === "link" ? rounded(dropped) : snapEnd(dropped, lines(id), reach());
    start(async () => {
      const r = await saveStructure(scope, s, { [end]: to });
      if (r.ok) return put(r.value);
      setNote({ text: r.message, error: true });
      reload();
    });
  };
  const changePiece = (s: Structure, changes: Partial<Structure["fields"]>) =>
    start(async () => {
      const r = await saveStructure(scope, s, changes);
      if (r.ok) return put(r.value);
      if (r.saved) put(r.saved);
      setNote({ text: r.saved ? "Someone changed it meanwhile: this is theirs. Make your change again." : r.message, error: true });
    });
  const removePiece = (s: Structure) =>
    start(async () => {
      const r = await removeStructure(scope, s);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setPieces((all) => all.filter((x) => x.id !== s.id));
      setSelected(null);
    });
  const revertPiece = (s: Structure) =>
    start(async () => {
      const r = await revertStructure(scope, s);
      if (!r.ok) return setNote({ text: r.message, error: true });
      put(r.value);
    });
  const removeAll = async () => {
    if (!(await confirm({ title: `Remove everything drawn on ${loaded.fields.name}?`, message: `${pieces.length === 1 ? "1 wall, door, window or level link" : `${pieces.length} walls, doors, windows and level links`}. They stay in published versions.`, confirm: "Remove all", danger: true }))) return;
    start(async () => {
      const r = await removeAllStructures(scope, loaded.id);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setPieces([]);
      setSelected(null);
    });
  };

  const stroke = view ? Math.max(view.width, view.height) / 400 : 1;
  /** The marker's dot, big enough to grab whatever the circle's size. */
  const dot = Math.max((marker?.d ?? 0) * 0.12, view ? Math.max(view.width, view.height) / 90 : 1);
  const font = view ? Math.max(view.width, view.height) / 45 : 3;
  const measured = line && perFoot ? feetBetween(line.a, line.b, perFoot) : null;
  const differs = conflict ? KEYS.filter((k) => k in conflict.mine && conflict.mine[k] !== conflict.saved.fields[k]) : [];
  const shown = (k: keyof Editable, v: unknown) =>
    k === "map" ? images.find((i) => i.id === v)?.name ?? (v ? "An image" : "(none)")
      : k === "illumination" ? `${Math.round(Number(v) * 100)}%` : v === null || v === "" ? "(none)" : String(v);

  return (
    <div className="level-editor" aria-busy={busy}>
      <div className="map-pane">
        {src && <img key={src} src={src} alt="" className="map-probe" onLoad={(e) => measure(e.currentTarget)}
          ref={(el) => { if (el?.complete) measure(el); }} />}
        {view ? (
          <div className="map-frame" style={{ background: form.background }}>
            {src && <img src={src} alt={`Map of ${form.name}`} className="map-image" draggable={false} />}
            <svg ref={svg} viewBox={`0 0 ${view.width} ${view.height}`} className={`map-overlay ${mode}${tool && !cannot ? " draw" : ""}`} preserveAspectRatio="none"
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
              {!src && <rect width={view.width} height={view.height} fill={form.background} />}
              {form.illumination < 1 && <rect width={view.width} height={view.height} fill="black" opacity={(1 - form.illumination) * 0.7} pointerEvents="none" />}
              {perFoot ? <StructureShapes pieces={pieces} perFoot={perFoot} stroke={stroke} font={font} selected={selected} drawing={drawing} ends={!!tool && mode !== "scale"} /> : null}
              {mode === "scale" && marker && (
                <g>
                  <circle cx={marker.x} cy={marker.y} r={marker.d / 2} className="scale-marker" strokeWidth={stroke} />
                  <circle cx={marker.x + marker.d / 2} cy={marker.y} r={dot} className="scale-handle" strokeWidth={stroke} />
                  <text x={marker.x} y={marker.y - marker.d / 2 - font / 2} fontSize={font} textAnchor="middle" className="map-label">{markerFeet} ft</text>
                </g>
              )}
              {mode === "measure" && line && measured !== null && (
                <g pointerEvents="none">
                  <line x1={line.a.x} y1={line.a.y} x2={line.b.x} y2={line.b.y} className="measure-line" strokeWidth={stroke * 1.5} />
                  <text x={(line.a.x + line.b.x) / 2} y={(line.a.y + line.b.y) / 2 - font / 2} fontSize={font} textAnchor="middle" className="map-label">{feetLabel(measured)}</text>
                </g>
              )}
            </svg>
          </div>
        ) : <p className="muted">Loading the map image…</p>}
        <div className="map-tools">
          {mode === "scale" ? (
            <p className="actions">
              <span>Fit the circle over something on the map you know the size of, like a door or a drawn token. Drag it to move it; drag its dot to size it.</span>
              <label className="inline">The circle is <input type="number" className="number" min={0.5} step={0.5} value={markerFeet}
                onChange={(e) => setMarkerFeet(Number(e.target.value))} /> ft across</label>
              <button type="button" onClick={applyScale}>Use this scale</button>
              <button type="button" className="secondary" onClick={() => setMode("measure")}>Cancel</button>
            </p>
          ) : (
            <p className="actions">
              {!src ? <span className="muted">No map image: this level is its background, 100 ft by 100 ft. Drag across it to measure.</span>
                : form.perspective === "scenic" ? <span className="muted">A scenic map has nothing to measure.</span>
                : !form.pixelsPerFoot ? <span className="error">Set this map&apos;s scale first.</span>
                : tool ? <span className="muted">Drawing: {WHAT[tool.kind].toLowerCase()}.{size && ` The map is ${feetLabel(size.width)} by ${feetLabel(size.height)}.`}</span>
                : <span className="muted">Drag across the map to measure.{size && ` The map is ${feetLabel(size.width)} by ${feetLabel(size.height)}.`}</span>}
              {src && form.perspective !== "scenic" && <button type="button" className="secondary" onClick={startScale} disabled={!image}>{form.pixelsPerFoot ? "Change scale" : "Set scale"}</button>}
            </p>
          )}
        </div>
        <StructuresPanel can={cannot} tool={tool} onTool={(t) => { setTool(t); setLine(null); if (t) setMode("measure"); }} levels={levels}
          pieces={pieces} selected={selected} onSelect={setSelected} onChange={changePiece} onRemove={removePiece} onRevert={revertPiece} onRemoveAll={removeAll} busy={busy} />
      </div>

      <form className="item-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {conflict && (
          <section className="note" role="alert">
            <p><strong>{conflict.saved.fields.name} was changed while you were editing.</strong></p>
            <div className="both">
              <span />
              <span className="head">Yours</span>
              <span className="head">Saved</span>
              {differs.map((k) => (
                <div key={k} className="both-row">
                  <span className="field">{LABELS[k]}</span>
                  <span>{shown(k, conflict.mine[k])}</span>
                  <span>{shown(k, conflict.saved.fields[k])}</span>
                </div>
              ))}
              <span />
              <span><button type="button" onClick={() => save(conflict.saved, conflict.mine)} disabled={busy}>Keep mine</button></span>
              <span><button type="button" className="secondary" disabled={busy}
                onClick={() => { setForm(editable(conflict.saved.fields)); setConflict(null); setNote(null); }}>Take theirs</button></span>
            </div>
          </section>
        )}
        <fieldset disabled={busy}>
          <label>Name <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Description <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <label>Map image
            <select value={form.map ?? ""} onChange={(e) => {
              const map = e.target.value || null;
              setImage(null);
              setMode("measure");
              setLine(null);
              setForm({ ...form, map, pixelsPerFoot: map === loaded.fields.map ? loaded.fields.pixelsPerFoot : null });
            }}>
              <option value="">(None: the background colour)</option>
              {images.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </label>
          <p className="muted">{images.length ? "Images uploaded as maps or backgrounds in the world's Media tab." : "Upload images as maps or backgrounds in the world's Media tab to choose one here."}</p>
          <p className="muted">{src ? (form.pixelsPerFoot ? `Scale: ${form.pixelsPerFoot} pixels of the image per foot.` : "Scale not set.") : ""}</p>
          <label>Seen
            <select value={form.perspective} onChange={(e) => setForm({ ...form, perspective: e.target.value as Perspective })}>
              {PERSPECTIVES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          {form.perspective === "portrait" && (
            <label>Figure height (ft) <input type="number" className="number" min={0.5} max={100} step={0.5} value={form.figureHeight}
              onChange={(e) => setForm({ ...form, figureHeight: Number(e.target.value) })} /></label>
          )}
          <label>Background <input type="color" value={form.background} onChange={(e) => setForm({ ...form, background: e.target.value })} /></label>
          <label>Light: {Math.round(form.illumination * 100)}%
            <input type="range" min={0} max={100} value={Math.round(form.illumination * 100)} onChange={(e) => setForm({ ...form, illumination: Number(e.target.value) / 100 })} />
          </label>
          {loaded.origin === "changed-here" && <p className="mark">Changed in this campaign</p>}
          {scope.campaignId && loaded.origin === "campaign" && <p className="mark">This campaign&apos;s</p>}
          <p className="actions">
            <button type="submit" disabled={!dirty}>Save</button>
            {loaded.origin === "changed-here" && <button type="button" className="secondary" onClick={revert}>Revert to the world&apos;s</button>}
            <button type="button" className="danger" onClick={remove}>Remove</button>
          </p>
        </fieldset>
        {note && <p className={note.error ? "error" : "done"} role="status">{note.text}</p>}
      </form>
    </div>
  );
}
