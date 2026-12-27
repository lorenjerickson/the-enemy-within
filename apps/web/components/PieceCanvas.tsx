import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Background, Handle, MarkerType, Position, ReactFlow, ReactFlowProvider, useNodesInitialized, useReactFlow, useUpdateNodeInternals, type Connection, type Dimensions, type Node, type NodeProps } from "@xyflow/react";
import type { ConditionDraft, ConditionResult, ConditionView, FilterDraft, FilterResult, FilterView, FormulaDraft, FormulaView, SystemView } from "@wanderlust/contracts";
import { canBe, graphProblems, isWire, pathAt, portsOf, say, titleOf, typeOf } from "@wanderlust/engine/system/condition-graph";
import { removeCondition, removeFilter, removeFormula, saveCondition, saveFilter, saveFormula, tryCondition, tryFilter } from "../app/condition-actions";
import { addCase, addNode, change, choicesFor, connect, contextFor, draftOf, inputId, letGo, loopsOf, offers, OP_NAMES, PLURAL, removeCase, removeInput, removeNode, setCases, setIn, settled, shownNode, wiresOf,
  type Context, type Graph, type GraphNode, type Kind, type Lit, type Offer, type Shown } from "../lib/condition-graph";
import { hasDice } from "@wanderlust/engine/dice";
import { arrange, route } from "../lib/layout";
import { updateMeasurements } from "../lib/node-measurements";
import { AmountInput } from "./AmountInput";
import { ConstantValue } from "./ConstantValue";
import type { Diagram } from "@wanderlust/contracts/diagram";
import type { Place } from "../lib/find";
import { CanvasSearch } from "./CanvasSearch";
import { CanvasControls } from "./CanvasControls";
import { ConditionRows } from "./ConditionLibrary";
import { edgeTypes, measure } from "./DiagramEdges";
import { DiagramOutline, reveal } from "./DiagramOutline";
import { LoopBoundary } from "./LoopBoundary";
import { PieceExamples } from "./PieceExamples";
import { BackTo, outlineTab, StudioSidebar } from "./StudioSidebar";

const mime = "application/x-wanderlust-graph-node";
type Drawn = Node<{ shown: Shown; failing: boolean; /** What's set on the node itself. */ own?: ReactNode; inputs?: { rename: (id: string, name: string) => void; remove?: (id: string) => void } }>;
type Piece = ConditionView | FilterView | FormulaView;
type Example = (ConditionDraft | FilterDraft)["examples"][number];
type Drawing = { name: string; inputs: ConditionDraft["inputs"]; graph: Graph; examples: Example[] };
export type CanvasProps = { kind: Kind; system: SystemView; revision: number; piece?: Piece; placed: boolean; close: () => void; saved: (revision: number, name?: string) => void; place: (p: Piece) => void;
  /** The diagram underneath, to find its nodes too; the node to start at; and how to get to one found elsewhere. */
  doc: Diagram; start?: string; goTo: (place: Place) => void };
const WORDS = {
  condition: { title: "Condition", example: "Is bloodied", result: "The yes or no this condition gives. Every path to it has to end in one." },
  filter: { title: "Filter", example: "Enemies nearby", result: "What this filter gives: a list of matches, or the first match. Every path to it has to end in the same one." },
  formula: { title: "Formula", example: "Defense dice", result: "What this formula comes to: one result, of any type. Every path to it has to end in the same type." },
};

/** One node: its inputs on the left, with any value written on them, and what it gives on the right. */
function GraphCard({ id, data: { shown, failing, own, inputs: given }, selected }: NodeProps<Drawn>) {
  const update = useUpdateNodeInternals();
  useLayoutEffect(() => update(id), [update, id, shown]);
  const { title, detail, inputs, outputs, more } = shown;
  return (
    <div className={"sg-card" + (selected ? " chosen" : "") + (failing ? " sg-stuck" : "")}>
      <header><span>↳</span>{title}{detail && <div className="sg-detail">{detail}</div>}</header>
      {(inputs.length > 0 || more) && <section>
        <small>Inputs</small>
        {inputs.map((p) => (
          <div key={p.id} className="sg-row">
            <Handle type="target" position={Position.Left} id={p.id} />
            <b>{p.name}</b><span className={p.value !== undefined ? "sg-written" : ""}>{p.value ?? p.type}</span>
          </div>
        ))}
        {more && <div className="sg-row sg-slot"><Handle type="target" position={Position.Left} id={"in:" + inputs.length} />Connect another here</div>}
      </section>}
      {outputs.length > 0 && <section>
        <small>Outputs</small>
        {outputs.map((p) => <div key={p.id} className={"sg-row" + (given ? " sg-given" : "")}>
          {given ? <input className="nodrag" aria-label={"Name of input " + p.name} value={p.name} maxLength={30} onChange={(e) => given.rename(p.id, e.target.value)} /> : <b>{p.name}</b>}
          <span>{p.type}</span>
          {given?.remove && <button className="nodrag" aria-label={"Remove input " + p.name} onClick={() => given.remove!(p.id)}>×</button>}<Handle type="source" position={Position.Right} id={p.id} /></div>)}
      </section>}
      {id === "inputs" && !outputs.length && <section><i>No inputs yet</i></section>}
      {own}
    </div>
  );
}
const nodeTypes = { graph: GraphCard };

