import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { getViewportForBounds, useReactFlow, type NodeChange, type Viewport } from "@xyflow/react";
import { around, gatherAround, makeRoom, pack, type Point } from "../lib/layout";
import { connectedTo, follow, track } from "../lib/only-connected";
import { measure } from "./DiagramEdges";

type Wires = Parameters<typeof measure>[1];
/** Narrows a canvas to the chosen node and what's connected to it, brought together to fit the screen. Only how it's shown:
 *  where things are in the diagram isn't touched, and it's all as it was when this is off. `less` names what's hidden of the nodes
 *  themselves, if anything: then they're brought together as they are, all of them unless it's narrowed too. `every` wire there is says
 *  what's connected, whatever is hidden: what points to the chosen one shows as surely as what it points to. */
export function useOnlyConnected<W extends Wires[number]>({ view, pane, nodes, wires, every = wires, chosen, less = "", height }: { view: string; pane: RefObject<HTMLElement | null>; nodes: readonly { id: string; position: Point }[]; wires: readonly W[]; every?: readonly W[]; chosen?: string; less?: string; height?: (id: string) => number | undefined }) {
  const flow = useReactFlow();
  const [on, turn] = useState(false), [was, setTrack] = useState(track), [spots, put] = useState<ReadonlyMap<string, Point>>(new Map());
  const ids = nodes.map((n) => n.id), now = follow(was, view, ids, chosen);
  if (now !== was) setTrack(now);
  const near = on ? connectedTo(now.at, ids, every, now.added) : undefined, shown = near ?? (less ? { ids, wires } : undefined), active = !!shown;
  const latest = useRef({ view, active, shown, near }), quiet = useRef<string>(undefined);
  useLayoutEffect(() => { latest.current = { view, active, shown, near }; });
  const fit = () => void flow.fitView({ padding: 0.05, maxZoom: 1, duration: 240 });

  useLayoutEffect(() => {
    if (!active) return;
    // The view to go back to, unless this canvas was never seen without this.
    const home: { view: string; viewport?: Viewport } = { view, viewport: quiet.current === view ? flow.getViewport() : undefined };
    return () => {
      put(new Map());
      if (latest.current.view === home.view && home.viewport) void flow.setViewport(home.viewport);
      else setTimeout(fit, 90);
    };
  }, [active]);
  useLayoutEffect(() => { if (!active) quiet.current = view; }, [active, view]);

  // Brought together once what's shown has a size, each time that's something else.
  const what = shown ? JSON.stringify([view, near && now.at, shown.ids, less]) : "";
  useEffect(() => {
    if (!what) return;
    let timer = setTimeout(gather, 60), tries = 20;
    function gather() {
      const { shown, near } = latest.current, { ids, wires } = shown!, { width, height } = pane.current!.getBoundingClientRect();
      // What the canvas knows of a node can be from before it changed: its own size is the one on the page.
      const real = new Map([...pane.current!.querySelectorAll<HTMLElement>(".react-flow__node")].map((e) => [e.dataset.id, e.offsetHeight]));
      const { boxes, links } = measure(ids.map((id) => flow.getInternalNode(id)), [...wires]);
      if ((boxes.length < ids.length || boxes.some((b) => Math.abs(b.height - (real.get(b.id) ?? 0)) > 1) || links.length < wires.length) && tries--) { timer = setTimeout(gather, 60); return; }
      const placed = near ? gatherAround(now.at!, boxes, links, { width, height }) : pack(boxes, links, { width, height });
      put(new Map(placed.map(({ id, x, y }) => [id, { x, y }])));
      void flow.setViewport(getViewportForBounds(around(placed), width, height, 0.1, 1, 0.05), { duration: 240 });
    }
    return () => clearTimeout(timer);
  }, [what]);

  const visible = shown && new Set(shown.ids);
  // A node that opens up never covers the next, except the chosen one, which lies over what's below it: what's clicked next has to stay where it is.
  const placed = less && height ? makeRoom(spots, (id) => (id === chosen ? 0 : height(id))) : spots;
  return {
    on, active, can: on || (!!chosen && ids.includes(chosen)),
    toggle() { setTrack({ ...now, added: [], at: on ? now.at : chosen }); turn(!on); },
    off: () => turn(false),
    /** The node it's narrowed to, if it is. */
    at: near ? now.at! : "",
    isActive: () => latest.current.active,
    isNarrowed: () => !!latest.current.near,
    shows: (id: string) => !visible || visible.has(id),
    wires: shown?.wires ?? wires,
    /** Where a node is drawn. One that has no place yet isn't seen until it does. */
    place: (n: { id: string; position: Point }) => (!active ? { position: n.position } : placed.has(n.id) ? { position: placed.get(n.id)! } : { position: n.position, style: { opacity: 0 } }),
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
