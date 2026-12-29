"use client";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { alphabetical, byName, CLIP_MODE_LABELS, type Ambient, type ClipMode, type ControlEdge, type EffectLook, type Light, type LightKind, type MapControl, type MapEffect, type MapNote, type AreaShape, type Hazard, type MapTrigger, type Terrain, type TerrainTrait, type Moment, type StepDo, TRAIT_LABELS, MOMENT_LABELS, WHOM_LABELS, STEP_LABELS, STEP_TARGET, type DiscoverySpot, type PartyStart, type Placement, type Sound, type Structure, type Tile } from "@wanderlust/contracts";
import { blockers, brightnessOf, lightBase, lightNowAt, litArea } from "@wanderlust/engine/structureLines";
import { flickers, lightNow, type LightEffect } from "@wanderlust/engine/flicker";
import type { Point } from "@wanderlust/engine/mapScale";
import { StructureShapes } from "./Structures";

/**
 * A level's tiles, lights and map effects (F4c) on its page: drawn over the map in the drawing's units (feet × pixels
 * per foot), and a panel to place them, choose one, and change or remove it. The darkness is the level's light; each
 * light that's on lights its circle or cone, stopped by walls and closed doors (the engine's rule).
 */

export type PartKind = "tile" | "light" | "effect" | "ambient" | "sound" | "note" | "control" | "placement" | "party" | "terrain" | "hazard" | "trigger" | "spot";
export type PartTool = { kind: "tile"; image: string } | { kind: "light"; light: LightKind } | { kind: "effect"; look: EffectLook }
  | { kind: "sound"; audio: string } | { kind: "note" }
  | { kind: "placement"; of: { kind: CastMember["kind"]; id: string } } | { kind: "party" }
  | { kind: "spot"; discovery: string }
  | { kind: "area"; what: "terrain" | "hazard" | "trigger"; shape: AreaShape["kind"] };
export type Chosen = { kind: PartKind; id: string } | null;
export type Parts = { tiles: Tile[]; lights: Light[]; effects: MapEffect[]; ambient: Ambient[]; sounds: Sound[]; notes: MapNote[]; controls: MapControl[]; placements: Placement[]; partyStart: PartyStart[]; terrain: Terrain[]; hazards: Hazard[]; triggers: MapTrigger[]; spots: DiscoverySpot[] };
export type PartImage = { id: string; name: string; url: string; use: string };

export const LOOKS: [EffectLook, string, string][] = [
  ["rain", "Rain", "#5b8def"], ["snow", "Snow", "#ffffff"], ["wind", "Wind", "#c9d6df"], ["fog", "Fog", "#b0b8c0"],
  ["clouds", "Clouds", "#8a94a0"], ["fire", "Fire", "#ff7a1a"], ["lightning", "Lightning", "#fff35c"], ["poison", "Poison", "#6ccf3a"],
  ["acid", "Acid", "#a6e22e"], ["necrotic", "Necrotic", "#4b2a5e"], ["radiant", "Radiant", "#ffe9a8"], ["psychic", "Psychic", "#d46bff"],
  ["force", "Force", "#6bc5ff"], ["oil", "Oil", "#2b2b2b"],
];
const lookOf = (l: EffectLook) => LOOKS.find((x) => x[0] === l)!;
const PATTERN: Partial<Record<EffectLook, "lines" | "dots">> = { rain: "lines", wind: "lines", snow: "dots", lightning: "lines" };
const ft = (n: number) => `${Math.round(n * 10) / 10} ft`;
export const box = (a: Point, b: Point) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) });

function PlacingBox({ placing, perFoot, stroke }: { placing: { a: Point; b: Point }; perFoot: number; stroke: number }) {
  const r = box(placing.a, placing.b);
  return <rect x={r.x * perFoot} y={r.y * perFoot} width={r.w * perFoot} height={r.h * perFoot} className="part-outline placing" strokeWidth={stroke} pointerEvents="none" />;
}

/** Tiles, under the walls. */
export function TileShapes({ tiles, images, perFoot, stroke, chosen, placing }: {
  tiles: Tile[]; images: PartImage[]; perFoot: number; stroke: number; chosen: Chosen; placing: { a: Point; b: Point } | null;
}) {
  return (
    <g className="tiles" pointerEvents="none">
      {tiles.map((t) => {
        const { x, y, width, height, rotation } = t.fields;
        const url = t.imageUrl ?? images.find((i) => i.id === t.fields.image)?.url;
        const c = { x: (x + width / 2) * perFoot, y: (y + height / 2) * perFoot };
        const picked = chosen?.kind === "tile" && chosen.id === t.id;
        return (
          <g key={t.id} transform={`rotate(${rotation} ${c.x} ${c.y})`} className={picked ? "tile picked" : "tile"}>
            {url && <image href={url} x={x * perFoot} y={y * perFoot} width={width * perFoot} height={height * perFoot} preserveAspectRatio="none" />}
            {picked && <>
              <rect x={x * perFoot} y={y * perFoot} width={width * perFoot} height={height * perFoot} className="part-outline" strokeWidth={stroke} />
              <circle cx={(x + width) * perFoot} cy={(y + height) * perFoot} r={stroke * 4} className="structure-end grab" strokeWidth={stroke} />
            </>}
          </g>
        );
      })}
      {placing && <PlacingBox placing={placing} perFoot={perFoot} stroke={stroke} />}
    </g>
  );
}

/** W3b: a light to draw: its fields, and the area it lights past walls (feet). */
export type Lamp = { id: string; kind: "point" | "cone"; at: Point; radius: number; angle: number; spread: number; falloff?: number; colour: string; on: boolean; effects?: LightEffect[]; area: Point[] };

/** The lamps of a level's lights against its walls (the editor and Location; the play map gets them with their areas). */
export function lampsOf(lights: Light[], walls: Structure[]): Lamp[] {
  const stops = blockers(walls.map((w) => ({ ...w.fields, a: w.fields.a, b: w.fields.b })), "light");
  return lights.map((l) => ({ id: l.id, ...l.fields, area: litArea(l.fields, stops) }));
}

/**
 * W3: the darkness and the lights' glow, drawn from the engine's brightness so nothing has a hard edge (Loren,
 * 2026-12-22: "no hard edges, even for directional lights"): sampled over the map, smoothed as it's scaled up, and
 * blurred a little so walls cast soft shadows. What's drawn is what the platform computes. W3b: while a light flickers
 * it's drawn again about 30 times a second from `clock` (the shared clock in play), each light as it is at that moment.
 */
export function SoftLight({ lights, walls, perFoot, view, illumination, hidden, clock }: {
  lights: Light[]; walls: Structure[]; perFoot: number; view: { width: number; height: number }; illumination: number; hidden?: boolean; clock?: () => number;
}) {
  const lamps = useMemo(() => lampsOf(lights, walls), [lights, walls]);
  return <SoftLamps lamps={lamps} perFoot={perFoot} view={view} illumination={illumination} hidden={hidden} clock={clock} />;
}

/** Frames a second while anything flickers (W3b). */
const FLICKER_FPS = 30;