/** A condition, a filter or a formula on a canvas of its own: from its inputs, through the nodes it's composed of, to its result. */
export function PieceCanvas(props: CanvasProps) {
  return <ReactFlowProvider>{props.piece && !props.piece.graph ? <Undrawn {...props} piece={props.piece} /> : <Composer {...props} />}</ReactFlowProvider>;
}
/** The way here, as in the header underneath. */
const Path = ({ system }: { system: SystemView }) => <><a href="/systems">Systems</a> / <strong>{system.name}</strong> / </>;
/** Written by hand with something the canvas has no node for: it can be read, not changed. */
function Undrawn({ kind, system, piece, close, doc, goTo }: CanvasProps & { piece: Piece }) {
  return <div className="studio sg-composer" role="dialog" aria-label={piece.name}><nav><Path system={system} /><strong>{WORDS[kind].title} · {piece.name}</strong><CanvasSearch doc={doc} system={system} go={goTo} /></nav>
    <aside><BackTo list={PLURAL[kind]} go={close} /></aside><main style={{ padding: 24 }}><ConditionRows rows={piece.rows} /><p>This {kind} has parts that can’t be drawn yet, so it can’t be changed here.</p></main><aside /></div>;
}

function Composer({ kind, system, revision, piece, placed, close, saved, place, doc, start, goTo }: CanvasProps) {
  const words = WORDS[kind], platform = !!piece && "platform" in piece && piece.platform;
  const [first, setFirst] = useState(() => draftOf<Example>(piece) as Drawing);
  const [draft, setDraft] = useState(first);
  const undo = useRef<Drawing[]>([]), drag = useRef<Drawing | null>(null), dropped = useRef(0);
  const [chosen, choose] = useState<{ node?: string; wire?: string }>({ node: start ?? "inputs" });
  const [message, tell] = useState("");
  const [refused, refuse] = useState("");
  // Problems show once a save was refused, and go as each is fixed.
  const [checked, check] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asking, ask] = useState<"close" | "remove" | null>(null);
  // Where a search leads, once it's known what happens to unsaved changes here.
  const [next, goNext] = useState<Place | null>(null), leave = () => (next ? goTo(next) : close());
  function find(to: Place) {
    if ("piece" in to && to.piece === kind && to.id === piece?.id) { if (to.node) { choose({ node: to.node }); fit(to.node); } return; }
    if (!dirty) return goTo(to);
    goNext(to);
    ask("close");
  }
  const [query, search] = useState("");
  const [tab, setTab] = useState(0);
  const [measurements, setMeasurements] = useState(() => new Map<string, Dimensions>());
  const flow = useReactFlow(), ready = useNodesInitialized(), pane = useRef<HTMLElement>(null), heading = useRef<HTMLElement>(null);
  useEffect(() => heading.current?.focus(), []);

  const { graph, inputs } = draft;
  const cx = useMemo(() => contextFor(system.vocabulary, inputs, piece?.id, kind), [system.vocabulary, inputs, piece?.id, kind]);
  const problems = useMemo(() => graphProblems(graph, cx), [graph, cx]);
  const wires = useMemo(() => wiresOf(graph), [graph]), loops = useMemo(() => loopsOf(graph, cx), [graph, cx]);
  const shown = useMemo(() => graph.nodes.map((n) => shownNode(graph, n, cx)), [graph, cx]);
  // Most nodes give one thing, so the outline names a connection by the input it goes to; the first node's by which input it is.
  const flows = wires.map((w) => ({ source: w.source, target: w.target,
    label: w.sourceHandle === "out" ? shown.find((s) => s.id === w.target)?.inputs.find((i) => i.id === w.targetHandle)?.name : shown.find((s) => s.id === w.source)?.outputs.find((o) => o.id === w.sourceHandle)?.name }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(first);
  const node = graph.nodes.find((n) => n.id === chosen.node), wire = wires.find((w) => w.id === chosen.wire);
  // What uses it was built for the inputs it has.
  const users = [...(platform ? ["the platform"] : []), ...(piece?.usedBy ?? []), ...(placed ? ["this diagram"] : [])];
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = true; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function set(next: Partial<Drawing>) {
    undo.current = [...undo.current.slice(-39), draft];
    setDraft({ ...draft, ...next });
    tell(""); refuse("");
  }
  const draw = (g: Graph) => set({ graph: settled(g, cx) });
  /** The first node's inputs, a property to read and an enum's value are set where they're drawn. */
  function onNode(n: GraphNode): Pick<Drawn["data"], "own" | "inputs"> {
    if (n.kind === "read") return { own: <ReadProperty node={n} type={typeOf(graph, n.in[0], cx).type} cx={cx} change={(path) => draw(change(graph, n.id, (x) => ({ ...x, path })))} /> };
    if (n.kind === "select") {
      const wired = isWire(n.in[0]), all = typeOf(graph, { from: n.id }, cx).choices ?? [];
      return { own: <section className="sg-pick nodrag nopan nowheel"><select aria-label="Value" value={n.pick ?? ""} disabled={!wired} onChange={(e) => draw(change(graph, n.id, (x) => ({ ...x, pick: e.target.value || undefined })))}>
        <option value="">{wired ? "Choose a value…" : "Connect an enum first"}</option>
        {n.pick && !all.includes(n.pick) && <option value={n.pick}>{n.pick}</option>}
        {all.map((v) => <option key={v} value={v}>{v}</option>)}
      </select></section> };
    }
    if (n.kind === "isa") {
      const type = typeOf(graph, n.in[0], cx).type, all = canBe(type, cx);
      return { own: <section className="sg-pick nodrag nopan nowheel"><select aria-label="Entity" value={n.pick ?? ""} disabled={!all.length} onChange={(e) => draw(change(graph, n.id, (x) => ({ ...x, pick: e.target.value || undefined })))}>
        <option value="">{all.length ? "Choose an entity…" : isWire(n.in[0]) ? "This is only ever one entity" : "Connect something first"}</option>
        {n.pick && !all.includes(n.pick) && <option value={n.pick}>{cx.names[n.pick] ?? n.pick}</option>}
        {all.map((id) => <option key={id} value={id}>{cx.names[id] ?? id}</option>)}
      </select></section> };
    }
    if (n.kind === "compare") return { own: <section className="sg-pick nodrag nopan nowheel">
      {([0, 1] as const).map((i) => { const x = n.in[i]; return <Fragment key={i}>
        {i === 1 && <select aria-label="Test" value={n.op} onChange={(e) => draw(change(graph, n.id, (y) => ({ ...y, op: e.target.value as GraphNode["op"] })))}>{Object.entries(OP_NAMES).map(([op, words]) => <option key={op} value={op}>{words}</option>)}</select>}
        {!isWire(x) && <LitEditor label={i ? "second" : "first"} type="any" choices={choicesFor(graph, n, i, cx)} value={x && "value" in x ? x.value : undefined} change={(v) => draw(setIn(graph, n.id, i, v === undefined ? { open: true } : { value: v }))} />}
      </Fragment>; })}
    </section> };
    if (n.kind === "constant") return { own: <section className="sg-pick nodrag nopan nowheel"><ConstantValue kind={n.words ? "text" : typeof n.value === "boolean" ? "yesno" : "amount"} value={n.value as number | string | boolean} change={(kind, value) => draw(change(graph, n.id, (x) => ({ ...x, value, words: kind === "text" || undefined })))} /></section> };
    if (n.kind === "else") return isWire(n.in[1]) ? {} : { own: <section className="sg-pick nodrag nopan nowheel"><LitEditor label="default" type="any" choices={choicesFor(graph, n, 1, cx)} value={n.in[1] && "value" in n.in[1] ? n.in[1].value : undefined} change={(v) => draw(setIn(graph, n.id, 1, v === undefined ? { open: true } : { value: v }))} /></section> };
    if (n.kind === "branch") return { own: <Answers graph={graph} node={n} cx={cx} draw={draw} /> };
    if (n.kind === "cases" && !n.list) return { own: <section className="sg-pick nodrag nopan nowheel">
      {n.in.length > 2 && n.in.slice(1).map((_, i) => <button key={i} aria-label={"Remove case " + (i + 1)} onClick={() => draw(removeCase(graph, n.id, i))}>× case {i + 1}</button>)}
      {n.in.length < 21 && <button onClick={() => draw(addCase(graph, n.id))}>＋ Add a case</button>}
    </section> };
    if (n.kind !== "inputs") return {};
    return {
      inputs: { rename: (id, name) => set({ inputs: inputs.map((x) => (x.id === id ? { ...x, name } : x)) }), ...(users.length ? {} : { remove: (id: string) => set({ inputs: inputs.filter((x) => x.id !== id), graph: removeInput(graph, id) }) }) },
      ...(users.length ? {} : { own: <AddInput types={system.vocabulary.types} add={(name, type) => set({ inputs: [...inputs, { id: inputId(name, inputs.map((x) => x.id)), name, type }] })} /> }),
    };
  }
  const fit = (id?: string) => setTimeout(() => void flow.fitView({ padding: id ? 0.16 : 0.05, maxZoom: 1, duration: 240, ...(id ? { nodes: [{ id }] } : {}) }), 90);
  function arranged(g: Graph): Graph | null {
    const { boxes, links } = measure(g.nodes.map((n) => flow.getInternalNode(n.id)), wires);
    if (boxes.length !== g.nodes.length || links.length !== wires.length) return null;
    const at = new Map(arrange(boxes, links, loops).map((b) => [b.id, b]));
    if (route([...at.values()], links).size !== links.length) return null;
    return { nodes: g.nodes.map((n) => ({ ...n, x: Math.round(at.get(n.id)!.x), y: Math.round(at.get(n.id)!.y) })) };
  }
  function cleanUp() {
    const next = arranged(graph);
    if (!next) return tell("Could not find a clear path for every connection. Layout unchanged.");
    draw(next);
    fit();
  }
  // One that was never drawn before has no places yet: it's arranged once its nodes have a size.
  const opened = useRef(false);
  useEffect(() => {
    if (!ready || opened.current) return;
    opened.current = true;
    if (graph.nodes.every((n) => !n.x && !n.y)) {
      const next = arranged(graph);
      if (next) { setFirst({ ...first, graph: next }); setDraft({ ...draft, graph: next }); }
    }
    fit(start);
  });

  function add(o: Offer, at?: { x: number; y: number }) {
    const box = pane.current!.getBoundingClientRect(), step = (dropped.current++ % 6) * 36;
    const made = addNode(graph, o, at ?? flow.screenToFlowPosition({ x: box.left + box.width / 2 - 146 + step, y: box.top + box.height / 2 - 80 + step }));
    draw(made.graph);
    choose({ node: made.id });
  }
  function join({ source, sourceHandle, target, targetHandle }: Connection) {
    const r = connect(graph, cx, source, sourceHandle ?? "out", target, Number(targetHandle?.slice(3)));
    if ("problem" in r) return tell(r.problem);
    draw(r.graph);
    choose({ node: target });
  }
  async function run(work: () => Promise<{ revision?: number; error?: string }>, name?: string) {
    setBusy(true);
    try {
      const r = await work();
      if (r.revision) saved(r.revision, name);
      else refuse(r.error ?? "That wasn't saved. Your changes are still here.");
    } catch {
      refuse("That wasn't saved. Check the connection and try again. Your changes are still here.");
    } finally {
      setBusy(false);
    }
  }
  function save() {
    check(true);
    if (problems.length) { choose({ node: problems[0]!.node }); fit(problems[0]!.node); return tell(problems[0]!.text); }
    if (!draft.name.trim()) return refuse(`A ${kind} needs a name.`);
    void run(() => (kind === "formula" ? saveFormula(system.id, draft as FormulaDraft, revision, piece?.id) : kind === "filter" ? saveFilter(system.id, draft as FilterDraft, revision, piece?.id) : saveCondition(system.id, draft as ConditionDraft, revision, piece?.id)), draft.name.trim());
  }
  const title = piece?.name ?? "New " + kind, stuck = new Set(checked ? problems.map((p) => p.node) : []);
  const shape = JSON.stringify([{ nodes: graph.nodes.map(({ x: _x, y: _y, ...n }) => n) }, inputs]);
  const back = <>
    <BackTo list={PLURAL[kind]} go={() => { goNext(null); if (dirty) ask("close"); else close(); }} />
    {asking === "close" && <div role="group" aria-label="Unsaved changes" className="sg-leaving"><p role="alert">Leave without saving your changes?</p><button onClick={leave}>Discard changes</button><button onClick={() => ask(null)}>Keep editing</button></div>}
  </>;
  return (
    <div className="studio sg-composer" role="dialog" aria-label={words.title + ": " + title}>
      <nav>
        <Path system={system} />
        <strong ref={heading} tabIndex={-1}>{words.title} · {title}</strong>
        {piece && <button disabled={dirty} title={dirty ? "Save it first" : undefined} onClick={() => place(piece)}>Place on rule canvas</button>}
        <CanvasSearch doc={doc} system={system} go={find} />
        <span style={{ marginLeft: "auto" }}>{dirty ? "Unsaved" : ""}</span>
        <button disabled={!undo.current.length} onClick={() => { setDraft(undo.current.pop()!); tell(""); }}>↶ Undo</button>
        <button className="sg-primary" disabled={busy || !dirty} onClick={save}>{busy ? "Saving…" : "Save " + kind}</button>
      </nav>
      <StudioSidebar name={words.title + " design"} active={tab} setActive={setTab} back={[back, back]} tabs={[{ label: words.title + " nodes", path: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z" }, outlineTab]}>
        <>
        <input aria-label="Search nodes" placeholder="Search nodes…" value={query} onChange={(e) => search(e.target.value)} />
        <p>Drag one onto the canvas, or press it to add it.</p>
        {offers(system.vocabulary, piece?.id, query).map(([group, list]) => (
          <div key={group}>
            <small>{group}</small>
            {list.map((o) => (
              <div key={o.key} className="sg-definition sg-node">
                <button draggable onDragStart={(e) => { e.dataTransfer.setData(mime, o.key); e.dataTransfer.effectAllowed = "copy"; }} onClick={() => add(o)}>
                  {o.label}<span className="sg-muted">{o.hint}</span>
                </button>
              </div>
            ))}
          </div>
        ))}
        </>
        <DiagramOutline nodes={shown} links={flows} selected={chosen.node} select={(id) => { choose({ node: id }); reveal(flow, pane.current, id); }} />
      </StudioSidebar>
      <main ref={pane}
        onDragOver={(e) => { if (e.dataTransfer.types.includes(mime)) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } }}
        onDrop={(e) => {
          const key = e.dataTransfer.getData(mime), o = offers(system.vocabulary, piece?.id).flatMap(([, l]) => l).find((x) => x.key === key);
          if (!o) return;
          e.preventDefault();
          add(o, flow.screenToFlowPosition({ x: e.clientX, y: e.clientY }));
        }}>
        <ReactFlow nodeTypes={nodeTypes} edgeTypes={edgeTypes}
          nodes={graph.nodes.map((n, i): Drawn => ({ id: n.id, type: "graph", position: { x: n.x, y: n.y }, measured: measurements.get(n.id), selected: n.id === chosen.node, data: { shown: shown[i]!, failing: stuck.has(n.id), ...onNode(n) } }))}
          edges={wires.map((w) => { const color = w.id === chosen.wire ? "#e9a23b" : "#c7a4f6"; return { ...w, type: "routed", selected: w.id === chosen.wire, style: { stroke: color, strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color } }; })}
          onNodeClick={(_, n) => choose({ node: n.id })} onEdgeClick={(_, e) => choose({ wire: e.id })} onPaneClick={() => choose({})} onConnect={join}
          onNodeDragStart={() => { drag.current = draft; }}
          onNodesChange={(changes) => {
            setMeasurements((was) => updateMeasurements(was, changes));
            const moved = new Map(changes.flatMap((c) => (c.type === "position" && c.position ? [[c.id, c.position] as const] : [])));
            if (moved.size) setDraft((d) => ({ ...d, graph: { nodes: d.graph.nodes.map((n) => { const p = moved.get(n.id); return p ? { ...n, x: Math.round(p.x), y: Math.round(p.y) } : n; }) } }));
          }}
          onNodeDragStop={() => { if (drag.current) undo.current = [...undo.current.slice(-39), drag.current]; drag.current = null; }}
          minZoom={0.1} maxZoom={2} deleteKeyCode={null} colorMode="dark">
          {loops.length > 0 && <LoopBoundary scopes={loops} />}
          <Background color="#364251" gap={20} />
          <CanvasControls cleanUp={cleanUp} />
        </ReactFlow>
        {message && <button className="sg-notice" role="status" onClick={() => tell("")}>{message} ×</button>}
      </main>
      <aside aria-label={words.title + " details"} className="sg-details">
        <label>Name<input value={draft.name} maxLength={100} placeholder={words.example} onChange={(e) => set({ name: e.target.value })} /></label>
        {refused && <p role="alert" className="sg-problem">{refused}</p>}
        {checked && problems.length > 0 && <><small>To finish</small>{problems.map((p, i) => <button key={i} className="sg-problem" onClick={() => { choose({ node: p.node }); fit(p.node); }}>{p.text}</button>)}</>}
        {wire && <><small>Connection</small><button onClick={() => { draw(letGo(graph, wire.target, Number(wire.targetHandle.slice(3)))); choose({}); }}>Disconnect</button></>}
        {node && <><small>{titleOf(node, cx)}</small>
          {node.kind === "inputs" ? <p>What this {kind} needs. Its block on a rule’s canvas has these inputs.{users.length > 0 && ` Used by ${users.join("; ")}, so inputs can be renamed but not added or removed.`}</p> : node.kind === "result" ? <p>{words.result}</p> : <NodeSettings key={node.id} graph={graph} node={node} cx={cx} draw={draw} />}
          {!["inputs", "result"].includes(node.kind) && <button className="sg-delete" onClick={() => { draw(removeNode(graph, node.id)); choose({}); }}>Remove node</button>}
        </>}
        {!node && !wire && <p>Drag from an output to an input to connect them. Choose a node to write a value on an input.</p>}
        {kind === "formula" ? null : inputs.some((i) => i.type === "any") ? <><small>Examples</small><p>Examples aren’t available for this {kind} yet.</p></> : (
          <Examples kind={kind} system={system} id={piece?.id} draft={draft} finished={!problems.length} shape={shape} results={(piece?.examples as { result: ConditionResult | FilterResult }[] | undefined)?.map((e) => e.result) ?? []} change={(examples) => set({ examples })} />
        )}
        {piece && <><small>Used by</small><p>{users.length ? users.join("; ") + "." : "Nothing yet."}</p>
          {asking === "remove" ? <><p>Remove {piece.name} from the system?</p><button className="sg-delete" onClick={() => void run(() => ({ condition: removeCondition, filter: removeFilter, formula: removeFormula })[kind](system.id, piece.id, revision))}>Remove</button><button onClick={() => ask(null)}>Keep it</button></>
            : <button className="sg-delete" onClick={() => (users.length ? refuse(`${piece.name} is used by ${users.join("; ")}, so it can't be removed.`) : ask("remove"))}>Remove {kind}</button>}</>}
      </aside>
    </div>
  );
}

/** What's so, and what it should answer: yes or no for a condition, who's kept for a filter. */
function Examples({ kind, system, id, draft, finished, shape, results, change }: { kind: Kind; system: SystemView; id?: string; draft: Drawing; finished: boolean; shape: string; results: (ConditionResult | FilterResult)[]; change: (e: Example[]) => void }) {
  const unfinished = { error: "Finish the graph to try this." }, sent = { ...draft, examples: [], name: draft.name.trim() || "New " + kind }, at = id ? { id } : {};
  return kind === "filter" ? (
    <PieceExamples<FilterDraft["examples"][number], FilterResult> examples={draft.examples as FilterDraft["examples"]} test={shape} results={results as FilterResult[]} fresh={{ keep: [] }} change={change}
      attempt={async ({ facts, keep }) => (finished ? tryFilter(system.id, { ...at, filter: sent, facts, keep }) : unfinished)}
      after={(e, to, r) => r.items.length > 0 && <fieldset><legend>Who should be kept?</legend>{r.items.map((i) => (
        <label key={i.key}><input type="checkbox" checked={e.keep.includes(i.key)} onChange={(x) => to({ ...e, keep: x.target.checked ? [...e.keep, i.key] : e.keep.filter((k) => k !== i.key) })} /> {i.words}</label>
      ))}</fieldset>}
      says={(r) => "it keeps " + (r.items.filter((i) => r.got!.includes(i.key)).map((i) => i.words).join(", ") || "nothing")} />
  ) : (
    <PieceExamples<ConditionDraft["examples"][number], ConditionResult> examples={draft.examples as ConditionDraft["examples"]} test={shape} results={results as ConditionResult[]} fresh={{ expect: true }} change={change}
      attempt={async ({ facts, expect }) => (finished ? tryCondition(system.id, { ...at, condition: sent, facts, expect }) : unfinished)}
      expected={(e, to) => (
        <select aria-label={"Expected answer for " + e.name} value={String(e.expect)} onChange={(x) => to({ ...e, expect: x.target.value === "true" })}>
          <option value="true">Expect yes</option><option value="false">Expect no</option>
        </select>
      )} says={(r) => "the answer is " + (r.got ? "yes" : "no")} />
  );
}

/** On the Inputs node itself: a name, and what it is. */
function AddInput({ types, add }: { types: { id: string; label: string }[]; add: (name: string, type: string) => void }) {
  const [name, setName] = useState(""), [type, setType] = useState("");
  const ready = !!name.trim() && !!type;
  const go = () => { if (ready) { add(name.trim(), type); setName(""); setType(""); } };
  return (
    <section className="sg-add nodrag nopan nowheel">
      <input aria-label="New input name" value={name} maxLength={30} placeholder="Add an input…" onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") go(); }} />
      <select aria-label="New input type" value={type} onChange={(e) => setType(e.target.value)}><option value="">Type…</option>{types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select>
      <button disabled={!ready} onClick={go}>Add</button>
    </section>
  );
}

/** On the Read property node: which of the wired thing's fields. One whose fields aren't known has its property named. */
function ReadProperty({ node: n, type, cx, change }: { node: GraphNode; type: string; cx: Context; change: (path: string[]) => void }) {
  const of = cx.paths[type] ?? [], path = n.path?.join(".") ?? "", split = (v: string) => v.split(".").filter(Boolean);
  return (
    <section className="sg-pick nodrag nopan nowheel">
      {of.length || !isWire(n.in[0]) ? (
        <select aria-label="Property" value={path} disabled={!of.length} onChange={(e) => change(split(e.target.value))}>
          <option value="">{of.length ? "Choose a property…" : "Connect something first"}</option>
          {path && !of.some((p) => p.path.join(".") === path) && <option value={path}>{pathAt(cx, type, n.path)?.label ?? n.path!.join(" · ")}</option>}
          {of.map((p) => <option key={p.path.join(".")} value={p.path.join(".")}>{p.label}</option>)}
        </select>
      ) : <input aria-label="Property" value={path} maxLength={60} placeholder="Name of the property" onChange={(e) => change(e.target.value.replace(/[^\w.]/g, "").split(".").filter((p, i, all) => p || i === all.length - 1).slice(0, 6))} />}
    </section>
  );
}
/** On a Pick by value: what each case gives, unless something's connected to it, and the cases when they aren't an enum's values. */
function Answers({ graph, node: n, cx, draw }: { graph: Graph; node: GraphNode; cx: Context; draw: (g: Graph) => void }) {
  const cases = n.cases!, all = typeOf(graph, n.in[0], cx).choices, given = !!all && cases.length === all.length && all.every((v) => cases.includes(v));
  const answer = (i: number, label: string) => { const x = n.in[i]; return !isWire(x) && <LitEditor label={label} type="any" value={x && "value" in x ? x.value : undefined} change={(v) => draw(setIn(graph, n.id, i, v === undefined ? { open: true } : { value: v }))} />; };
  return (
    <section className="sg-pick nodrag nopan nowheel">
      {cases.map((c, i) => (
        <div key={i} className="sg-case">
          <small>When {given ? say(c) : "the value is"}</small>
          {!given && <LitEditor label={"case " + (i + 1)} type="any" fixed choices={all} value={c} change={(v) => draw(setCases(graph, n.id, cases.map((y, j) => (j === i ? v ?? null : y)), n.in.slice(2)))} />}
          {!given && !isWire(n.in[i + 2]) && <small>it gives</small>}
          {answer(i + 2, "when " + say(c))}
          {cases.length > 1 && <button onClick={() => draw(setCases(graph, n.id, cases.filter((_, j) => j !== i), n.in.slice(2).filter((_, j) => j !== i)))}>Remove this case</button>}
        </div>
      ))}
      <div className="sg-case"><small>Otherwise</small>{answer(1, "otherwise")}</div>
      {!given && cases.length < 20 && <button onClick={() => draw(setCases(graph, n.id, [...cases, ""], [...n.in.slice(2), { open: true }]))}>＋ Add a case</button>}
    </section>
  );
}
function NodeSettings({ graph, node: n, cx, draw }: { graph: Graph; node: GraphNode; cx: Context; draw: (g: Graph) => void }) {
  const ports = portsOf(n, cx).inputs;
  const row = (i: number, extra?: ReactNode) => {
    const x = n.in[i], from = isWire(x) ? graph.nodes.find((y) => y.id === x.from) : undefined;
    return (
      <div key={i} className="sg-port">
        <strong>{ports[i]?.name}</strong>
        {isWire(x) && from ? <div className="sg-input"><span>← {titleOf(from, cx)}{x.port ? "." + (cx.inputs.find((y) => y.id === x.port)?.name ?? x.port) : ""}</span><span /><button aria-label={"Disconnect " + ports[i]?.name} onClick={() => draw(letGo(graph, n.id, i))}>×</button></div>
          : <LitEditor label={ports[i]?.name ?? ""} type={ports[i]?.type ?? "any"} choices={choicesFor(graph, n, i, cx)} value={x && "value" in x ? x.value : undefined} change={(v) => draw(setIn(graph, n.id, i, v === undefined ? { open: true } : { value: v }))} />}
        {n.kind === "list" && isWire(x) && <label className="sg-check"><input type="checkbox" checked={!!x.all} onChange={(e) => draw(setIn(graph, n.id, i, { from: x.from, ...(x.port ? { port: x.port } : {}), ...(e.target.checked ? { all: true } : {}) }))} /> Take each thing in it</label>}
        {extra}
      </div>
    );
  };
  return (
    <>
      {n.kind === "branch" ? row(0) : n.kind === "compare" || n.kind === "else" ? n.in.map((x, i) => isWire(x) && row(i)) : n.in.map((_, i) => row(i))}
    </>
  );
}

const KINDS: [string, string, Lit, (v: Lit) => boolean][] = [["number", "Number", 0, (v) => typeof v === "number" || hasDice(v)], ["text", "Text", "", (v) => typeof v === "string"], ["yes", "Yes", true, (v) => v === true], ["no", "No", false, (v) => v === false], ["nothing", "Nothing", null, (v) => v === null], ["empty", "Empty list", [], (v) => Array.isArray(v)]];
/** A value written on an input nothing is connected to. */
function LitEditor({ label, type, choices, value, change, fixed }: { label: string; type: string; choices?: string[]; value: Lit | undefined; change: (v: Lit | undefined) => void; fixed?: boolean }) {
  const [typing, setTyping] = useState<string | null>(null);
  const offered = KINDS.filter(([k]) => (type === "any" ? !(fixed && k === "empty") : ["int", "amount", "diceFormula"].includes(type) ? k === "number" : type === "bool" ? k === "yes" || k === "no" : type.endsWith("[]") ? k === "empty" && value !== undefined : !["creature", "hazard", "item", "enum"].includes(type) && k === "text"));
  if (!offered.length) return <p>Connect {type === "creature" ? "a creature" : type === "enum" ? "an enum" : "something"} to it.</p>;
  const dice = type !== "int" && !choices, kind = value === undefined ? "" : KINDS.find(([, , , is]) => is(value))![0];
  return (
    <div className="sg-lit">
      <select aria-label={"Value for " + label} value={kind} onChange={(e) => { setTyping(null); const k = KINDS.find(([x]) => x === e.target.value); change(k ? (k[0] === "text" && choices ? choices[0]! : k[2]) : undefined); }}>
        {!fixed && <option value="">Connect a wire, or write…</option>}
        {offered.map(([k, words]) => <option key={k} value={k}>{k === "number" && dice ? "Number or dice" : words}</option>)}
      </select>
      {kind === "number" && dice ? <AmountInput label={label + " number"} value={value as number | string} change={change} /> : typeof value === "number" && <input type="number" aria-label={label + " number"} value={typing ?? value} onChange={(e) => { setTyping(e.target.value); if (e.target.value !== "" && Number.isFinite(Number(e.target.value))) change(Number(e.target.value)); }} onBlur={() => setTyping(null)} />}
      {typeof value === "string" && kind !== "number" && (choices ? <select aria-label={label + " choice"} value={value} onChange={(e) => change(e.target.value)}>{!choices.includes(value) && <option value={value}>{say(value)}</option>}{choices.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        : <input aria-label={label + " text"} value={value} maxLength={100} onChange={(e) => change(e.target.value)} />)}
    </div>
  );
}
