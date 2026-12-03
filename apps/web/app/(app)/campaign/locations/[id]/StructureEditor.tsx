"use client";

import { useEffect, useRef } from "react";
import type { MapStructure } from "@/lib/db/structures";
import { STRUCTURE_KINDS, STRUCTURE_LABELS, type StructureKind } from "@/lib/maps";
import NameInput from "./NameInput";

export interface StructureTool {
  kind: StructureKind;
  targetLevelId: number | null;
  /** Line ends snap to grid corners. Off for irregular maps; holding Alt while drawing does the opposite. */
  snap: boolean;
}

/** Structure layer editor: pick what to place, and list / delete what's placed. */
export default function StructureEditor({
  tool,
  onToolChange,
  portrait,
  gridless,
  levels,
  pieces,
  wallsShown,
  onWallsShownChange,
  selectedId,
  onSelect,
  onDelete,
  onRemoveAll,
  onToggleDoor,
  onRenameDoor,
  onLockDoor,
  onLockDc,
}: {
  tool: StructureTool;
  onToolChange: (tool: StructureTool) => void;
  portrait: boolean; // side-on map: offers stairs
  gridless: boolean; // no grid to snap to
  levels: { id: number; name: string }[]; // other levels a staircase can lead to
  pieces: MapStructure[];
  wallsShown: boolean;
  onWallsShownChange: (shown: boolean) => void;
  selectedId: number | null;
  onSelect: (id: number) => void;
  onDelete: (id: number) => void;
  onRemoveAll: () => void;
  onToggleDoor: (id: number, open: boolean) => void;
  onRenameDoor: (id: number, name: string) => void;
  onLockDoor: (id: number, locked: boolean) => void;
  onLockDc: (id: number, dc: number) => void;
}) {
  // A piece selected on the map scrolls into view in the list.
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    // Only the list scrolls (scrollIntoView would scroll the page too, moving the map from under the pointer).
    const ul = list.current, li = ul?.querySelector<HTMLElement>(`[data-structure="${selectedId}"]`)?.closest("li");
    if (!ul || !li) return;
    if (li.offsetTop < ul.scrollTop) ul.scrollTop = li.offsetTop;
    else if (li.offsetTop + li.offsetHeight > ul.scrollTop + ul.clientHeight) ul.scrollTop = li.offsetTop + li.offsetHeight - ul.clientHeight;
  }, [selectedId]);
  return (
    <div className="space-y-3">
      <label className="label cursor-pointer gap-2 text-sm" title="Players never see wall lines. Hidden walls still block.">
        <input type="checkbox" className="toggle toggle-sm" aria-label="Show wall lines" checked={wallsShown} onChange={(e) => onWallsShownChange(e.target.checked)} />
        Show wall lines <span className="text-xs opacity-60">(GM only; hidden walls are still walls)</span>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <div className="join">
          {STRUCTURE_KINDS.filter((k) => portrait || k !== "stairs").map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={tool.kind === k}
              className={`btn btn-sm join-item ${tool.kind === k ? "btn-primary" : ""}`}
              onClick={() => onToolChange({ ...tool, kind: k })}
            >
              {STRUCTURE_LABELS[k]}
            </button>
          ))}
        </div>
        {tool.kind !== "staircase" && !gridless && (
          <label className="label cursor-pointer gap-2 text-sm">
            <input type="checkbox" className="toggle toggle-sm" checked={tool.snap} onChange={(e) => onToolChange({ ...tool, snap: e.target.checked })} />
            Snap to grid
          </label>
        )}
        {tool.kind === "staircase" && (
          <select
            aria-label="Leads to"
            value={tool.targetLevelId ?? ""}
            onChange={(e) => onToolChange({ ...tool, targetLevelId: Number(e.target.value) || null })}
            className="select select-sm w-44"
          >
            <option value="">Leads to level…</option>
            {levels.map((l) => (
              <option key={l.id} value={l.id}>{l.name}</option>
            ))}
          </select>
        )}
      </div>
      <p className="text-xs opacity-60">
        {tool.kind === "staircase"
          ? levels.length === 0
            ? "Add another level first — a level link leads from this level to another."
            : `Drag out the area a level link covers (stairs to the chosen level); a click places one ${gridless ? "token-sized square" : "cell"}.`
          : tool.kind === "stairs"
            ? "Drag from the top step to the bottom step of a flight. Tokens stand on it part way down."
            : tool.snap && !gridless
              ? `Click and drag between grid corners to draw a ${tool.kind}.`
              : `Click and drag anywhere to draw a ${tool.kind}; ends near another piece's end join it.`}{" "}
        {!gridless && `Hold Alt while drawing to ${tool.snap ? "draw off the grid" : "snap to the grid"}. `}
        Hold Shift to keep a line straight across or up and down.{" "}
        Walls and closed doors block light.{portrait && " Horizontal walls, windows and closed doors are floors."}
      </p>

      <div className="space-y-1">
        <div className="flex items-center justify-between text-sm font-semibold">
          Placed structure
          {pieces.length > 0 && (
            <button type="button" className="btn btn-ghost btn-xs text-error" data-remove-all onClick={() => confirm(`Remove all ${pieces.length} structures on this level? This can't be undone.`) && onRemoveAll()}>
              Remove all
            </button>
          )}
        </div>
        {pieces.length === 0 ? (
          <p className="text-xs opacity-60">None yet.</p>
        ) : (
          <ul ref={list} className="relative max-h-48 overflow-y-auto rounded-box bg-base-100 text-sm">
            {pieces.map((s) => (
              <li key={s.id} className={`flex items-center gap-2 px-2 py-1 ${s.id === selectedId ? "bg-primary/20" : ""}`}>
                <button type="button" data-structure={s.id} onClick={() => onSelect(s.id)} className="flex flex-1 items-center gap-2 text-left">
                  <span>{STRUCTURE_LABELS[s.kind]}{s.kind === "door" && (s.locked ? " (locked)" : s.open ? " (open)" : " (closed)")}</span>
                  <span className="text-xs opacity-60">
                    {s.kind === "staircase"
                      ? `${s.x1 === s.x2 && s.y1 === s.y2 ? `cell ${s.x1}, ${s.y1}` : `(${s.x1}, ${s.y1}) – (${s.x2 + 1}, ${s.y2 + 1})`} → ${s.target_name ?? "(missing level)"}`
                      : `(${+s.x1.toFixed(2)}, ${+s.y1.toFixed(2)}) – (${+s.x2.toFixed(2)}, ${+s.y2.toFixed(2)})`}
                  </span>
                </button>
                {s.kind === "door" && <NameInput label="Door name" value={s.name ?? `Door ${s.id}`} onRename={(name) => onRenameDoor(s.id, name)} />}
                {s.kind === "door" && (
                  <button type="button" className="btn btn-xs" disabled={!!s.locked} title={s.locked ? "Unlock it first" : undefined} onClick={() => onToggleDoor(s.id, !s.open)}>
                    {s.open ? "Close" : "Open"}
                  </button>
                )}
                {s.kind === "door" && (
                  <button type="button" className={`btn btn-xs ${s.locked ? "btn-warning" : ""}`} data-lock={s.id} onClick={() => onLockDoor(s.id, !s.locked)}>
                    {s.locked ? "Unlock" : "Lock"}
                  </button>
                )}
                {s.kind === "door" && !!s.locked && (
                  <label className="flex items-center gap-1 text-xs" title="What a pick lock roll must reach">
                    DC
                    <input type="number" min="1" max="40" aria-label="Lock DC" defaultValue={s.lock_dc} onBlur={(e) => Number(e.target.value) > 0 && Number(e.target.value) !== s.lock_dc && onLockDc(s.id, Number(e.target.value))} className="input input-xs w-14" />
                  </label>
                )}
                {s.id === selectedId && (
                  <button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => onDelete(s.id)}>
                    Delete
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
