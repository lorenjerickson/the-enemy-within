"use client";
import type { Structure, StructureKind } from "@wanderlust/contracts";
import { feetLabel } from "@wanderlust/engine/mapScale";

/**
 * A level's structures on its page (F4b, D3): the pieces drawn over the map in SVG, and the panel to choose what to
 * draw and to change what's drawn (a door's name, open, locked and lock DC; where a level link leads). Positions are in
 * feet; the map draws in its own units, `perFoot` of them to a foot. The drawing itself is the level's map's.
 */

export type Tool = { kind: StructureKind; leadsTo: string | null };
export const WHAT: Record<StructureKind, string> = { wall: "Wall", door: "Door", window: "Window", link: "Level link" };
type P = { x: number; y: number };

/** The pieces as drawn, the one being drawn, and the ends to grab while drawing. */
export function StructureShapes({ pieces, perFoot, stroke, font, selected, drawing, ends }: {
  pieces: Structure[]; perFoot: number; stroke: number; font: number; selected: string | null;
  drawing: { kind: StructureKind; a: P; b: P } | null; ends: boolean;
}) {
  const u = (p: P) => ({ x: p.x * perFoot, y: p.y * perFoot });
  const one = (key: string, kind: StructureKind, a0: P, b0: P, s: Structure | null) => {
    const a = u(a0), b = u(b0), picked = s?.id === selected;
    const w = stroke * (picked ? 4 : 3);
    if (kind === "link") {
      const name = s?.leadsToName ? `To ${s.leadsToName}` : "Leads nowhere yet";
      return (
        <g key={key} className={`structure link${picked ? " picked" : ""}`}>
          <rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)} height={Math.abs(b.y - a.y)} strokeWidth={w / 2} />
          {s && <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2} fontSize={font * 0.8} textAnchor="middle" dominantBaseline="middle" className="map-label">{name}</text>}
        </g>
      );
    }
    const door = s?.fields;
    const cls = kind === "door" ? `door${door?.open ? " open" : ""}${door?.locked ? " locked" : ""}` : kind;
    return (
      <g key={key} className={`structure ${cls}${picked ? " picked" : ""}`}>
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="edge" strokeWidth={w + stroke * 2} />
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="body" strokeWidth={w} strokeDasharray={kind === "window" || door?.open ? `${w * 1.5} ${w}` : undefined} />
      </g>
    );
  };
  return (
    <g>
      {pieces.map((s) => one(s.id, s.fields.kind, s.fields.a, s.fields.b, s))}
      {ends && pieces.flatMap((s) => [s.fields.a, s.fields.b].map((p, i) => (
        <circle key={`${s.id}-${i}`} cx={p.x * perFoot} cy={p.y * perFoot} r={stroke * (s.id === selected ? 3.5 : 2)} className={`structure-end${s.id === selected ? " grab" : ""}`} strokeWidth={stroke / 2} />
      )))}
      {drawing && <g pointerEvents="none" opacity={0.8}>{one("drawing", drawing.kind, drawing.a, drawing.b, null)}</g>}
    </g>
  );
}

const length = (s: Structure) => Math.hypot(s.fields.b.x - s.fields.a.x, s.fields.b.y - s.fields.a.y);
const size = (s: Structure) => `${feetLabel(Math.abs(s.fields.b.x - s.fields.a.x))} by ${feetLabel(Math.abs(s.fields.b.y - s.fields.a.y))}`;

