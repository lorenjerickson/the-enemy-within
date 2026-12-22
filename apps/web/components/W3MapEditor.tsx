"use client";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Level, Light, ScopeRef, Structure } from "@wanderlust/contracts";
import { Button } from "@wanderlust/ui";
import type { Point } from "@wanderlust/engine/mapScale";
import { addPart, removePart, saveLevel, savePart } from "../app/maps-actions";
import { useConfirm } from "./Confirm";
import { SoftLight } from "./MapParts";
import { useMapView, ZoomControls } from "./W2Location";
import { EDITOR_LAYERS, EFFECT_KINDS, LIGHT_KINDS, TEMPERATURES, conePath, effectWords, falloffWords, illuminationWords, lightWords, moved, newEffect, type LightTool } from "../lib/lighting";
import type { LightEffect } from "@wanderlust/contracts";

/**
 * W3, the map editor (Figma page 1, frame 4), opened on the Lighting layer by "Add illumination". As the old app's
 * editor: the map on its background, the layers panel (top first, each with show or hide; docked on the left, as the
 * guide is in the right drawer), and the Lighting layer: global illumination, the tool for new lights ("Click the map to
 * place a light"), and the lights list. Pan and zoom as on Location; the right button pans, the left places and moves.
 */
export function MapEditor({ scope, level, mapUrl, lights: first, walls, back, levelPage, locationName }: {
  scope: ScopeRef; level: Level; mapUrl: string; lights: Light[]; walls: Structure[]; back: string; levelPage: string; locationName: string;
}) {
  const router = useRouter();
  const confirm = useConfirm();
  const svg = useRef<SVGSVGElement>(null);
  const [loaded, setLoaded] = useState(level);
  const [image, setImage] = useState<{ width: number; height: number } | null>(null);
  const [lights, setLights] = useState(first);
  const saved = useRef(new Map(first.map((l) => [l.id, l])));
  const [illumination, setIllumination] = useState(level.fields.illumination);
  const [tool, setTool_] = useState<LightTool>({ kind: "point", radius: 20, angle: 0, spread: 60, falloff: 8, effects: [] });
  const toolRef = useRef(tool);
  const setTool = (t: LightTool) => { toolRef.current = t; setTool_(t); };
  const [chosen, setChosen] = useState<string | null>(null);
  const [layer, setLayer] = useState("Lighting");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [note, setNote] = useState<string | null>(null);
  const drag = useRef<{ kind: "pan"; x: number; y: number } | { kind: "light"; id: string; moved: boolean; x: number; y: number; dx: number; dy: number } | null>(null);
  useEffect(() => {
    const probe = new Image();
    probe.onload = () => setImage({ width: probe.naturalWidth, height: probe.naturalHeight });
    probe.onerror = () => setNote("The map couldn't be loaded. Reload the page to try again.");
    probe.src = mapUrl;
  }, [mapUrl]);
  const W = image?.width ?? 1000, H = image?.height ?? 1000;
  const perFoot = level.fields.pixelsPerFoot ?? 1;
  const view = useMapView(svg, W, H);
  const stroke = Math.max(W, H) / 600 / view.zoom;
  const picked = lights.find((l) => l.id === chosen) ?? null;
  const shown = (name: string) => !hidden.has(name);

  const feetAt = (e: { clientX: number; clientY: number }): Point | null => {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: Math.round((p.x / perFoot) * 10) / 10, y: Math.round((p.y / perFoot) * 10) / 10 };
  };
  const put = (l: Light, stored = true) => {
    if (stored) saved.current.set(l.id, l);
    setLights((all) => (all.some((x) => x.id === l.id) ? all.map((x) => (x.id === l.id ? l : x)) : [...all, l]));
  };
  // Saves one after another per light, each from the server's last answer, so quick edits never conflict.
  const queue = useRef(new Map<string, Promise<void>>());
  const lost = "The connection dropped. Try again.";
  function change(l: Light, changes: Partial<Light["fields"]>) {
    setLights((all) => all.map((x) => (x.id === l.id ? { ...x, fields: { ...x.fields, ...changes } } : x)));
    const run = async () => {
      const was = saved.current.get(l.id);
      if (!was) return;
      try {
        const r = await savePart(scope, "lights", was, changes);
        if (r.ok) { setNote(null); return put(r.value as Light); }
        setNote(r.message);
        put(((r as { saved?: Light }).saved) ?? was);
      } catch { setNote(lost); put(was); }
    };
    const next = (queue.current.get(l.id) ?? Promise.resolve()).then(run);
    queue.current.set(l.id, next);
    return next;
  }
  const canPlace = layer === "Lighting" && shown("Lighting");
  async function place(at: Point) {
    if (!canPlace) return setNote(layer !== "Lighting" ? "Choose the Lighting layer to place lights." : "Show the Lighting layer to place lights.");
    setNote(null);
    const t = toolRef.current;
    try {
      const r = await addPart(scope, "lights", { level: level.id, kind: t.kind, at, radius: t.radius, angle: t.angle, spread: t.spread, falloff: t.falloff, effects: t.effects });
      if (!r.ok) return setNote(r.message);
      put(r.value as Light);
      setChosen(r.value.id);
    } catch { setNote(lost); }
  }
  async function remove(l: Light) {
    if (!(await confirm({ title: `Remove ${l.fields.name || "this light"}?`, message: "It stays in published versions.", confirm: "Remove", danger: true }))) return;
    await queue.current.get(l.id);
    let r: Awaited<ReturnType<typeof removePart>>;
    try { r = await removePart(scope, "lights", saved.current.get(l.id) ?? l); } catch { return setNote(lost); }
    if (!r.ok) return setNote(r.message);
    saved.current.delete(l.id);
    setLights((all) => all.filter((x) => x.id !== l.id));
    if (chosen === l.id) setChosen(null);
  }
  const level_ = useRef(loaded);
  const lightQueue = useRef<Promise<void>>(Promise.resolve());
  function saveIllumination(v: number) {
    lightQueue.current = lightQueue.current.then(async () => {
      const at = level_.current;
      if (v === at.fields.illumination) return;
      try {
        const r = await saveLevel(scope, at, { illumination: v });
        if (r.ok) { level_.current = r.value; setLoaded(r.value); return; }
        setNote(r.message);
        const back = ((r as { saved?: Level }).saved) ?? at;
        level_.current = back; setLoaded(back); setIllumination(back.fields.illumination);
      } catch { setNote(lost); setIllumination(at.fields.illumination); }
    });
  }

  const down = (e: PointerEvent<SVGSVGElement>) => {
    // A number still being typed is saved first, to the light (or the new lights) it was typed for.
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (drag.current) return; // one gesture at a time
    svg.current?.setPointerCapture(e.pointerId);
    // The old editor: the right button pans; the left is the layer's tool.
    if (e.button === 2) { drag.current = { kind: "pan", x: e.clientX, y: e.clientY }; return; }
    if (e.button !== 0) return;
    const on = canPlace ? (e.target as Element).closest?.("[data-light]")?.getAttribute("data-light") : null;
    const at = feetAt(e);
    if (on && at) {
      const l = lights.find((x) => x.id === on)!;
      setChosen(on);
      drag.current = { kind: "light", id: on, moved: false, x: e.clientX, y: e.clientY, dx: l.fields.at.x - at.x, dy: l.fields.at.y - at.y };
      return;
    }
    // With a light chosen, a click on the map lets it go (it doesn't add another).
    if (chosen) return setChosen(null);
    if (at) void place(at);
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    if (d.kind === "pan") { view.panBy(e.clientX - d.x, e.clientY - d.y); drag.current = { ...d, x: e.clientX, y: e.clientY }; return; }
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
    const p = feetAt(e);
    if (!p) return;
    d.moved = true;
    const at = { x: Math.round((p.x + d.dx) * 10) / 10, y: Math.round((p.y + d.dy) * 10) / 10 };
    setLights((all) => all.map((l) => (l.id === d.id ? { ...l, fields: { ...l.fields, at } } : l)));
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    if (d?.kind !== "light" || !d.moved) return;
    const now = lights.find((l) => l.id === d.id);
    if (now) void change(now, { at: now.fields.at });
  };
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 200 : 60;
    // Alt and the arrows move the chosen light (a foot; Shift, 5 ft); Enter places one in the middle; Escape lets go.
    if (picked && e.altKey && e.key.startsWith("Arrow")) {
      e.preventDefault();
      const f = e.shiftKey ? 5 : 1, { x, y } = picked.fields.at;
      const at = { ArrowLeft: { x: x - f, y }, ArrowRight: { x: x + f, y }, ArrowUp: { x, y: y - f }, ArrowDown: { x, y: y + f } }[e.key as "ArrowLeft"]!;
      return void change(picked, { at });
    }
    if (e.key === "Escape" && chosen) { e.preventDefault(); return setChosen(null); }
    if (e.key === "Enter" && !chosen) {
      e.preventDefault();
      const [vx, vy, vw, vh] = view.viewBox.split(" ").map(Number) as [number, number, number, number];
      return void place({ x: Math.round(((vx + vw / 2) / perFoot) * 10) / 10, y: Math.round(((vy + vh / 2) / perFoot) * 10) / 10 });
    }
    const keys: Record<string, () => void> = {
      "+": () => view.zoomBy(1.25), "=": () => view.zoomBy(1.25), "-": () => view.zoomBy(1 / 1.25), "0": view.fit,
      ArrowLeft: () => view.panBy(step, 0), ArrowRight: () => view.panBy(-step, 0), ArrowUp: () => view.panBy(0, step), ArrowDown: () => view.panBy(0, -step),
    };
    const k = keys[e.key];
    if (!k) return;
    e.preventDefault();
    k();
  };

  // A light's settings: the chosen light's, or the tool's for new lights.
  const editing: LightTool = picked ? { kind: picked.fields.kind, radius: picked.fields.radius, angle: picked.fields.angle, spread: picked.fields.spread, falloff: picked.fields.falloff ?? 8, effects: picked.fields.effects ?? [] } : tool;
  const set = (changes: Partial<LightTool>) => (picked ? void change(picked, changes) : setTool({ ...tool, ...changes }));
  // While a slider is dragged the map follows it; it's saved when it's let go.
  const slide = (changes: Partial<LightTool>) => (picked ? setLights((all) => all.map((x) => (x.id === picked.id ? { ...x, fields: { ...x.fields, ...changes } } : x))) : setTool({ ...tool, ...changes }));
  const sliding = (falloff: number) => slide({ falloff });
  const slid = (falloff: number) => { if (picked) void change(picked, { falloff }); };

  return (
    <div className="relative h-full min-h-[480px] w-full overflow-hidden" style={{ background: shown("Background") ? level.fields.background : undefined }}>
      <svg ref={svg} viewBox={view.viewBox} preserveAspectRatio="xMidYMid meet" role="application" tabIndex={0} onKeyDown={key}
        aria-label={`${locationName}: the map, to light it. Click to place a light; drag a light to move it. Scroll or press plus and minus to zoom, right-drag or use the arrows to pan, 0 for the whole map.`}
        className={`absolute inset-y-0 right-0 left-0 h-full touch-none md:left-[380px] md:w-[calc(100%-380px)] ${canPlace ? "cursor-crosshair" : "cursor-default"} focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber`}
        onContextMenu={(e) => e.preventDefault()} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {image && shown("Map") && <image href={mapUrl} width={W} height={H} />}
        {image && <SoftLight lights={lights} walls={walls} perFoot={perFoot} view={{ width: W, height: H }} illumination={illumination} hidden={!shown("Lighting")} />}
        {image && shown("Lighting") && lights.map((l) => {
          const at = { x: l.fields.at.x * perFoot, y: l.fields.at.y * perFoot }, r = l.fields.radius * perFoot, mine = l.id === chosen;
          const outline = { fill: "none", stroke: "rgb(253,224,71)", strokeOpacity: 0.6, strokeWidth: stroke, strokeDasharray: `${stroke * 4} ${stroke * 4}`, pointerEvents: "none" as const };
          return (
            <g key={l.id} data-light={l.id} className="cursor-move">
              {mine && (l.fields.kind === "cone" ? <path d={conePath(at, r, l.fields.angle, l.fields.spread)} {...outline} /> : <circle cx={at.x} cy={at.y} r={r} {...outline} />)}
              <circle cx={at.x} cy={at.y} r={stroke * 6} fill={l.fields.on ? l.fields.colour : "#555"} stroke={mine ? "white" : "black"} strokeWidth={stroke * 1.5} />
              <title>{l.fields.name || "Light"}</title>
            </g>
          );
        })}
      </svg>

      <div className="pointer-events-none absolute inset-y-5 left-5 flex w-[340px] max-w-[calc(100%-40px)] flex-col gap-3">
        <header className="pointer-events-auto flex flex-col gap-2 rounded-[8px] border border-line bg-surface-1/95 px-4 py-3">
          <Link href={back} className="text-small text-fg-secondary no-underline hover:text-fg">← {locationName}</Link>
          <div className="flex items-center justify-between gap-3">
            <h1 className="m-0 text-heading text-fg">{level.fields.name}</h1>
            <Button onClick={() => router.push(back)}>Done</Button>
          </div>
        </header>

        <nav aria-label="Layers" className="pointer-events-auto flex max-h-[40%] min-h-[88px] shrink flex-col overflow-auto rounded-[8px] border border-line bg-surface-1/95 py-2">
          <h2 className="m-0 px-4 pb-1 text-small font-semibold text-fg-secondary">Layers</h2>
          <ul className="m-0 list-none p-0">
            {EDITOR_LAYERS.map(({ name, here }) => (
              <li key={name} className={`flex items-center gap-1 px-2 ${layer === name ? "bg-surface-2" : ""}`}>
                <button type="button" aria-pressed={here ? shown(name) : undefined} disabled={!here}
                  onClick={() => setHidden((h) => { const n = new Set(h); if (n.has(name)) n.delete(name); else n.add(name); return n; })}
                  title={here ? (shown(name) ? `Hide ${name}` : `Show ${name}`) : "Not drawn here yet"} aria-label={here ? `${shown(name) ? "Hide" : "Show"} ${name}` : `${name}: not drawn here yet`}
                  className="w-7 rounded-[4px] border-0 bg-transparent py-0.5 text-fg-secondary disabled:opacity-40">{here && !shown(name) ? "○" : "◉"}</button>
                <button type="button" onClick={() => setLayer(name)} aria-current={layer === name ? "true" : undefined}
                  className={`flex-1 border-0 bg-transparent py-0.5 text-left text-small ${layer === name ? "font-semibold text-fg" : "text-fg-secondary"}`}>{name}</button>
              </li>
            ))}
          </ul>
        </nav>

        <section aria-label={`${layer} layer`} className="pointer-events-auto flex min-h-0 flex-col gap-3 overflow-auto rounded-[8px] border border-line bg-surface-1/95 px-4 py-3">
          <h2 className="m-0 text-small font-semibold text-fg">{layer} layer</h2>
          {layer !== "Lighting" ? (
            <p className="m-0 text-small text-fg-secondary">
              {layer === "Map" || layer === "Background" ? "Shown here; changed on the level page for now." : "Edited on the level page for now."}{" "}
              <Link href={levelPage}>Open the level page</Link>
            </p>
          ) : (
            <>
              <label className="flex flex-col gap-1 text-small text-fg">
                <span className="flex justify-between"><span>Global illumination</span><span className="text-fg-secondary">{illuminationWords(illumination)}</span></span>
                <input type="range" min={0} max={100} value={Math.round(illumination * 100)} aria-label="Global illumination"
                  onChange={(e) => setIllumination(Number(e.target.value) / 100)}
                  onPointerUp={(e) => void saveIllumination(Number(e.currentTarget.value) / 100)} onKeyUp={(e) => void saveIllumination(Number(e.currentTarget.value) / 100)} />
                <span className="flex justify-between text-fg-secondary"><span>dark</span><span>bright</span></span>
              </label>

              <div className="flex flex-col gap-2 border-t border-line pt-3">
                <div className="flex items-center justify-between">
                  <h3 className="m-0 text-small font-semibold text-fg">{picked ? (picked.fields.name || "This light") : "New lights"}</h3>
                  {picked && <button type="button" onClick={() => setChosen(null)} className="border-0 bg-transparent text-small text-fg-secondary">Done with it</button>}
                </div>
                <div className="flex flex-col items-start gap-2 text-small text-fg">
                  <select aria-label="Light kind" value={editing.kind} onChange={(e) => set({ kind: e.target.value as LightTool["kind"] })} className="rounded-[4px] border border-line bg-surface-2 px-1 py-0.5 text-fg">
                    {LIGHT_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                  </select>
                  <Num key={`r-${chosen}`} label="Light range" shown="Range" unit="ft" value={editing.radius} min={1} max={1000} step={5} onCommit={(n) => set({ radius: n })} onProblem={setNote} />
                  {editing.kind === "cone" && <>
                    <Num key={`a-${chosen}`} label="Light direction" shown="Direction (0° is east, clockwise)" unit="°" value={editing.angle} min={-360} max={360} step={15} onCommit={(n) => set({ angle: n })} onProblem={setNote} />
                    <Num key={`s-${chosen}`} label="Light spread" shown="Spread (how wide the beam is)" unit="°" value={editing.spread} min={5} max={360} step={5} onCommit={(n) => set({ spread: n })} onProblem={setNote} />
                  </>}
                  <label className="flex w-full flex-col gap-1">
                    <span className="flex justify-between"><span>Falloff</span><span className="text-fg-secondary">{falloffWords(editing.falloff)}</span></span>
                    <input key={`f-${chosen}`} type="range" min={0} max={24} step={1} value={editing.falloff} aria-label="Light falloff" aria-valuetext={falloffWords(editing.falloff)}
                      onChange={(e) => sliding(Number(e.target.value))}
                      onPointerUp={(e) => slid(Number(e.currentTarget.value))} onKeyUp={(e) => slid(Number(e.currentTarget.value))} />
                    <span className="flex justify-between text-fg-secondary"><span>soft</span><span>sharp</span></span>
                  </label>
                  <Flicker key={`fx-${chosen}`} effects={editing.effects} slide={(effects) => slide({ effects })} save={(effects) => set({ effects })} />
                </div>
                {!picked && <p className="m-0 text-small text-fg-secondary">{canPlace ? "Click the map to place a light (or press Enter on the map)." : "Show the Lighting layer to place lights."}</p>}
                {picked && <p className="m-0 text-small text-fg-secondary">Drag it to move it (or Alt and the arrows). Click the map or press Escape to let it go.</p>}
              </div>

              <div className="flex flex-col gap-1 border-t border-line pt-3">
                <h3 className="m-0 text-small font-semibold text-fg">{lights.length ? `Lights (${lights.length})` : "No lights yet"}</h3>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {lights.map((l) => (
                    <li key={l.id} className={`grid grid-cols-[auto_1fr_auto] items-center gap-x-2 rounded-[4px] px-1 py-0.5 ${l.id === chosen ? "bg-surface-2" : ""}`}>
                      <input type="checkbox" aria-label={`${l.fields.name || "Light"} on`} title="On / off" checked={l.fields.on} onChange={(e) => void change(l, { on: e.target.checked })} />
                      <NameField value={l.fields.name} onRename={(name) => void change(l, { name })} />
                      <button type="button" onClick={() => void remove(l)} aria-label={`Remove ${l.fields.name || "light"}`} className="border-0 bg-transparent text-small text-danger">Remove</button>
                      <button type="button" onClick={() => setChosen(l.id)} className="col-start-2 border-0 bg-transparent p-0 text-left text-small text-fg-secondary" title="Select it">{lightWords(l.fields)}{l.fields.on ? "" : " (off)"}</button>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </section>
        {note && <p role="alert" className="pointer-events-auto m-0 shrink-0 rounded-[8px] border border-line bg-surface-1/95 px-4 py-2 text-small text-danger">{note}</p>}
      </div>
      <div className="absolute bottom-5 right-5"><ZoomControls view={view} /></div>
    </div>
  );
}

/** A number saved when it's left or Enter is pressed; out of range, it goes back. */
function Num({ label, shown, unit, value, onCommit, onProblem, min, max, step }: { label: string; shown: string; unit: string; value: number; onCommit: (n: number) => void; onProblem: (m: string | null) => void; min?: number; max?: number; step?: number }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const n = Number(text);
    if (text.trim() === "" || !Number.isFinite(n) || (min !== undefined && n < min) || (max !== undefined && n > max)) {
      setText(String(value));
      return onProblem(`${shown.replace(/ \(.*\)$/, "")} is from ${min} to ${max} ${unit}; it's still ${value} ${unit}.`);
    }
    onProblem(null);
    if (n !== value) onCommit(n);
  };
  return (
    <label className="flex flex-col gap-0.5">
      <span className="text-fg-secondary">{shown}</span>
      <span className="flex items-center gap-1">
      <input type="number" aria-label={label} title={label} value={text} min={min} max={max} step={step} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()}
        className="w-16 rounded-[4px] border border-line bg-surface-2 px-1 py-0.5 text-fg" />
      <span className="text-fg-secondary">{unit}</span>
      </span>
    </label>
  );
}

/** A light's name, saved when it's left or Enter is pressed. */
function NameField({ value, onRename }: { value: string; onRename: (name: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => { if (text.trim() !== value) onRename(text.trim()); };
  return <input aria-label="Light name" placeholder="Light" value={text} maxLength={120} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()}
    className="min-w-0 flex-1 rounded-[4px] border border-line bg-surface-2 px-1 py-0.5 text-small text-fg" />;
}

/**
 * W3b: a light's flicker (Loren, 2026-12-22: "flickering refers generally to any effect that causes a light source to
 * be anything other than a steady glow"): its effects, stacked in order (the last temperature wins), each opening to its
 * settings. Sliders move the map as they're dragged (`slide`) and are saved when let go (`save`); buttons save at once.
 */
function Flicker({ effects, slide, save }: { effects: LightEffect[]; slide: (e: LightEffect[]) => void; save: (e: LightEffect[]) => void }) {
  const [adding, setAdding] = useState<LightEffect["kind"]>("brightness");
  const put = (i: number, e: LightEffect) => effects.map((x, j) => (j === i ? e : x));
  // Each effect keeps its own key, so an open one stays open with it when it's moved or another is removed.
  const keys = useRef<number[]>([]), next = useRef(0);
  while (keys.current.length < effects.length) keys.current.push(next.current++);
  keys.current.length = effects.length;
  const move = (i: number, by: 1 | -1) => { keys.current = moved(keys.current, i, by); save(moved(effects, i, by)); };
  const drop = (i: number) => { keys.current = keys.current.filter((_, j) => j !== i); save(effects.filter((_, j) => j !== i)); };
  return (
    <div className="flex w-full flex-col gap-1 border-t border-line pt-2" role="group" aria-label="Flicker">
      <span className="font-semibold">Flicker</span>
      {!effects.length && <span className="text-fg-secondary">A steady glow. Add an effect to make it flicker.</span>}
      <ol className="m-0 flex list-none flex-col gap-1 p-0">
        {effects.map((e, i) => (
          <li key={keys.current[i]} className="rounded-[4px] border border-line px-2 py-1">
            <details>
              <summary className="cursor-pointer">{effectWords(e)}</summary>
              <div className="mt-1 flex flex-col gap-1">
                <EffectControls effect={e} slide={(x) => slide(put(i, x))} save={(x) => save(put(i, x))} />
                <span className="flex gap-2">
                  <button type="button" className="border-0 bg-transparent p-0 text-small text-fg-secondary" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${effectWords(e)} up`}>Up</button>
                  <button type="button" className="border-0 bg-transparent p-0 text-small text-fg-secondary" disabled={i === effects.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${effectWords(e)} down`}>Down</button>
                  <button type="button" className="ml-auto border-0 bg-transparent p-0 text-small text-danger" onClick={() => drop(i)} aria-label={`Remove ${effectWords(e)}`}>Remove</button>
                </span>
              </div>
            </details>
          </li>
        ))}
      </ol>
      {effects.length < 8 && (
        <span className="flex items-center gap-2">
          <select aria-label="Kind of effect to add" value={adding} onChange={(e) => setAdding(e.target.value as LightEffect["kind"])} className="rounded-[4px] border border-line bg-surface-2 px-1 py-0.5 text-fg">
            {EFFECT_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </select>
          <button type="button" className="rounded-[4px] border border-line bg-surface-2 px-2 py-0.5 text-small text-fg" onClick={() => save([...effects, newEffect(adding)])}>Add effect</button>
        </span>
      )}
      {effects.length >= 8 && <span className="text-fg-secondary">A light has at most 8 effects.</span>}
      {effects.filter((e) => e.kind === "temperature").length > 1 && <span className="text-fg-secondary">When temperatures overlap, the last one wins.</span>}
    </div>
  );
}

/** One effect's settings, each a labelled slider with its value in words. */
function EffectControls({ effect: e, slide, save }: { effect: LightEffect; slide: (e: LightEffect) => void; save: (e: LightEffect) => void }) {
  const range = (label: string, words: string, value: number, min: number, max: number, step: number, at: (v: number) => LightEffect, ends?: [string, string]) => (
    <label className="flex flex-col gap-0.5">
      <span className="flex justify-between"><span>{label}</span><span className="text-fg-secondary">{words}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={words}
        onChange={(x) => slide(at(Number(x.target.value)))} onPointerUp={(x) => save(at(Number(x.currentTarget.value)))} onKeyUp={(x) => save(at(Number(x.currentTarget.value)))} />
      {ends && <span className="flex justify-between text-fg-secondary"><span>{ends[0]}</span><span>{ends[1]}</span></span>}
    </label>
  );
  const often = (f: number) => (f >= 1 ? `${Math.round(f * 10) / 10} a second` : `every ${Math.round(10 / f) / 10} s`);
  const changes = (f: number, at: (f: number) => LightEffect, label = "How often it may change") => range(label, often(f), f, 0.1, 20, 0.1, at);
  // A change can't take longer than the time until the next one (flicker.ts), so the slider stops there.
  const takes = (d: number, f: number, at: (d: number) => LightEffect) => { const most = Math.min(3, Math.round(100 / f) / 100); return range("How long each change takes", `${Math.round(Math.min(d, most) * 100) / 100} s${most < 3 ? ` (at most ${most} s at this rate)` : ""}`, Math.min(d, most), 0, most, 0.01, at); };
  if (e.kind === "onoff") return <>
    {range("Favours", e.bias >= 1 ? "always on" : e.bias <= 0 ? "always off" : `on ${Math.round(e.bias * 100)}% of the time`, e.bias, 0, 1, 0.05, (bias) => ({ ...e, bias }), ["off", "on"])}
    {changes(e.rate, (rate) => ({ ...e, rate }), "How often it may toggle")}
  </>;
  if (e.kind === "brightness") return <>
    {range("How much it dims", `up to ${Math.round(e.amount * 100)}%`, e.amount, 0, 1, 0.05, (amount) => ({ ...e, amount }))}
    {changes(e.frequency, (frequency) => ({ ...e, frequency }))}
    {takes(e.duration, e.frequency, (duration) => ({ ...e, duration }))}
  </>;
  return <>
    <span>Colours it moves to (and back to its own)</span>
    <span className="flex flex-wrap items-center gap-1">
      {e.colours.map((c, i) => (
        <span key={i} className="flex items-center gap-0.5">
          <input type="color" value={c} aria-label={`Colour ${i + 1}: ${TEMPERATURES.find((t) => t.colour === c)?.label ?? c}`} title={TEMPERATURES.find((t) => t.colour === c)?.label ?? c}
            onInput={(x) => slide({ ...e, colours: e.colours.map((y, j) => (j === i ? x.currentTarget.value : y)) })}
            onChange={(x) => save({ ...e, colours: e.colours.map((y, j) => (j === i ? x.target.value : y)) })} />
          {e.colours.length > 1 && <button type="button" className="border-0 bg-transparent p-0 text-small text-danger" aria-label={`Remove colour ${i + 1}`} onClick={() => save({ ...e, colours: e.colours.filter((_, j) => j !== i) })}>×</button>}
        </span>
      ))}
    </span>
    {e.colours.length < 8 && (
      <span className="flex flex-wrap gap-1">
        {TEMPERATURES.filter((t) => !e.colours.includes(t.colour)).map((t) => (
          <button key={t.k} type="button" className="flex items-center gap-1 rounded-[4px] border border-line bg-surface-2 px-1 py-0.5 text-small text-fg" onClick={() => save({ ...e, colours: [...e.colours, t.colour] })} title={`${t.k} K`}>
            <span aria-hidden className="inline-block h-3 w-3 rounded-full" style={{ background: t.colour }} />Add {t.label.toLowerCase()}
          </button>
        ))}
      </span>
    )}
    {changes(e.frequency, (frequency) => ({ ...e, frequency }))}
    {takes(e.duration, e.frequency, (duration) => ({ ...e, duration }))}
  </>;
}