export function SoftLamps({ lamps, perFoot, view, illumination, hidden, clock = Date.now }: {
  lamps: Lamp[]; perFoot: number; view: { width: number; height: number }; illumination: number; hidden?: boolean; clock?: () => number;
}) {
  const [url, setUrl] = useState<{ dark: string; glow: string | null } | null>(null);
  const lit = useMemo(() => lamps.filter((l) => l.on), [lamps]);
  const moving = lit.some(flickers);
  const [tick, setTick] = useState(0);
  const clockRef = useRef(clock);
  clockRef.current = clock;
  useEffect(() => {
    if (!moving || hidden) return;
    let frame = 0, last = 0;
    const go = (t: number) => { if (t - last >= 1000 / FLICKER_FPS) { last = t; setTick((n) => n + 1); } frame = requestAnimationFrame(go); };
    frame = requestAnimationFrame(go);
    return () => cancelAnimationFrame(frame);
  }, [moving, hidden]);
  const feet = { w: view.width / perFoot, h: view.height / perFoot };
  const cols = Math.max(1, Math.round(feet.w >= feet.h ? 192 : (192 * feet.w) / feet.h)), rows = Math.max(1, Math.round(feet.h >= feet.w ? 192 : (192 * feet.h) / feet.w));
  // W3b: what doesn't change as lights flicker, worked out once per spot: each light's distance and beam there, and
  // which lights reach it at all, so a frame is only arithmetic.
  const bases = useMemo(() => {
    const cells = cols * rows, t = lit.map(() => new Float32Array(cells)), across = lit.map(() => new Float32Array(cells)), reached: number[][] = Array.from({ length: cells }, () => []);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const p = { x: ((x + 0.5) * feet.w) / cols, y: ((y + 0.5) * feet.h) / rows }, c = y * cols + x;
      lit.forEach((l, i) => { const b = lightBase(l, p, l.area); t[i]![c] = b.t; across[i]![c] = b.across; if (b.across > 0) reached[c]!.push(i); });
    }
    return { t, across, reached };
  }, [lit, cols, rows, feet.w, feet.h]);
  useEffect(() => {
    if (hidden) return;
    if (illumination >= 1 && !lit.length) return setUrl(null);
    const ms = clockRef.current();
    // Each light as it is now: dimmer, nearer, another colour, or out.
    const now = lit.map((l) => { const n = lightNow(l, ms); return { falloff: l.falloff, strength: n.strength, reach: n.reach, colour: n.colour }; });
    // Two layers, so no colour is ever stored dimmed: the darkness is black with its strength in the alpha, the glow
    // is each light's own colour at full strength with how much it shows in the alpha. A dim glow kept as a dark
    // colour rounded to a few levels and drew a coloured ring where a light fades out (Loren, 2026-12-22).
    const make = () => { const c = document.createElement("canvas"); c.width = cols; c.height = rows; const g = c.getContext("2d"); return g ? { c, g, img: g.createImageData(cols, rows) } : null; };
    const anyOn = now.some((n) => n.strength > 0);
    const d = make(), w = anyOn ? make() : null;
    if (!d) return;
    const tint = now.map(({ colour }) => [parseInt(colour.slice(1, 3), 16), parseInt(colour.slice(3, 5), 16), parseInt(colour.slice(5, 7), 16)] as const);
    const near = tint.find((_, i) => now[i]!.strength > 0) ?? [255, 255, 255];
    for (let c = 0; c < cols * rows; c++) {
      const k = c * 4, values: number[] = [];
      let gr = 0, gg = 0, gb = 0, glow = 0;
      for (const i of bases.reached[c]!) {
        const v = lightNowAt(now[i]!, { t: bases.t[i]![c]!, across: bases.across[i]![c]! });
        if (v <= 0) continue;
        values.push(v);
        // The lights' warm glow, with the same fade as their light, so both end together.
        const tc = tint[i]!; gr += tc[0] * v; gg += tc[1] * v; gb += tc[2] * v; glow += v;
      }
      d.img.data[k + 3] = Math.round(0.7 * (1 - brightnessOf(illumination, values)) * 255);
      if (!w) continue;
      const n = glow > 0 ? glow : 1;
      w.img.data[k] = glow > 0 ? gr / n : near[0]; w.img.data[k + 1] = glow > 0 ? gg / n : near[1]; w.img.data[k + 2] = glow > 0 ? gb / n : near[2];
      w.img.data[k + 3] = Math.round(Math.min(1, glow) * 0.18 * 255);
    }
    d.g.putImageData(d.img, 0, 0);
    if (w) w.g.putImageData(w.img, 0, 0);
    setUrl({ dark: d.c.toDataURL(), glow: w ? w.c.toDataURL() : null });
  }, [bases, lit, illumination, cols, rows, tick, hidden]);
  if (!url || hidden) return null;
  const blur = view.width / cols;
  return (
    <g pointerEvents="none">
      <defs><filter id="soft-light" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={blur * 0.8} /></filter></defs>
      <image href={url.dark} width={view.width} height={view.height} preserveAspectRatio="none" filter="url(#soft-light)" className="soft-light" />
      {url.glow && <image href={url.glow} width={view.width} height={view.height} preserveAspectRatio="none" filter="url(#soft-light)" className="soft-glow" />}
    </g>
  );
}

/** Map effects, the darkness with what the lights light, and the lights' markers: over the walls. */
export function LightAndEffects({ parts, walls, perFoot, view, illumination, stroke, font, chosen, placing, markers }: {
  parts: Parts; walls: Structure[]; perFoot: number; view: { width: number; height: number }; illumination: number;
  stroke: number; font: number; chosen: Chosen; placing: { a: Point; b: Point } | null; markers: boolean;
}) {
  const gap = font * 1.2;
  return (
    <g className="light-and-effects" pointerEvents="none">
      <defs>
        <pattern id="fx-lines" width={gap} height={gap} patternUnits="userSpaceOnUse" patternTransform="rotate(20)">
          <line x1={0} y1={0} x2={0} y2={gap} stroke="white" strokeWidth={stroke} opacity={0.6} />
        </pattern>
        <pattern id="fx-dots" width={gap} height={gap} patternUnits="userSpaceOnUse">
          <circle cx={gap / 2} cy={gap / 2} r={stroke * 1.2} fill="white" opacity={0.8} />
        </pattern>
      </defs>
      {parts.effects.map((e) => {
        const r = e.fields.area ? box(e.fields.area.a, e.fields.area.b) : null;
        const at = r ? { x: r.x * perFoot, y: r.y * perFoot, width: r.w * perFoot, height: r.h * perFoot } : { x: 0, y: 0, width: view.width, height: view.height };
        const [, name, colour] = lookOf(e.fields.look);
        const picked = chosen?.kind === "effect" && chosen.id === e.id;
        const pattern = PATTERN[e.fields.look];
        return (
          <g key={e.id} className={`map-effect${e.fields.on ? "" : " off"}${picked ? " picked" : ""}`}>
            <rect {...at} fill={colour} opacity={0.15 + 0.45 * e.fields.intensity} />
            {pattern && <rect {...at} fill={`url(#fx-${pattern})`} opacity={0.3 + 0.7 * e.fields.intensity} />}
            {(picked || markers) && <rect {...at} className="part-outline" strokeWidth={stroke} fill="none" />}
            {markers && <text x={at.x + font / 2} y={at.y + font * 1.2} fontSize={font} className="map-label">{e.fields.name || name}{e.fields.on ? "" : " (off)"}</text>}
            {picked && r && <circle cx={at.x + at.width} cy={at.y + at.height} r={stroke * 4} className="structure-end grab" strokeWidth={stroke} />}
          </g>
        );
      })}
      <SoftLight lights={parts.lights} walls={walls} perFoot={perFoot} view={view} illumination={illumination} />
      {markers && parts.lights.map((l) => {
        const picked = chosen?.kind === "light" && chosen.id === l.id;
        return (
          <g key={l.id} className={`light-marker${l.fields.on ? "" : " off"}${picked ? " picked" : ""}`}>
            <circle cx={l.fields.at.x * perFoot} cy={l.fields.at.y * perFoot} r={stroke * 5} fill={l.fields.colour} strokeWidth={stroke} />
            {(picked || l.fields.name) && <text x={l.fields.at.x * perFoot} y={l.fields.at.y * perFoot - stroke * 7} fontSize={font} textAnchor="middle" className="map-label">{l.fields.name || "Light"}</text>}
          </g>
        );
      })}
      {placing && <PlacingBox placing={placing} perFoot={perFoot} stroke={stroke} />}
    </g>
  );
}

/** A number kept as typed and saved when the field is left or Enter is pressed. */
function NumberField({ label, value, onCommit, min, max, step = 1 }: { label: string; value: number; onCommit: (n: number) => void; min?: number; max?: number; step?: number }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const n = Number(text);
    if (text.trim() === "" || !Number.isFinite(n) || n === value) return setText(String(value));
    onCommit(n);
  };
  return (
    <label className="inline">{label} <input type="number" className="number" min={min} max={max} step={step} value={text}
      onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } }} /></label>
  );
}
function TextField({ label, value, placeholder, onCommit }: { label: string; value: string; placeholder?: string; onCommit: (s: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => { if (text.trim() !== value) onCommit(text.trim()); };
  return (
    <label className="inline">{label} <input value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)}
      onBlur={commit} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } }} /></label>
  );
}

type Change = (kind: PartKind, id: string, changes: Record<string, unknown>) => void;
const origin = (o: string) => (o === "changed-here" ? "Changed in this campaign" : o === "campaign" ? "This campaign's" : null);

