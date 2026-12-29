import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { ReactFlowInstance } from "@xyflow/react";
import { besideThese, FRESH } from "../lib/layout";
import { outlineOf, type OutlineLink, type OutlineNode, type OutlineRow } from "../lib/outline";

/** Where on the diagram a new node goes, beside those shown on it. */
export function spotBeside(flow: Pick<ReactFlowInstance, "getInternalNode" | "screenToFlowPosition">, pane: HTMLElement | null, nodes: readonly { id: string; position: { x: number; y: number } }[], chosen: string | undefined, narrowed: boolean, height?: number) {
  const boxes = nodes.map(({ id, position }) => { const m = flow.getInternalNode(id)?.measured; return { id, ...position, width: m?.width ?? FRESH.width, height: m?.height ?? FRESH.step }; });
  const r = narrowed ? undefined : pane?.getBoundingClientRect(), a = r && flow.screenToFlowPosition({ x: r.left, y: r.top }), b = r && flow.screenToFlowPosition({ x: r.right, y: r.bottom });
  return besideThese(boxes, chosen, a && b && { ...a, width: b.x - a.x, height: b.y - a.y }, height);
}

/** Moves the canvas only when the node isn't wholly on it. */
export function reveal(flow: Pick<ReactFlowInstance, "setCenter" | "getZoom" | "getInternalNode">, pane: HTMLElement | null, id: string) {
  const card = pane?.querySelector(`.react-flow__node[data-id="${CSS.escape(id)}"]`)?.getBoundingClientRect(), node = flow.getInternalNode(id);
  if (!pane || !card || !node) return;
  const area = pane.getBoundingClientRect();
  if (card.left >= area.left && card.right <= area.right && card.top >= area.top && card.bottom <= area.bottom) return;
  const { x, y } = node.internals.positionAbsolute, { width = 0, height = 0 } = node.measured, zoom = flow.getZoom();
  // One taller than the canvas is shown from its top.
  void flow.setCenter(x + width / 2, y + Math.min(height / 2, area.height / zoom / 2 - 16 / zoom), { zoom, duration: 240 });
}

/** The same for one just added, once it has a size. */
export function revealNew(flow: Parameters<typeof reveal>[0], pane: () => HTMLElement | null, id: string, stays: () => boolean, tries = 20) {
  setTimeout(() => {
    if (tries && !flow.getInternalNode(id)?.measured.width) return revealNew(flow, pane, id, stays, tries - 1);
    if (!stays()) reveal(flow, pane(), id);
  }, 60);
}

/** The diagram as a tree: what each node leads to, under it, once for every way there. */
export function DiagramOutline({ nodes, links, selected, select }: { nodes: OutlineNode[]; links: OutlineLink[]; selected?: string; select: (id: string) => void }) {
  const [query, search] = useState("");
  const [folds, setFolds] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [at, setAt] = useState("");
  const tree = useRef<HTMLDivElement>(null);
  const shape = JSON.stringify([nodes, links]);
  const outline = useMemo(() => outlineOf(nodes, links), [shape]);
  const { rows, more } = useMemo(() => outline(query, folds), [outline, query, folds]);
  const here = rows.find((r) => r.key === at) ?? rows.find((r) => r.id === selected) ?? rows[0];
  const fold = (r: OutlineRow, open: boolean) => setFolds(new Map(folds).set(r.key, open));
  function go(r?: OutlineRow) {
    if (!r) return;
    setAt(r.key);
    tree.current?.querySelectorAll<HTMLElement>("[role=treeitem]")[rows.indexOf(r)]?.focus();
  }
  function press(e: KeyboardEvent, r: OutlineRow, i: number) {
    switch (e.key) {
      case "ArrowDown": go(rows[i + 1]); break;
      case "ArrowUp": go(rows[i - 1]); break;
      case "Home": go(rows[0]); break;
      case "End": go(rows.at(-1)); break;
      case "ArrowRight": if (r.open) go(rows[i + 1]); else if (r.open === false) fold(r, true); break;
      case "ArrowLeft": if (r.open) fold(r, false); else go(rows.find((p) => p.key === r.parent)); break;
      case "Enter": case " ": select(r.id); break;
      default: return;
    }
    e.preventDefault();
  }
  return (
    <>
      <input aria-label="Search diagram" placeholder="Search diagram…" value={query} onChange={(e) => search(e.target.value)} />
      <small>On the canvas</small>
      {!rows.length && <p>{query ? "No matches." : "Nothing on the canvas yet."}</p>}
      <div className="sg-outline" role="tree" aria-label="Diagram outline" ref={tree}>
        {rows.map((r, i) => (
          <div key={r.key} role="treeitem" aria-level={r.depth + 1} aria-expanded={r.open} aria-selected={r.id === selected} tabIndex={r === here ? 0 : -1}
            style={{ paddingLeft: r.depth * 12 }} onClick={() => { setAt(r.key); select(r.id); }} onKeyDown={(e) => press(e, r, i)}>
            <span className="sg-twist" aria-hidden="true" onClick={(e) => { if (r.open === undefined) return; e.stopPropagation(); fold(r, !r.open); }}>{r.open === undefined ? "" : r.open ? "▾" : "▸"}</span>
            <span>
              {r.via && <span className="sg-via">{r.via} → </span>}{r.title}
              {r.repeats && <span className="sg-via" title="Already above on this path, so it isn’t opened again"> ↻ repeats</span>}
              {r.detail && <span className="sg-muted">{r.detail}</span>}
            </span>
          </div>
        ))}
      </div>
      {more && <p>Too many to list. Search for more of a name.</p>}
    </>
  );
}