/** Choosing what to draw, and the pieces drawn, each changed or removed here. */
export function StructuresPanel({ can, tool, onTool, levels, pieces, selected, onSelect, onChange, onRemove, onRevert, onRemoveAll, busy }: {
  /** Why nothing can be drawn yet, or null when it can. */
  can: string | null;
  tool: Tool | null; onTool: (t: Tool | null) => void;
  /** The location's other levels, for where a link leads. */
  levels: { id: string; name: string }[];
  pieces: Structure[]; selected: string | null; onSelect: (id: string | null) => void;
  onChange: (s: Structure, changes: Partial<Structure["fields"]>) => void;
  onRemove: (s: Structure) => void; onRevert: (s: Structure) => void; onRemoveAll: () => void; busy: boolean;
}) {
  const kinds: StructureKind[] = ["wall", "door", "window", "link"];
  return (
    <section className="structures" aria-label="Walls, doors, windows and level links">
      <h3>Walls, doors, windows and level links</h3>
      {can ? <p className="muted">{can}</p> : (
        <>
          <p className="actions">
            {kinds.map((k) => (
              <button key={k} type="button" aria-pressed={tool?.kind === k} className={tool?.kind === k ? "" : "secondary"}
                onClick={() => onTool(tool?.kind === k ? null : { kind: k, leadsTo: tool?.leadsTo ?? null })}>{WHAT[k]}</button>
            ))}
            {tool && <button type="button" className="secondary" onClick={() => onTool(null)}>Stop drawing</button>}
          </p>
          {tool?.kind === "link" && (
            levels.length ? (
              <label>Leads to
                <select value={tool.leadsTo ?? ""} onChange={(e) => onTool({ ...tool, leadsTo: e.target.value || null })}>
                  <option value="">(Choose a level)</option>
                  {levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </label>
            ) : <p className="error">Add another level to this location first: a level link leads to another level.</p>
          )}
          <p className="muted small">
            {!tool ? "Choose what to draw. Click a piece on the map or in the list to change it."
              : tool.kind === "link" ? "Drag out the area of the level link on the map: someone standing in it can go to the level it leads to. Draw the way back on that level too."
              : `Drag on the map to draw a ${WHAT[tool.kind].toLowerCase()}; an end near another piece's end joins it. Hold Shift to keep it straight across or up and down. Click a piece to choose it, then drag its ends to move them. Hold Shift and click a line to break it there.`}
          </p>
        </>
      )}
      {pieces.length ? (
        <ul className="copy-list structure-list">
          {pieces.map((s) => (
            <li key={s.id} className={`copy${s.id === selected ? " picked" : ""}`} onClick={() => onSelect(s.id)}>
              <p>
                <strong>{WHAT[s.fields.kind]}</strong>{s.fields.kind === "door" && s.fields.name && ` "${s.fields.name}"`}
                <span className="muted small"> {s.fields.kind === "link" ? size(s) : feetLabel(length(s))}</span>
                {s.origin === "changed-here" && <span className="mark small"> Changed in this campaign</span>}
                {s.origin === "campaign" && <span className="mark small"> This campaign&apos;s</span>}
              </p>
              {s.id === selected && (
                <fieldset disabled={busy} onClick={(e) => e.stopPropagation()}>
                  {s.fields.kind === "door" && (
                    <p className="inline">
                      <label>Name <input defaultValue={s.fields.name} placeholder="for scripts, like Cellar door" onBlur={(e) => e.target.value.trim() !== s.fields.name && onChange(s, { name: e.target.value.trim() })} /></label>
                      <label className="inline"><input type="checkbox" className="tick" checked={s.fields.open} onChange={(e) => onChange(s, { open: e.target.checked })} /> Open</label>
                      <label className="inline"><input type="checkbox" className="tick" checked={s.fields.locked} onChange={(e) => onChange(s, { locked: e.target.checked })} /> Locked</label>
                      <label className="inline">Lock DC <input type="number" className="number" min={1} max={40} defaultValue={s.fields.lockDc}
                        onBlur={(e) => Number(e.target.value) !== s.fields.lockDc && onChange(s, { lockDc: Math.round(Number(e.target.value)) })} /></label>
                    </p>
                  )}
                  {s.fields.kind === "link" && (
                    <>
                      <label>Leads to
                        <select value={s.fields.leadsTo ?? ""} onChange={(e) => onChange(s, { leadsTo: e.target.value || null })}>
                          <option value="">(Nowhere yet)</option>
                          {levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                        </select>
                      </label>
                      {s.leadsToName && !s.linkBack && <p className="muted small">No link back on {s.leadsToName} yet: draw one there so the way goes both ways.</p>}
                    </>
                  )}
                  <p className="actions">
                    {s.origin === "changed-here" && <button type="button" className="secondary small" onClick={() => onRevert(s)}>Revert to the world&apos;s</button>}
                    <button type="button" className="danger small" onClick={() => onRemove(s)}>Remove</button>
                  </p>
                </fieldset>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="muted">None yet.</p>}
      {pieces.length > 0 && <p className="actions"><button type="button" className="danger small" disabled={busy} onClick={onRemoveAll}>Remove all</button></p>}
    </section>
  );
}