export function PartsPanel({ can, tool, onTool, images, parts, chosen, onChoose, onChange, onRemove, onRevert, onWholeMap, busy }: {
  can: string | null; tool: PartTool | null; onTool: (t: PartTool | null) => void; images: PartImage[]; parts: Parts;
  chosen: Chosen; onChoose: (c: Chosen) => void; onChange: Change; onRemove: (kind: PartKind, id: string) => void;
  onRevert: (kind: PartKind, id: string) => void; onWholeMap: (look: EffectLook) => void; busy: boolean;
}) {
  const ordered = [...images].sort((a, b) => Number(b.use === "tile") - Number(a.use === "tile") || a.name.localeCompare(b.name));
  const imageName = (id: string) => images.find((i) => i.id === id)?.name ?? "An image";
  const is = (kind: PartKind, id: string) => chosen?.kind === kind && chosen.id === id;
  const item = (kind: PartKind, id: string, o: string, head: ReactNode, body: ReactNode) => (
    <li key={id} className={is(kind, id) ? "picked" : undefined} onClick={() => { if (!is(kind, id)) onChoose({ kind, id }); }}>
      <span>{head}</span>
      {origin(o) && <span className="mark"> {origin(o)}</span>}
      {is(kind, id) && (
        <fieldset disabled={busy} className="part-fields" onClick={(e) => e.stopPropagation()}>
          {body}
          <p className="actions">
            {o === "changed-here" && <button type="button" className="secondary" onClick={() => onRevert(kind, id)}>Revert to the world&apos;s</button>}
            <button type="button" className="danger" onClick={() => onRemove(kind, id)}>Remove</button>
          </p>
        </fieldset>
      )}
    </li>
  );
  const firstImage = ordered[0]?.id;
  return (
    <section className="structures parts" aria-label="Tiles, lights and map effects">
      <h3>Tiles, lights and map effects</h3>
      {can ? <p className="muted">{can}</p> : (
        <>
          <p className="actions">
            <button type="button" className={tool?.kind === "tile" ? "" : "secondary"} disabled={!firstImage} onClick={() => onTool({ kind: "tile", image: tool?.kind === "tile" ? tool.image : firstImage! })}>Tile</button>
            <button type="button" className={tool?.kind === "light" ? "" : "secondary"} onClick={() => onTool({ kind: "light", light: "point" })}>Light</button>
            <button type="button" className={tool?.kind === "effect" ? "" : "secondary"} onClick={() => onTool({ kind: "effect", look: "fog" })}>Map effect</button>
            {tool && <button type="button" className="secondary" onClick={() => onTool(null)}>Stop placing</button>}
          </p>
          {!firstImage && <p className="muted">Upload images in the world&apos;s Media tab to place them as tiles.</p>}
          {tool?.kind === "tile" && (
            <p className="actions">
              <label className="inline">Picture <select value={tool.image} onChange={(e) => onTool({ kind: "tile", image: e.target.value })}>
                {ordered.map((i) => <option key={i.id} value={i.id}>{i.name}{i.use === "tile" ? "" : ` (${i.use})`}</option>)}
              </select></label>
              <span className="muted">Drag out where it goes. Choose a tile to drag it somewhere else, or size it from its corner dot.</span>
            </p>
          )}
          {tool?.kind === "light" && (
            <p className="actions">
              <label className="inline">Shines <select value={tool.light} onChange={(e) => onTool({ kind: "light", light: e.target.value as LightKind })}>
                <option value="point">All round</option><option value="cone">In a cone</option>
              </select></label>
              <span className="muted">Click where the light goes. Choose a light to drag it somewhere else.</span>
            </p>
          )}
          {tool?.kind === "effect" && (
            <p className="actions">
              <label className="inline">Look <select value={tool.look} onChange={(e) => onTool({ kind: "effect", look: e.target.value as EffectLook })}>
                {alphabetical(LOOKS, ([, l]) => l).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select></label>
              <button type="button" className="secondary" onClick={() => onWholeMap(tool.look)}>Over the whole map</button>
              <span className="muted">Or drag out the area it covers. Choose one to drag it somewhere else, or size it from its corner dot.</span>
            </p>
          )}
          {!tool && <p className="muted">Choose what to place. Choose one in the list to change it. Fire burning, fog hiding and lights switched on and off come in play.</p>}
        </>
      )}

      <h4>Tiles</h4>
      {parts.tiles.length === 0 ? <p className="muted">None yet.</p> : (
        <ul className="structure-list">
          {[...parts.tiles].reverse().map((t) => item("tile", t.id, t.origin,
            <><strong>{imageName(t.fields.image)}</strong> <span className="muted">{ft(t.fields.width)} by {ft(t.fields.height)}</span></>,
            <>
              <p className="actions">
                <NumberField label="Left (ft)" value={t.fields.x} step={0.5} onCommit={(n) => onChange("tile", t.id, { x: n })} />
                <NumberField label="Top (ft)" value={t.fields.y} step={0.5} onCommit={(n) => onChange("tile", t.id, { y: n })} />
              </p>
              <p className="actions">
                <NumberField label="Width (ft)" value={t.fields.width} min={0.5} step={0.5} onCommit={(n) => onChange("tile", t.id, { width: n })} />
                <NumberField label="Height (ft)" value={t.fields.height} min={0.5} step={0.5} onCommit={(n) => onChange("tile", t.id, { height: n })} />
                <NumberField label="Turned (°)" value={t.fields.rotation} min={-360} max={360} step={15} onCommit={(n) => onChange("tile", t.id, { rotation: n })} />
              </p>
              <p className="actions">
                <button type="button" className="secondary" onClick={() => onChange("tile", t.id, { order: Math.max(...parts.tiles.map((x) => x.fields.order)) + 1 })}>To the front</button>
                <button type="button" className="secondary" onClick={() => onChange("tile", t.id, { order: Math.min(...parts.tiles.map((x) => x.fields.order)) - 1 })}>To the back</button>
              </p>
            </>,
          ))}
        </ul>
      )}

      <h4>Lights</h4>
      {parts.lights.length === 0 ? <p className="muted">None yet.</p> : (
        <ul className="structure-list">
          {parts.lights.map((l) => item("light", l.id, l.origin,
            <><strong>{l.fields.name || (l.fields.kind === "cone" ? "A cone of light" : "A light")}</strong> <span className="muted">{ft(l.fields.radius)}{l.fields.on ? "" : ", off at the start"}</span></>,
            <>
              <TextField label="Name" value={l.fields.name} placeholder="for scripts, like Hearth" onCommit={(s) => onChange("light", l.id, { name: s })} />
              <p className="actions">
                <label className="inline">Shines <select value={l.fields.kind} onChange={(e) => onChange("light", l.id, { kind: e.target.value })}>
                  <option value="point">All round</option><option value="cone">In a cone</option>
                </select></label>
                <NumberField label="Reach (ft)" value={l.fields.radius} min={1} step={5} onCommit={(n) => onChange("light", l.id, { radius: n })} />
              </p>
              {l.fields.kind === "cone" && (
                <p className="actions">
                  <NumberField label="Facing (° clockwise from east)" value={l.fields.angle} min={-360} max={360} step={15} onCommit={(n) => onChange("light", l.id, { angle: n })} />
                  <NumberField label="Width (°)" value={l.fields.spread} min={1} max={360} step={5} onCommit={(n) => onChange("light", l.id, { spread: n })} />
                </p>
              )}
              <p className="actions">
                <label className="inline">Colour <input type="color" value={l.fields.colour} onChange={(e) => onChange("light", l.id, { colour: e.target.value })} /></label>
                <span className="muted">{l.fields.effects.length ? `Flickers (${l.fields.effects.length} effect${l.fields.effects.length === 1 ? "" : "s"}; change it in the map editor)` : "Steady (add flicker in the map editor)"}</span>
                <label className="inline"><input type="checkbox" checked={l.fields.on} onChange={(e) => onChange("light", l.id, { on: e.target.checked })} /> On at the start</label>
              </p>
            </>,
          ))}
        </ul>
      )}

      <h4>Map effects</h4>
      {parts.effects.length === 0 ? <p className="muted">None yet.</p> : (
        <ul className="structure-list">
          {parts.effects.map((e) => item("effect", e.id, e.origin,
            <><strong>{e.fields.name || lookOf(e.fields.look)[1]}</strong> <span className="muted">{e.fields.area ? `${ft(Math.abs(e.fields.area.b.x - e.fields.area.a.x))} by ${ft(Math.abs(e.fields.area.b.y - e.fields.area.a.y))}` : "the whole map"}{e.fields.on ? "" : ", off at the start"}</span></>,
            <>
              <TextField label="Name" value={e.fields.name} placeholder="for scripts, like Cellar fog" onCommit={(s) => onChange("effect", e.id, { name: s })} />
              <p className="actions">
                <label className="inline">Look <select value={e.fields.look} onChange={(x) => onChange("effect", e.id, { look: x.target.value })}>
                  {alphabetical(LOOKS, ([, l]) => l).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select></label>
                <label className="inline">Intensity: {Math.round(e.fields.intensity * 100)}%
                  <input type="range" min={0} max={100} defaultValue={Math.round(e.fields.intensity * 100)} key={e.revision}
                    onPointerUp={(x) => onChange("effect", e.id, { intensity: Number((x.target as HTMLInputElement).value) / 100 })}
                    onKeyUp={(x) => onChange("effect", e.id, { intensity: Number((x.target as HTMLInputElement).value) / 100 })} /></label>
              </p>
              <p className="actions">
                <label className="inline"><input type="checkbox" checked={e.fields.on} onChange={(x) => onChange("effect", e.id, { on: x.target.checked })} /> On at the start</label>
                {e.fields.area ? <button type="button" className="secondary" onClick={() => onChange("effect", e.id, { area: null })}>Make it the whole map</button>
                  : <span className="muted">To cover only part of the map, remove it and drag out an area.</span>}
              </p>
            </>,
          ))}
        </ul>
      )}
    </section>
  );
}

// F4d: sounds, notes and controls.

const EDGES: [ControlEdge, string][] = [["top", "Top"], ["right", "Right"], ["bottom", "Bottom"], ["left", "Left"]];

/** Positional sounds (their reach), the GM's notes and the controls along the map's edges. */
export function SoundsAndNotes({ parts, perFoot, view, stroke, font, chosen, placing, markers }: {
  parts: Parts; perFoot: number; view: { width: number; height: number }; stroke: number; font: number; chosen: Chosen;
  placing: { a: Point; b: Point } | null; markers: boolean;
}) {
  const is = (kind: PartKind, id: string) => chosen?.kind === kind && chosen.id === id;
  const pad = font / 2, tall = font * 1.8;
  return (
    <g className="sounds-and-notes" pointerEvents="none">
      {parts.notes.map((n) => {
        const r = box(n.fields.a, n.fields.b);
        const at = { x: r.x * perFoot, y: r.y * perFoot, width: r.w * perFoot, height: r.h * perFoot };
        return (
          <g key={n.id} className={is("note", n.id) ? "map-note picked" : "map-note"}>
            <rect {...at} strokeWidth={stroke} />
            <foreignObject {...at}><div className="map-note-text" style={{ fontSize: font, padding: pad }}>{n.fields.text || "(an empty note)"}</div></foreignObject>
            {is("note", n.id) && <circle cx={at.x + at.width} cy={at.y + at.height} r={stroke * 4} className="structure-end grab" strokeWidth={stroke} />}
          </g>
        );
      })}
      {parts.sounds.map((x) => (
        <g key={x.id} className={is("sound", x.id) ? "map-sound picked" : "map-sound"}>
          {(markers || is("sound", x.id)) && <circle cx={x.fields.at.x * perFoot} cy={x.fields.at.y * perFoot} r={x.fields.reach * perFoot} className="sound-reach" strokeWidth={stroke} />}
          <circle cx={x.fields.at.x * perFoot} cy={x.fields.at.y * perFoot} r={stroke * 5} className="sound-marker" strokeWidth={stroke} />
          <text x={x.fields.at.x * perFoot} y={x.fields.at.y * perFoot + font * 0.35} fontSize={font} textAnchor="middle">♪</text>
          {(markers || is("sound", x.id)) && x.fields.name && <text x={x.fields.at.x * perFoot} y={x.fields.at.y * perFoot - stroke * 7} fontSize={font} textAnchor="middle" className="map-label">{x.fields.name}</text>}
        </g>
      ))}
      {EDGES.map(([edge]) => parts.controls.filter((c) => c.fields.edge === edge).map((c, i, all) => {
        const w = font * (2 + c.fields.label.length * 0.6 + (c.fields.icon ? 1.4 : 0));
        const step = (edge === "top" || edge === "bottom" ? view.width : view.height) / (all.length + 1);
        const along = step * (i + 1);
        const x = edge === "left" ? pad : edge === "right" ? view.width - w - pad : along - w / 2;
        const y = edge === "top" ? pad : edge === "bottom" ? view.height - tall - pad : along - tall / 2;
        return (
          <g key={c.id} className={is("control", c.id) ? "map-control picked" : "map-control"}>
            <rect x={x} y={y} width={w} height={tall} rx={tall / 3} strokeWidth={stroke} />
            <text x={x + w / 2} y={y + tall * 0.68} fontSize={font} textAnchor="middle">{c.fields.icon ? `${c.fields.icon} ` : ""}{c.fields.label}</text>
          </g>
        );
      }))}
      {placing && <PlacingBox placing={placing} perFoot={perFoot} stroke={stroke} />}
    </g>
  );
}

export type Choice = { id: string; name: string };

export function SoundsPanel({ can, tool, onTool, audio, scripts, parts, chosen, onChoose, onChange, onRemove, onRevert, onAddAmbient, onAddControl, busy }: {
  can: string | null; tool: PartTool | null; onTool: (t: PartTool | null) => void; audio: PartImage[]; scripts: Choice[]; parts: Parts;
  chosen: Chosen; onChoose: (c: Chosen) => void; onChange: Change; onRemove: (kind: PartKind, id: string) => void;
  onRevert: (kind: PartKind, id: string) => void; onAddAmbient: () => void; onAddControl: () => void; busy: boolean;
}) {
  const clips = [...audio].sort((a, b) => Number(b.use === "ambient") - Number(a.use === "ambient") || a.name.localeCompare(b.name));
  const clipName = (id: string) => audio.find((a) => a.id === id)?.name ?? "A clip";
  const clipUrl = (id: string) => audio.find((a) => a.id === id)?.url;
  const is = (kind: PartKind, id: string) => chosen?.kind === kind && chosen.id === id;
  const item = (kind: PartKind, id: string, o: string, head: ReactNode, body: ReactNode) => (
    <li key={id} className={is(kind, id) ? "picked" : undefined} onClick={() => { if (!is(kind, id)) onChoose({ kind, id }); }}>
      <span>{head}</span>
      {origin(o) && <span className="mark"> {origin(o)}</span>}
      {is(kind, id) && (
        <fieldset disabled={busy} className="part-fields" onClick={(e) => e.stopPropagation()}>
          {body}
          <p className="actions">
            {o === "changed-here" && <button type="button" className="secondary" onClick={() => onRevert(kind, id)}>Revert to the world&apos;s</button>}
            <button type="button" className="danger" onClick={() => onRemove(kind, id)}>Remove</button>
          </p>
        </fieldset>
      )}
    </li>
  );
  const clipSelect = (value: string, onPick: (id: string) => void, label = "Clip") => (
    <label className="inline">{label} <select value={value} onChange={(e) => onPick(e.target.value)}>
      {!value && <option value="">(Choose a clip)</option>}
      {clips.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
    </select></label>
  );
  const volume = (kind: PartKind, id: string, v: number, rev: number) => (
    <label className="inline">Volume: {Math.round(v * 100)}%
      <input type="range" min={0} max={100} defaultValue={Math.round(v * 100)} key={rev}
        onPointerUp={(x) => onChange(kind, id, { volume: Number((x.target as HTMLInputElement).value) / 100 })}
        onKeyUp={(x) => onChange(kind, id, { volume: Number((x.target as HTMLInputElement).value) / 100 })} /></label>
  );
  return (
    <section className="structures parts" aria-label="Sounds, notes and controls">
      <h3>Sounds, notes and controls</h3>
      {can ? <p className="muted">{can}</p> : (
        <>
          <p className="actions">
            <button type="button" className={tool?.kind === "sound" ? "" : "secondary"} disabled={!clips.length} onClick={() => onTool({ kind: "sound", audio: tool?.kind === "sound" ? tool.audio : clips[0]!.id })}>Sound</button>
            <button type="button" className={tool?.kind === "note" ? "" : "secondary"} onClick={() => onTool({ kind: "note" })}>Note</button>
            <button type="button" className="secondary" disabled={!clips.length || busy} onClick={onAddAmbient}>Add an ambient sound</button>
            <button type="button" className="secondary" disabled={!scripts.length || busy} onClick={onAddControl}>Add a control</button>
            {(tool?.kind === "sound" || tool?.kind === "note") && <button type="button" className="secondary" onClick={() => onTool(null)}>Stop placing</button>}
          </p>
          {!clips.length && <p className="muted">Upload audio in the world&apos;s Media tab to add sounds.</p>}
          {!scripts.length && <p className="muted">Write a script in the world&apos;s Scripts tab for a control to run.</p>}
          {tool?.kind === "sound" && (
            <p className="actions">{clipSelect(tool.audio, (id) => onTool({ kind: "sound", audio: id }))}<span className="muted">Click where the sound comes from. Choose one to drag it somewhere else.</span></p>
          )}
          {tool?.kind === "note" && <p className="muted">Drag out where the note goes, then write it in the list. Only you see notes.</p>}
          {tool?.kind !== "sound" && tool?.kind !== "note" && <p className="muted">An ambient sound plays for everyone on the level; a sound is heard near where it is. They play in a run.</p>}
        </>
      )}

      <h4>Ambient sounds</h4>
      {parts.ambient.length === 0 ? <p className="muted">None yet.</p> : (
        <ul className="structure-list">
          {parts.ambient.map((a) => item("ambient", a.id, a.origin,
            <><strong>{a.fields.name || "An ambient sound"}</strong> <span className="muted">{a.fields.clips.length === 1 ? "1 clip" : `${a.fields.clips.length} clips`}</span></>,
            <>
              <TextField label="Name" value={a.fields.name} placeholder="like Storm outside" onCommit={(x) => onChange("ambient", a.id, { name: x })} />
              {volume("ambient", a.id, a.fields.volume, a.revision)}
              <ol className="clips">
                {a.fields.clips.map((c, i) => (
                  <li key={c.audio}>
                    <span>{clipName(c.audio)}</span>
                    <select value={c.mode} aria-label={`How ${clipName(c.audio)} plays`} onChange={(e) => onChange("ambient", a.id, { clips: a.fields.clips.map((x, j) => (j === i ? { ...x, mode: e.target.value as ClipMode } : x)) })}>
                      {Object.entries(CLIP_MODE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    {(a.clipUrls[i] ?? clipUrl(c.audio)) && <audio controls preload="none" src={a.clipUrls[i] ?? clipUrl(c.audio)} />}
                    <button type="button" className="secondary" onClick={() => onChange("ambient", a.id, { clips: a.fields.clips.filter((_, j) => j !== i) })}>Take it out</button>
                  </li>
                ))}
              </ol>
              {clips.some((x) => !a.fields.clips.some((c) => c.audio === x.id)) && (
                <p className="actions">
                  <label className="inline">Add a clip <select value="" onChange={(e) => e.target.value && onChange("ambient", a.id, { clips: [...a.fields.clips, { audio: e.target.value, mode: "loop" }] })}>
                    <option value="">(Choose a clip)</option>
                    {clips.filter((x) => !a.fields.clips.some((c) => c.audio === x.id)).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select></label>
                </p>
              )}
            </>,
          ))}
        </ul>
      )}

      <h4>Sounds</h4>
      {parts.sounds.length === 0 ? <p className="muted">None yet.</p> : (
        <ul className="structure-list">
          {parts.sounds.map((x) => item("sound", x.id, x.origin,
            <><strong>{x.fields.name || clipName(x.fields.audio)}</strong> <span className="muted">heard to {ft(x.fields.reach)}{x.fields.loop ? ", looping" : ""}</span></>,
            <>
              <TextField label="Name" value={x.fields.name} placeholder="like Dripping tap" onCommit={(v) => onChange("sound", x.id, { name: v })} />
              <p className="actions">
                {clipSelect(x.fields.audio, (id) => onChange("sound", x.id, { audio: id }))}
                {(x.audioUrl ?? clipUrl(x.fields.audio)) && <audio controls preload="none" src={x.audioUrl ?? clipUrl(x.fields.audio)} />}
              </p>
              <p className="actions">
                <NumberField label="Heard to (ft)" value={x.fields.reach} min={1} step={5} onCommit={(n) => onChange("sound", x.id, { reach: n })} />
                {volume("sound", x.id, x.fields.volume, x.revision)}
                <label className="inline"><input type="checkbox" checked={x.fields.loop} onChange={(e) => onChange("sound", x.id, { loop: e.target.checked })} /> Loops</label>
              </p>
            </>,
          ))}
        </ul>
      )}

      <h4>Notes</h4>
      {parts.notes.length === 0 ? <p className="muted">None yet.</p> : (
        <ul className="structure-list">
          {parts.notes.map((n) => item("note", n.id, n.origin,
            <><strong>{n.fields.text ? (n.fields.text.length > 40 ? `${n.fields.text.slice(0, 40)}…` : n.fields.text) : "An empty note"}</strong></>,
            <NoteText value={n.fields.text} onCommit={(text) => onChange("note", n.id, { text })} />,
          ))}
        </ul>
      )}

      <h4>Controls</h4>
      {parts.controls.length === 0 ? <p className="muted">None yet.</p> : (
        <ul className="structure-list">
          {parts.controls.map((c) => item("control", c.id, c.origin,
            <><strong>{c.fields.icon ? `${c.fields.icon} ` : ""}{c.fields.label}</strong> <span className="muted">runs {c.scriptName ?? "a script"}</span></>,
            <>
              <p className="actions">
                <TextField label="Label" value={c.fields.label} onCommit={(v) => v && onChange("control", c.id, { label: v })} />
                <TextField label="Icon" value={c.fields.icon} placeholder="an emoji, like 🔔" onCommit={(v) => onChange("control", c.id, { icon: v })} />
              </p>
              <p className="actions">
                <label className="inline">Along the <select value={c.fields.edge} onChange={(e) => onChange("control", c.id, { edge: e.target.value })}>
                  {EDGES.map(([v, l]) => <option key={v} value={v}>{l.toLowerCase()}</option>)}
                </select> edge</label>
                <label className="inline">Runs <select value={c.fields.script} onChange={(e) => onChange("control", c.id, { script: e.target.value })}>
                  {scripts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select></label>
              </p>
            </>,
          ))}
        </ul>
      )}
    </section>
  );
}

function NoteText({ value, onCommit }: { value: string; onCommit: (s: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return <label>Note (only you see it) <textarea value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text !== value && onCommit(text)} /></label>;
}

/** F4e: who can be placed: the world's creatures, and in a campaign its characters. On a system of the designer's own, what's in World's lists. */
export type CastMember = { id: string; name: string; kind: "creature" | "character" | "thing"; /** C1b: a campaign's own one-off. */ own?: boolean; /** Which of World's lists it's in. */ list?: string };

/** F4e: a token's mark: a disc with its initials, its name under it. Also drawn on a run's map. */
export function TokenMark({ at, name, perFoot, stroke, font, picked, party }: {
  at: Point; name: string; perFoot: number; stroke: number; font: number; picked?: boolean; party?: boolean;
}) {
  const x = at.x * perFoot, y = at.y * perFoot, r = Math.max(2 * perFoot, font);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "?";
  return (
    <g className={`map-token${party ? " party" : ""}${picked ? " picked" : ""}`}>
      <circle cx={x} cy={y} r={r} strokeWidth={stroke * 1.5} />
      <text x={x} y={y + font * 0.35} fontSize={font} textAnchor="middle">{initials}</text>
      <text x={x} y={y + r + font} fontSize={font * 0.9} textAnchor="middle" className="map-label">{name}</text>
    </g>
  );
}

/** F4e: the placements and the party's start drawn on a level. */
export function PlacementsAndStart({ parts, perFoot, stroke, font, chosen, placing }: {
  parts: Parts; perFoot: number; stroke: number; font: number; chosen: Chosen; placing: { a: Point; b: Point } | null;
}) {
  const is = (kind: PartKind, id: string) => chosen?.kind === kind && chosen.id === id;
  return (
    <g className="placements" pointerEvents="none">
      {parts.partyStart.map((p) => {
        const r = box(p.fields.a, p.fields.b);
        return (
          <g key={p.id} className={is("party", p.id) ? "party-start picked" : "party-start"}>
            <rect x={r.x * perFoot} y={r.y * perFoot} width={r.w * perFoot} height={r.h * perFoot} strokeWidth={stroke * 1.5} />
            <text x={(r.x + r.w / 2) * perFoot} y={r.y * perFoot + font * 1.2} fontSize={font} textAnchor="middle" className="map-label">The party starts here</text>
            {is("party", p.id) && <circle cx={(r.x + r.w) * perFoot} cy={(r.y + r.h) * perFoot} r={stroke * 4} className="structure-end grab" strokeWidth={stroke} />}
          </g>
        );
      })}
      {parts.placements.map((p) => <TokenMark key={p.id} at={p.fields.at} name={p.fields.name || p.of || "?"} perFoot={perFoot} stroke={stroke} font={font} picked={is("placement", p.id)} />)}
      {placing && <PlacingBox placing={placing} perFoot={perFoot} stroke={stroke} />}
    </g>
  );
}

/** F5a: discoveries' spots on a level, the GM's markers (players never see them until found). */
export function SpotsOnMap({ parts, perFoot, stroke, font, chosen }: { parts: Parts; perFoot: number; stroke: number; font: number; chosen: Chosen }) {
  return (
    <g className="spots" pointerEvents="none">
      {parts.spots.map((p) => {
        const x = p.fields.at.x * perFoot, y = p.fields.at.y * perFoot, r = Math.max(1.5 * perFoot, font * 0.8);
        const picked = chosen?.kind === "spot" && chosen.id === p.id;
        return (
          <g key={p.id} className={picked ? "map-spot picked" : "map-spot"}>
            <polygon points={`${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`} strokeWidth={stroke * 1.5} />
            <text x={x} y={y + font * 0.35} fontSize={font} textAnchor="middle">?</text>
            <text x={x} y={y + r + font} fontSize={font * 0.9} textAnchor="middle" className="map-label">{p.of ?? "A discovery"}</text>
          </g>
        );
      })}
    </g>
  );
}

/** A discovery that can be put on this level: one made here (a world's in the world, a campaign's own in the campaign). */
export type Placeable = { id: string; name: string };

/** F5a: putting discoveries on the map (one spot each, Q18), and the spots on this level. */
export function SpotsPanel({ can, tool, onTool, parts, discoveries, placedElsewhere, chosen, onChoose, onRemove, busy, base }: {
  can: string | null; tool: PartTool | null; onTool: (t: PartTool | null) => void; parts: Parts;
  discoveries: Placeable[]; /** Discoveries with a spot on another level. */ placedElsewhere: string[];
  chosen: Chosen; onChoose: (c: Chosen) => void; onRemove: (kind: PartKind, id: string) => void; busy: boolean; base: string;
}) {
  const here = new Set(parts.spots.map((x) => x.fields.discovery));
  const free = discoveries.filter((d) => !here.has(d.id) && !placedElsewhere.includes(d.id));
  const [which, setWhich] = useState(free[0]?.id ?? "");
  const picked = free.find((d) => d.id === which) ?? free[0];
  const is = (id: string) => chosen?.kind === "spot" && chosen.id === id;
  return (
    <section className="structures parts" aria-label="Discovery spots">
      <h3>Discovery spots</h3>
      {can ? <p className="muted">{can}</p> : (
        <>
          <p className="actions">
            <label className="inline">Discovery <select value={picked?.id ?? ""} onChange={(e) => { setWhich(e.target.value); if (tool?.kind === "spot") onTool({ kind: "spot", discovery: e.target.value }); }}>
              {!free.length && <option value="">{discoveries.length ? "(All are on a map)" : "(No discoveries yet)"}</option>}
              {free.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select></label>
            <button type="button" className={tool?.kind === "spot" ? "" : "secondary"} disabled={!picked} onClick={() => picked && onTool({ kind: "spot", discovery: picked.id })}>Place</button>
            {tool?.kind === "spot" && <button type="button" className="secondary" onClick={() => onTool(null)}>Stop placing</button>}
          </p>
          <p className="muted">{tool?.kind === "spot" ? `Click where ${picked?.name ?? "it"} is. Choose a spot to drag it somewhere else.`
            : "A discovery can have one spot on a map. Players don't see it until they find it."}</p>
        </>
      )}
      {parts.spots.length === 0 ? <p className="muted">None on this level yet.</p> : (
        <ul className="structure-list">
          {alphabetical(parts.spots, (p) => p.of ?? "A discovery").map((p) => (
            <li key={p.id} className={is(p.id) ? "picked" : undefined} onClick={() => { if (!is(p.id)) onChoose({ kind: "spot", id: p.id }); }}>
              <span><strong>{p.of ?? "A discovery"}</strong></span>
              {is(p.id) && (
                <fieldset disabled={busy} className="part-fields" onClick={(e) => e.stopPropagation()}>
                  <p className="actions">
                    <a className="button secondary" href={`${base}/discoveries/${p.fields.discovery}`}>Open the discovery</a>
                    <button type="button" className="danger" onClick={() => onRemove("spot", p.id)}>Take it off the map</button>
                  </p>
                </fieldset>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function PlacementsPanel({ can, tool, onTool, cast, ownSystem, parts, chosen, onChoose, onChange, onRemove, onRevert, busy, campaign }: {
  can: string | null; tool: PartTool | null; onTool: (t: PartTool | null) => void; cast: CastMember[]; ownSystem: boolean; parts: Parts;
  chosen: Chosen; onChoose: (c: Chosen) => void; onChange: Change; onRemove: (kind: PartKind, id: string) => void;
  onRevert: (kind: PartKind, id: string) => void; busy: boolean; campaign: boolean;
}) {
  const [who, setWho] = useState(cast[0] ? `${cast[0].kind}:${cast[0].id}` : "");
  const picked = cast.find((c) => `${c.kind}:${c.id}` === who);
  const is = (kind: PartKind, id: string) => chosen?.kind === kind && chosen.id === id;
  const item = (kind: PartKind, id: string, o: string, head: ReactNode, body: ReactNode) => (
    <li key={id} className={is(kind, id) ? "picked" : undefined} onClick={() => { if (!is(kind, id)) onChoose({ kind, id }); }}>
      <span>{head}</span>
      {origin(o) && <span className="mark"> {origin(o)}</span>}
      {is(kind, id) && (
        <fieldset disabled={busy} className="part-fields" onClick={(e) => e.stopPropagation()}>
          {body}
          <p className="actions">
            {o === "changed-here" && <button type="button" className="secondary" onClick={() => onRevert(kind, id)}>Revert to the world&apos;s</button>}
            <button type="button" className="danger" onClick={() => onRemove(kind, id)}>Remove</button>
          </p>
        </fieldset>
      )}
    </li>
  );
  const group = (kind: CastMember["kind"], label: string, own?: boolean) => {
    const of = cast.filter((c) => c.kind === kind && (own === undefined || !!c.own === own) && (kind !== "thing" || c.list === label));
    return of.length ? <optgroup label={label}>{of.map((c) => <option key={c.id} value={`${kind}:${c.id}`}>{c.name}</option>)}</optgroup> : null;
  };
  return (
    <section className="structures parts" aria-label="Placements and the party's start">
      <h3>Placements and the party&apos;s start</h3>
      {can ? <p className="muted">{can}</p> : (
        <>
          <p className="actions">
            <label className="inline">Who <select value={who} onChange={(e) => { setWho(e.target.value); const c = cast.find((x) => `${x.kind}:${x.id}` === e.target.value); if (c && tool?.kind === "placement") onTool({ kind: "placement", of: { kind: c.kind, id: c.id } }); }}>
              {!cast.length && <option value="">{ownSystem ? "(No one yet)" : "(No creatures yet)"}</option>}
              {group("character", "The world's characters", false)}
              {campaign && group("character", "This campaign's characters", true)}
              {group("creature", "Creatures")}
              {alphabetical(new Set(cast.flatMap((c) => c.list ?? [])), (l) => l).map((l) => <Fragment key={l}>{group("thing", l)}</Fragment>)}
            </select></label>
            <button type="button" className={tool?.kind === "placement" ? "" : "secondary"} disabled={!picked} onClick={() => picked && onTool({ kind: "placement", of: { kind: picked.kind, id: picked.id } })}>Place</button>
            <button type="button" className={tool?.kind === "party" ? "" : "secondary"} disabled={parts.partyStart.length > 0} onClick={() => onTool({ kind: "party" })}>The party&apos;s start</button>
            {(tool?.kind === "placement" || tool?.kind === "party") && <button type="button" className="secondary" onClick={() => onTool(null)}>Stop placing</button>}
          </p>
          {ownSystem && !cast.length && <p className="muted">{campaign ? "What’s in World’s lists is placed on the world’s own map." : "Nothing in World’s lists can be on a map yet. In the system, tick “Can be on a map” for an entity, then add one in this world."}</p>}
          {tool?.kind === "placement" && <p className="muted">Click where {picked?.name ?? "it"} starts. Click again to place another. Choose one to drag it somewhere else.</p>}
          {tool?.kind === "party" && <p className="muted">Drag out where the party starts.</p>}
          {tool?.kind !== "placement" && tool?.kind !== "party" && (
            <p className="muted">{ownSystem ? "Where each is on this map in the world. A run doesn’t set them out yet." : "A run’s tokens start here. A character is on a map only where it’s placed."}{campaign ? " Moving a world character here changes it for this campaign only; the world's placement stays as it is." : ""}</p>
          )}
        </>
      )}

      <h4>Placements</h4>
      {parts.placements.length === 0 ? <p className="muted">None yet.</p> : (
        <ul className="structure-list">
          {alphabetical(parts.placements, (p) => p.fields.name || p.of || "Someone").map((p) => item("placement", p.id, p.origin,
            <><strong>{p.fields.name || p.of || "Someone"}</strong>{p.fields.name && p.of ? <span className="muted"> ({p.of})</span> : null}</>,
            <TextField label="Name" value={p.fields.name} placeholder={`like ${p.of ?? "Guard"} 2`} onCommit={(x) => onChange("placement", p.id, { name: x })} />,
          ))}
        </ul>
      )}
      <h4>The party&apos;s start</h4>
      {parts.partyStart.length === 0 ? <p className="muted">None yet.</p> : (
        <ul className="structure-list">
          {parts.partyStart.map((p) => item("party", p.id, p.origin,
            <strong>The party&apos;s start</strong>,
            <p className="muted">Drag it, or its corner, on the map.</p>,
          ))}
        </ul>
      )}
    </section>
  );
}

/** F4e: one level of a run's map, for its GM: the map, its walls and doors, and the tokens where they start. Read only. */
export function RunLevelMap({ level, pieces, tokens }: {
  level: { name: string; mapUrl: string | null; pixelsPerFoot: number | null; background: string };
  pieces: Structure[]; tokens: { id: string; at: Point; name: string; from: "placement" | "party" }[];
}) {
  const [image, setImage] = useState<{ width: number; height: number } | null>(null);
  const src = level.mapUrl && level.pixelsPerFoot ? level.mapUrl : null;
  const view = src ? image : { width: 100, height: 100 };
  const perFoot = src ? level.pixelsPerFoot! : 1;
  const stroke = view ? Math.max(view.width, view.height) / 400 : 1;
  const font = view ? Math.max(view.width, view.height) / 45 : 3;
  return (
    <div className="map-pane">
      {src && <img src={src} alt="" className="map-probe" onLoad={(e) => setImage({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}
        ref={(el) => { if (el?.complete && el.naturalWidth) setImage((v) => v ?? { width: el.naturalWidth, height: el.naturalHeight }); }} />}
      {view && (
        <div className="map-frame" style={{ background: level.background }}>
          {src && <img src={src} alt={`Map of ${level.name}`} className="map-image" draggable={false} />}
          <svg viewBox={`0 0 ${view.width} ${view.height}`} className="map-overlay" preserveAspectRatio="none">
            <StructureShapes pieces={pieces} perFoot={perFoot} stroke={stroke} font={font} selected={null} drawing={null} ends={false} />
            {tokens.map((t) => <TokenMark key={t.id} at={t.at} name={t.name} perFoot={perFoot} stroke={stroke} font={font} party={t.from === "party"} />)}
          </svg>
        </div>
      )}
    </div>
  );
}

// ---- F4f: terrain, hazards and triggers ----

/** Moves a shape by dx, dy feet. */
export const shiftShape = (sh: AreaShape, dx: number, dy: number): AreaShape => {
  const m = (q: Point) => ({ x: q.x + dx, y: q.y + dy });
  return sh.kind === "circle" || sh.kind === "thing" ? { ...sh, at: m(sh.at) } : { ...sh, a: m(sh.a), b: m(sh.b) };
};
/** Whether a point (in feet) is on a shape, within `tol` feet of a line or a thing. */
export const onShape = (sh: AreaShape, p: Point, tol: number) => {
  if (sh.kind === "circle") return Math.hypot(p.x - sh.at.x, p.y - sh.at.y) <= sh.radius;
  if (sh.kind === "thing") return Math.hypot(p.x - sh.at.x, p.y - sh.at.y) <= Math.max(tol, 1.5);
  if (sh.kind === "rect") { const r = box(sh.a, sh.b); return p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h; }
  const dx = sh.b.x - sh.a.x, dy = sh.b.y - sh.a.y, len = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((p.x - sh.a.x) * dx + (p.y - sh.a.y) * dy) / len));
  return Math.hypot(p.x - (sh.a.x + t * dx), p.y - (sh.a.y + t * dy)) <= tol;
};

function ShapeMark({ sh, perFoot, stroke, font, className, label }: { sh: AreaShape; perFoot: number; stroke: number; font: number; className: string; label: string }) {
  const u = (q: Point) => ({ x: q.x * perFoot, y: q.y * perFoot });
  const at = sh.kind === "circle" || sh.kind === "thing" ? u(sh.at) : u({ x: (sh.a.x + sh.b.x) / 2, y: Math.min(sh.a.y, sh.b.y) });
  return (
    <g className={className}>
      {sh.kind === "circle" && <circle cx={at.x} cy={at.y} r={sh.radius * perFoot} strokeWidth={stroke * 1.5} />}
      {sh.kind === "rect" && (() => { const r = box(u(sh.a), u(sh.b)); return <rect x={r.x} y={r.y} width={r.w} height={r.h} strokeWidth={stroke * 1.5} />; })()}
      {sh.kind === "line" && <line x1={sh.a.x * perFoot} y1={sh.a.y * perFoot} x2={sh.b.x * perFoot} y2={sh.b.y * perFoot} strokeWidth={stroke * 3} />}
      {sh.kind === "thing" && <rect x={at.x - font * 0.7} y={at.y - font * 0.7} width={font * 1.4} height={font * 1.4} rx={font * 0.3} strokeWidth={stroke * 1.5} />}
      {label && <text x={at.x} y={at.y + (sh.kind === "circle" ? font * 0.35 : sh.kind === "thing" ? font * 1.8 : -font * 0.4)} fontSize={font * 0.9} textAnchor="middle" className="map-label">{label}</text>}
    </g>
  );
}

/** F4f: terrain, hazards and triggers drawn on a level, and the one being drawn. */
export function AreasOnMap({ parts, perFoot, stroke, font, chosen, drawing }: {
  parts: Parts; perFoot: number; stroke: number; font: number; chosen: Chosen; drawing: AreaShape | null;
}) {
  const is = (kind: PartKind, id: string) => chosen?.kind === kind && chosen.id === id;
  return (
    <g className="areas" pointerEvents="none">
      {parts.terrain.map((x) => <ShapeMark key={x.id} sh={x.fields.shape} perFoot={perFoot} stroke={stroke} font={font} label={x.fields.name || "Terrain"} className={`map-terrain${is("terrain", x.id) ? " picked" : ""}`} />)}
      {parts.hazards.map((x) => <ShapeMark key={x.id} sh={x.fields.shape} perFoot={perFoot} stroke={stroke} font={font} label={`⚠ ${x.fields.name || "Hazard"}`} className={`map-hazard${is("hazard", x.id) ? " picked" : ""}`} />)}
      {parts.triggers.map((x) => <ShapeMark key={x.id} sh={x.fields.shape} perFoot={perFoot} stroke={stroke} font={font} label={`⚡ ${x.fields.name || "Trigger"}`} className={`map-trigger${is("trigger", x.id) ? " picked" : ""}`} />)}
      {drawing && <ShapeMark sh={drawing} perFoot={perFoot} stroke={stroke} font={font} label="" className="map-drawing" />}
    </g>
  );
}

const SHAPES: Record<"terrain" | "hazard" | "trigger", [AreaShape["kind"], string][]> = {
  terrain: [["rect", "Rectangle"], ["circle", "Circle"]],
  hazard: [["rect", "Rectangle"], ["circle", "Circle"]],
  trigger: [["rect", "Rectangle"], ["circle", "Circle"], ["line", "Tripwire"], ["thing", "A thing (a lever, a chest)"]],
};
const SHAPE_HINT: Record<AreaShape["kind"], string> = {
  rect: "Drag out the rectangle.", circle: "Drag from the centre out to the edge.", line: "Drag from one end of the tripwire to the other.", thing: "Click where the thing is.",
};
function Checks<T extends string>({ all, labels, value, onCommit }: { all: readonly T[]; labels: Record<T, string>; value: readonly T[]; onCommit: (v: T[]) => void }) {
  return (
    <span className="checks">
      {all.map((k) => (
        <label key={k} className="inline"><input type="checkbox" checked={value.includes(k)}
          onChange={(e) => onCommit(e.target.checked ? all.filter((x) => x === k || value.includes(x)) : value.filter((x) => x !== k))} /> {labels[k]}</label>
      ))}
    </span>
  );
}
const TRAITS = Object.keys(TRAIT_LABELS) as TerrainTrait[];
const pickFrom = <T extends string>(o: Record<T, string>, keys: T[]) => Object.fromEntries(keys.map((k) => [k, o[k]])) as Record<T, string>;

export type AreaTargets = { doors: Choice[]; scripts: Choice[]; effects: Choice[]; audio: Choice[]; /** F5d: for "Reveal a discovery". */ discoveries: Choice[] };

export function AreasPanel({ can, tool, onTool, parts, targets, chosen, onChoose, onChange, onRemove, onRevert, onCopy, busy }: {
  can: string | null; tool: PartTool | null; onTool: (t: PartTool | null) => void; parts: Parts; targets: AreaTargets;
  chosen: Chosen; onChoose: (c: Chosen) => void; onChange: Change; onRemove: (kind: PartKind, id: string) => void;
  onRevert: (kind: PartKind, id: string) => void; onCopy: (id: string) => void; busy: boolean;
}) {
  const [what, setWhat] = useState<"terrain" | "hazard" | "trigger">("hazard");
  const [shape, setShape] = useState<AreaShape["kind"]>("rect");
  const is = (kind: PartKind, id: string) => chosen?.kind === kind && chosen.id === id;
  const item = (kind: PartKind, id: string, o: string, head: ReactNode, body: ReactNode, extra?: ReactNode) => (
    <li key={id} className={is(kind, id) ? "picked" : undefined} onClick={() => { if (!is(kind, id)) onChoose({ kind, id }); }}>
      <span>{head}</span>
      {origin(o) && <span className="mark"> {origin(o)}</span>}
      {is(kind, id) && (
        <fieldset disabled={busy} className="part-fields" onClick={(e) => e.stopPropagation()}>
          {body}
          <p className="actions">
            {extra}
            {o === "changed-here" && <button type="button" className="secondary" onClick={() => onRevert(kind, id)}>Revert to the world&apos;s</button>}
            <button type="button" className="danger" onClick={() => onRemove(kind, id)}>Remove</button>
          </p>
        </fieldset>
      )}
    </li>
  );
  const radius = (kind: PartKind, id: string, sh: AreaShape) => sh.kind === "circle" &&
    <NumberField label="Radius (ft)" value={sh.radius} min={0.5} step={0.5} onCommit={(n) => onChange(kind, id, { shape: { ...sh, radius: n } })} />;
  const select = (label: string, value: string, options: [string, string][], onPick: (v: string) => void) => (
    <label className="inline">{label} <select value={value} onChange={(e) => onPick(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
  );
  const whom = (kind: PartKind, id: string, v: string) => select("For", v, Object.entries(WHOM_LABELS), (x) => onChange(kind, id, { whom: x }));
  const targetsOf = (d: StepDo): Choice[] => {
    const k = STEP_TARGET[d];
    const named = (list: { id: string; fields: { name?: string } }[], none: string) => list.map((x, i) => ({ id: x.id, name: x.fields.name || `${none} ${i + 1}` }));
    return k === "structure" ? targets.doors : k === "light" ? named(parts.lights, "Light") : k === "map_effect" ? named(parts.effects, "Map effect")
      : k === "hazard" ? named(parts.hazards, "Hazard") : k === "script" ? targets.scripts : k === "discovery" ? targets.discoveries : [];
  };
  const drawing = tool?.kind === "area";
  return (
    <section className="structures parts" aria-label="Triggers, hazards and terrain">
      <h3>Triggers, hazards and terrain</h3>
      {can ? <p className="muted">{can}</p> : (
        <>
          <p className="actions">
            {select("Add", what, [["hazard", "A hazard"], ["trigger", "A trigger"], ["terrain", "Terrain"]], (v) => { const w = v as typeof what; setWhat(w); if (!SHAPES[w].some(([k]) => k === shape)) setShape("rect"); if (drawing) onTool(null); })}
            {select("Shape", shape, SHAPES[what], (v) => { setShape(v as AreaShape["kind"]); if (drawing) onTool({ kind: "area", what, shape: v as AreaShape["kind"] }); })}
            <button type="button" className={drawing ? "" : "secondary"} onClick={() => onTool({ kind: "area", what, shape })}>Draw it</button>
            {drawing && <button type="button" className="secondary" onClick={() => onTool(null)}>Stop placing</button>}
          </p>
          <p className="muted">{drawing ? `${SHAPE_HINT[tool.shape]} Choose one to drag it somewhere else.` : "Terrain is what the ground is; a hazard catches whoever it's for; a trigger does things in order when it fires. Whether they're armed, found or spent is the run's, in play."}</p>
        </>
      )}

      <h4>Hazards</h4>
      {parts.hazards.length === 0 ? <p className="muted">None yet.</p> : (
        <ul className="structure-list">
          {parts.hazards.map((h) => { const f = h.fields; return item("hazard", h.id, h.origin,
            <><strong>⚠ {f.name || "A hazard"}</strong> <span className="muted">{f.start === "dormant" ? "dormant" : "active"}{f.damage ? `, ${f.damage}` : ""}</span></>,
            <>
              <TextField label="Name" value={f.name} placeholder="like Fire pit" onCommit={(x) => onChange("hazard", h.id, { name: x })} />
              {radius("hazard", h.id, f.shape)}
              {select("Looks like", f.look ?? "", [["", "(nothing)"], ...LOOKS.map(([k, l]) => [k, l] as [string, string])], (v) => onChange("hazard", h.id, { look: v || null }))}
              {select("At the start", f.start, [["active", "Active"], ["dormant", "Dormant until set off"]], (v) => onChange("hazard", h.id, { start: v }))}
              {select("Lasts", f.lasts, [["instant", "An instant"], ["rounds", "Some rounds"], ["until-off", "Until switched off"]], (v) => onChange("hazard", h.id, { lasts: v }))}
              {f.lasts === "rounds" && <NumberField label="Rounds" value={f.rounds} min={1} onCommit={(n) => onChange("hazard", h.id, { rounds: n })} />}
              <p>Catches someone who <Checks all={["enter", "start-turn", "end-turn", "stay", "leave"] as const} labels={pickFrom(MOMENT_LABELS, ["enter", "start-turn", "end-turn", "stay", "leave"])} value={f.catches} onCommit={(v) => onChange("hazard", h.id, { catches: v })} /></p>
              {whom("hazard", h.id, f.whom)}
              <label className="inline"><input type="checkbox" checked={f.once} onChange={(e) => onChange("hazard", h.id, { once: e.target.checked })} /> Once, then it&apos;s spent</label>
              <label className="inline"><input type="checkbox" checked={f.stops} onChange={(e) => onChange("hazard", h.id, { stops: e.target.checked })} /> Stops a mover</label>
              {select("Shown", f.shown, [["always", "Always"], ["found", "Once set off or found"], ["never", "Never"]], (v) => onChange("hazard", h.id, { shown: v }))}
              <TextField label="Damage" value={f.damage} placeholder="like 2d6 fire" onCommit={(x) => onChange("hazard", h.id, { damage: x })} />
              <p className="actions">
                <TextField label="Save" value={f.save?.ability ?? ""} placeholder="like Dexterity (none if empty)" onCommit={(x) => onChange("hazard", h.id, { save: x ? { ability: x, dc: f.save?.dc ?? 12, half: f.save?.half ?? true } : null })} />
                {f.save && <NumberField label="Against" value={f.save.dc} min={1} max={40} onCommit={(n) => onChange("hazard", h.id, { save: { ...f.save!, dc: n } })} />}
                {f.save && (
                  <label className="inline">A made save <select value={f.save.half === false ? "avoids" : "halves"} onChange={(e) => onChange("hazard", h.id, { save: { ...f.save!, half: e.target.value === "halves" } })}>
                    <option value="halves">halves the damage</option><option value="avoids">avoids it</option>
                  </select></label>
                )}
              </p>
              <p>Traits <Checks all={TRAITS} labels={TRAIT_LABELS} value={f.traits} onCommit={(v) => onChange("hazard", h.id, { traits: v })} /></p>
              <p>Effects: {f.effects.length ? f.effects.map((e, i) => (
                <span key={e} className="chip">{h.effectNames[i] || "An effect"} <button type="button" className="secondary" aria-label={`Take ${h.effectNames[i] || "the effect"} out`} onClick={() => onChange("hazard", h.id, { effects: f.effects.filter((x) => x !== e) })}>×</button></span>
              )) : <span className="muted">none</span>}{" "}
                {targets.effects.some((e) => !f.effects.includes(e.id)) && select("Add", "", [["", "(an effect)"], ...targets.effects.filter((e) => !f.effects.includes(e.id)).map((e) => [e.id, e.name] as [string, string])], (v) => v && onChange("hazard", h.id, { effects: [...f.effects, v] }))}
              </p>
              {select("Heard while hidden", f.sound ?? "", [["", "(nothing)"], ...targets.audio.map((a) => [a.id, a.name] as [string, string])], (v) => onChange("hazard", h.id, { sound: v || null }))}
            </>,
            <button type="button" className="secondary" onClick={() => onCopy(h.id)}>Copy</button>,
          ); })}
        </ul>
      )}

      <h4>Triggers</h4>
      {parts.triggers.length === 0 ? <p className="muted">None yet.</p> : (
        <ul className="structure-list">
          {parts.triggers.map((x) => { const f = x.fields; const moments = (f.shape.kind === "line" ? ["enter", "start-turn", "end-turn", "end-move"] : ["enter", "start-turn", "end-turn", "end-move", "interact"]) as Exclude<Moment, "stay" | "leave">[];
            const steps = (next: typeof f.steps) => onChange("trigger", x.id, { steps: next });
            return item("trigger", x.id, x.origin,
            <><strong>⚡ {f.name || "A trigger"}</strong> <span className="muted">{f.steps.length === 1 ? "1 outcome" : `${f.steps.length} outcomes`}</span></>,
            <>
              <TextField label="Name" value={f.name} placeholder="like Lever" onCommit={(v) => onChange("trigger", x.id, { name: v })} />
              {radius("trigger", x.id, f.shape)}
              <p>Fires when someone <Checks all={moments} labels={pickFrom(MOMENT_LABELS, moments)} value={f.fires.filter((m) => moments.includes(m))} onCommit={(v) => onChange("trigger", x.id, { fires: v })} /></p>
              {whom("trigger", x.id, f.whom)}
              {select("How often", f.once ? "once" : "every", [["once", "Once"], ["every", "Every time"]], (v) => onChange("trigger", x.id, { once: v === "once" }))}
              {select("Shown", f.shown, [["always", "Always"], ["found", "Hidden until found or set off"], ["never", "Never"]], (v) => onChange("trigger", x.id, { shown: v }))}
              <h5>Then, in order</h5>
              <ol className="clips">
                {f.steps.map((st, i) => {
                  const options = targetsOf(st.do);
                  return (
                    <li key={i}>
                      <select value={st.do} aria-label={`Outcome ${i + 1}`} onChange={(e) => { const d = e.target.value as StepDo; const t = STEP_TARGET[d] === STEP_TARGET[st.do] ? st.target : targetsOf(d)[0]?.id ?? null; steps(f.steps.map((y, j) => (j === i ? { do: d, target: STEP_TARGET[d] ? t : null } : y))); }}>
                        {alphabetical(Object.entries(STEP_LABELS), ([, l]) => l).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                      {STEP_TARGET[st.do] && (options.length
                        ? <select value={st.target ?? ""} aria-label={`What outcome ${i + 1} acts on`} onChange={(e) => steps(f.steps.map((y, j) => (j === i ? { ...y, target: e.target.value } : y)))}>
                            {!st.target && <option value="">(choose)</option>}
                            {byName(options).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                          </select>
                        : <span className="muted">None on this level yet.</span>)}
                      {i > 0 && <button type="button" className="secondary" aria-label="Earlier" onClick={() => steps(f.steps.map((y, j) => (j === i - 1 ? f.steps[i]! : j === i ? f.steps[i - 1]! : y)))}>↑</button>}
                      <button type="button" className="secondary" onClick={() => steps(f.steps.filter((_, j) => j !== i))}>Take it out</button>
                    </li>
                  );
                })}
              </ol>
              <p className="actions"><button type="button" className="secondary" onClick={() => steps([...f.steps, { do: "stop", target: null }])}>Add an outcome</button></p>
            </>,
          ); })}
        </ul>
      )}

      <h4>Terrain</h4>
      {parts.terrain.length === 0 ? <p className="muted">None yet.</p> : (
        <ul className="structure-list">
          {parts.terrain.map((x) => item("terrain", x.id, x.origin,
            <><strong>{x.fields.name || "Terrain"}</strong> <span className="muted">{x.fields.traits.map((k) => TRAIT_LABELS[k].split(" (")[0]!.toLowerCase()).join(", ")}</span></>,
            <>
              <TextField label="Name" value={x.fields.name} placeholder="like Mud" onCommit={(v) => onChange("terrain", x.id, { name: v })} />
              {radius("terrain", x.id, x.fields.shape)}
              <p>Traits <Checks all={TRAITS} labels={TRAIT_LABELS} value={x.fields.traits} onCommit={(v) => onChange("terrain", x.id, { traits: v })} /></p>
            </>,
          ))}
        </ul>
      )}
    </section>
  );
}
