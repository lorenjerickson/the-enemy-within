import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { useReactFlow, type NodeChange, type Viewport } from "@xyflow/react";
import { gatherAround, type Point } from "../lib/layout";
import { connectedTo, follow, track } from "../lib/only-connected";
import { measure } from "./DiagramEdges";

type Wires = Parameters<typeof measure>[1];
/** Narrows a canvas to the chosen node and what's connected to it, brought together to fit the screen. Only how it's shown:
 *  where things are in the diagram isn't touched, and it's all as it was when this is off. */
export function useOnlyConnected<W extends Wires[number]>({ view, pane, nodes, wires, chosen }: { view: string; pane: RefObject<HTMLElement | null>; nodes: readonly { id: string; position: Point }[]; wires: readonly W[]; chosen?: string }) {
  const flow = useReactFlow();
  const [on, turn] = useState(false), [was, setTrack] = useState(track), [spots, put] = useState<ReadonlyMap<string, Point>>(new Map());
  const ids = nodes.map((n) => n.id), now = follow(was, view, ids, chosen);
  if (now !== was) setTrack(now);
  const shown = on ? connectedTo(now.at, ids, wires, now.added) : undefined, active = !!shown;
  const latest = useRef({ view, active, shown });
  useLayoutEffect(() => { latest.current = { view, active, shown }; });
  const fit = () => void flow.fitView({ padding: 0.05, maxZoom: 1, duration: 240 });

  useLayoutEffect(() => {
    if (!active) return;
    const home: { view: string; viewport: Viewport } = { view, viewport: flow.getViewport() };
    return () => {
      put(new Map());
      if (latest.current.view === home.view) void flow.setViewport(home.viewport);
      else setTimeout(fit, 90);
    };
  }, [active]);

  // Brought together once what's shown has a size, each time that's something else.
  const what = shown ? JSON.stringify([view, now.at, shown.ids]) : "";
  useEffect(() => {
    if (!what) return;
    let timer = setTimeout(gather, 60), tries = 20;
    function gather() {
      const { ids, wires } = latest.current.shown!, { width, height } = pane.current!.getBoundingClientRect();
      const { boxes, links } = measure(ids.map((id) => flow.getInternalNode(id)), [...wires]);
      if ((boxes.length < ids.length || links.length < wires.length) && tries--) { timer = setTimeout(gather, 60); return; }
      put(new Map(gatherAround(now.at!, boxes, links, { width, height }).map(({ id, x, y }) => [id, { x, y }])));
      timer = setTimeout(fit, 40);
    }
    return () => clearTimeout(timer);
  }, [what]);

  const visible = shown && new Set(shown.ids);
  return {
    on, active, can: on || (!!chosen && ids.includes(chosen)),
    toggle() { setTrack({ ...now, added: [], at: on ? now.at : chosen }); turn(!on); },
    off: () => turn(false),
    isActive: () => latest.current.active,
    shows: (id: string) => !visible || visible.has(id),
    wires: shown?.wires ?? wires,
    /** Where a node is drawn. One that has no place yet isn't seen until it does. */
    place: (n: { id: string; position: Point }) => (!active ? { position: n.position } : spots.has(n.id) ? { position: spots.get(n.id)! } : { position: n.position, style: { opacity: 0 } }),
    /** A drag moves it here only. */
    moved(changes: NodeChange[]) {
      const to = changes.flatMap((c) => (c.type === "position" && c.position ? [[c.id, c.position] as const] : []));
      if (to.length) put((m) => new Map([...m, ...to]));
    },
    /** Where on the diagram a place on the screen is: as far from the node this is narrowed to as it looks. */
    spotAt(client: Point): Point {
      const p = flow.screenToFlowPosition(client), here = active && spots.get(now.at!), real = nodes.find((n) => n.id === now.at)?.position;
      return here && real ? { x: Math.round(p.x - here.x + real.x), y: Math.round(p.y - here.y + real.y) } : p;
    },
  };
}

/** In the header, beside the search. Shift+Cmd+K or Shift+Ctrl+K does the same. */
export function OnlyConnected({ only: { on, can, toggle } }: { only: Pick<ReturnType<typeof useOnlyConnected>, "on" | "can" | "toggle"> }) {
  const press = useRef(() => {});
  useLayoutEffect(() => { press.current = () => { if (can) toggle(); }; });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "k" || !(e.metaKey || e.ctrlKey) || !e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) press.current();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return <button type="button" className="sg-only" aria-pressed={on} disabled={!can} aria-keyshortcuts="Meta+Shift+K Control+Shift+K" onClick={toggle}
    title={can ? "Show only the selected node and what’s connected to it (⇧⌘K)" : "Select a node first"}>Only connected</button>;
}
