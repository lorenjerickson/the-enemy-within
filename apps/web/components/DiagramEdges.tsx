import { BaseEdge, getSmoothStepPath, useStore, type EdgeProps, type InternalNode, type ReactFlowState } from "@xyflow/react";
import { route, type Box, type Link } from "../lib/layout";

type Connection = {
  id: string; source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null;
};
export function measure(nodes: (InternalNode | undefined)[], edges: Connection[]) {
  const boxes: Box[] = [];
  const links: Link[] = [];
  const lookup = new Map<string, InternalNode>();
  for (const node of nodes) {
    if (!node?.measured.width || !node.measured.height) continue;
    const { id, measured: { width, height }, internals } = node;
    boxes.push({ id, width, height, ...internals.positionAbsolute });
    lookup.set(id, node);
  }
  function port(id: string, kind: "source" | "target", handle?: string | null) {
    const node: InternalNode | undefined = lookup.get(id);
    const h = node?.internals.handleBounds?.[kind]?.find((v) => v.id === handle);
    if (h) return { x: h.x + (kind === "source" ? h.width : 0), y: h.y + h.height / 2 };
  }
  for (const w of edges) {
    const from = port(w.source, "source", w.sourceHandle), to = port(w.target, "target", w.targetHandle);
    if (from && to) links.push({ id: w.id, source: w.source, target: w.target, from, to });
  }
  return { boxes, links };
}

// A measurement can replace an internal node without changing the public
// node array. Share a routing pass across edges and reuse it while panning.
type Routing = ReturnType<typeof measure> & { paths: ReturnType<typeof route> };
const snapshots = new WeakMap<ReactFlowState, Routing>();
const previous = new WeakMap<ReactFlowState["nodeLookup"], {
  nodes: InternalNode[]; edges: ReactFlowState["edges"]; routing: Routing;
}>();
export function routing(state: ReactFlowState) {
  const cached = snapshots.get(state);
  if (cached) return cached;
  const { nodeLookup, edges } = state;
  const old = previous.get(nodeLookup);
  if (old?.edges === edges && old.nodes.length === nodeLookup.size &&
      old.nodes.every((n) => n === nodeLookup.get(n.id))) {
    snapshots.set(state, old.routing);
    return old.routing;
  }
  const nodes = [...nodeLookup.values()];
  const graph = measure(nodes, edges);
  const next = { ...graph, paths: route(graph.boxes, graph.links) };
  previous.set(nodeLookup, { nodes, edges, routing: next });
  snapshots.set(state, next);
  return next;
}
function RoutedEdge(props: EdgeProps) {
  const { id, style, markerEnd, label, labelStyle, labelBgStyle } = props;
  const points = useStore((s) => routing(s).paths.get(id));
  // Manually overlapped cards can cover a port. Keep its wire selectable
  // while dragging, until the user separates the cards or runs Clean up.
  if (!points) {
    const [path, labelX, labelY] = getSmoothStepPath(props);
    return <BaseEdge {...{ id, path, labelX, labelY, style, markerEnd, label, labelStyle, labelBgStyle }} />;
  }
  let longest = 0, labelX = 0, labelY = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const length = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    if (length > longest) {
      longest = length;
      labelX = (a.x + b.x) / 2;
      labelY = (a.y + b.y) / 2;
    }
  }
  return <BaseEdge id={id} path={"M" + points.map((p) => p.x + "," + p.y).join(" L")}
    style={style} markerEnd={markerEnd} label={label} labelX={labelX} labelY={labelY}
    labelStyle={labelStyle} labelBgStyle={labelBgStyle} />;
}
export const edgeTypes = { routed: RoutedEdge };
