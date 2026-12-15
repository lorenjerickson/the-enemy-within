"use client";
import { useEffect, useState, type ReactNode } from "react";
import type { EffectLook, Light, LightKind, MapEffect, Structure, Tile } from "@wanderlust/contracts";
import { blockers, litArea } from "@wanderlust/engine/structureLines";
import type { Point } from "@wanderlust/engine/mapScale";

/**
 * A level's tiles, lights and map effects (F4c) on its page: drawn over the map in the drawing's units (feet × pixels
 * per foot), and a panel to place them, choose one, and change or remove it. The darkness is the level's light; each
 * light that's on lights its circle or cone, stopped by walls and closed doors (the engine's rule).
 */

export type PartKind = "tile" | "light" | "effect";
export type PartTool = { kind: "tile"; image: string } | { kind: "light"; light: LightKind } | { kind: "effect"; look: EffectLook };
export type Chosen = { kind: PartKind; id: string } | null;
export type Parts = { tiles: Tile[]; lights: Light[]; effects: MapEffect[] };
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

/** Map effects, the darkness with what the lights light, and the lights' markers: over the walls. */
export function LightAndEffects({ parts, walls, perFoot, view, illumination, stroke, font, chosen, placing, markers }: {
  parts: Parts; walls: Structure[]; perFoot: number; view: { width: number; height: number }; illumination: number;
  stroke: number; font: number; chosen: Chosen; placing: { a: Point; b: Point } | null; markers: boolean;
}) {
  const stops = blockers(walls.map((w) => ({ kind: w.fields.kind, open: w.fields.open, a: w.fields.a, b: w.fields.b })));
  const lit = parts.lights.filter((l) => l.fields.on).map((l) => ({ l, area: litArea(l.fields, stops).map((p) => `${p.x * perFoot},${p.y * perFoot}`).join(" ") }));
  const dark = (1 - illumination) * 0.7;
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
        <mask id="unlit">
          <rect width={view.width} height={view.height} fill="white" />
          {lit.map(({ l, area }) => <polygon key={l.id} points={area} fill="black" />)}
        </mask>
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
      {dark > 0 && <rect width={view.width} height={view.height} fill="black" opacity={dark} mask="url(#unlit)" />}
      {lit.map(({ l, area }) => (
        <polygon key={l.id} points={area} fill={l.fields.colour} opacity={0.18} className={l.fields.flicker ? "flicker" : undefined} />
      ))}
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
                {LOOKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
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
                <label className="inline"><input type="checkbox" checked={l.fields.flicker} onChange={(e) => onChange("light", l.id, { flicker: e.target.checked })} /> Flickers</label>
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
                  {LOOKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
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
