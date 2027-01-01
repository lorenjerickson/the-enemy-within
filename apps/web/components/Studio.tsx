"use client";
import { canBeOnMap } from "@wanderlust/engine/system/kinds";
import { alphabetical, byName } from "@wanderlust/contracts";
import { fieldLabel } from "../lib/field-labels";
import { Fragment, useState, useEffect, useMemo, useRef, useLayoutEffect, type ReactNode } from "react";
import {
  ReactFlow,
  Background,
  Handle,
  Position,
  useUpdateNodeInternals,
  ReactFlowProvider,
  useReactFlow,
  MarkerType,
  type Dimensions,
  type Connection,
  type NodeProps,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "./studio.css";
import { forget, forgetOwn, keep, open, type Found } from "../lib/unsaved";
import { KeptChanges } from "./KeptChanges";
import { readView, restoreView, sectionKey, toggleAll, toggleSection, writeView, type StudioView } from "../lib/studio-view";
import { updateMeasurements } from "../lib/node-measurements";
import { kindLines, listWords, linesFrom, matchWords, removalProblem, removeCard, typeLines, typeTargets } from "../lib/field-types";
import { EnumNote, EnumRows } from "./EnumEditor";
import { StartValues, EntityRows, NameInput } from "./EntityEditor";
import { KIND_DOES } from "@wanderlust/engine/system/lights-built-in";
import { STRUCTURE_KINDS } from "@wanderlust/engine/system/structures-built-in";
import { isBuiltIn, isMade, isPlace, PLATFORM, withBuiltIns } from "@wanderlust/engine/system/platform";
import { CanvasControls } from "./CanvasControls";
import { OnlyConnected, useOnlyConnected } from "./OnlyConnected";
import { DiagramOutline, reveal, revealNew, spotBeside } from "./DiagramOutline";
import { BackTo, StudioSidebar } from "./StudioSidebar";
import { LoopBoundary } from "./LoopBoundary";
import { loopScopes } from "../lib/loop-scope";
import { addCase, casesOf, enumProblem, enumStep, IF_ELSE, removeCase, selectFrom } from "../lib/cases";
import { actionDetail, type EffectDraft } from "../lib/diagram-actions";
import { EffectLibrary, effectMime } from "./EffectLibrary";
import { MutationEditor } from "./MutationEditor";
import { actionProblem, gateProblem, grantProblem, isPiece, unifyFields } from "@wanderlust/contracts/diagram";
import type { Diagram, SystemView } from "@wanderlust/contracts";
import { edgeTypes, measure } from "./DiagramEdges";
import { useConfirm } from "./Confirm";
import { arrange, FRESH, route } from "../lib/layout";
import { ConditionInfo } from "./ConditionLibrary";
import { PieceCanvas } from "./PieceCanvas";
import type { Kind } from "../lib/condition-graph";
import type { Place } from "../lib/find";
import { CanvasSearch } from "./CanvasSearch";
import { FacetFilter } from "./FacetFilter";
import { everyFacet, FACETS, facetsOf, readHidden, type Facet, wiresShown, writeHidden } from "../lib/facets";
import { ConstantValue } from "./ConstantValue";
import { RoundWay } from "./RoundWay";
import { comparisonCalled } from "@wanderlust/engine/system/comparisons";
import { NodePalette } from "./NodePalette";
import { PieceList } from "./PieceList";
import { PiecePicker } from "./PiecePicker";
import { grouped, asksOf, heading, isOpen, pieceCard, piecesOf, syncTiles, type Arrival, type Asks, type Level, type Piece, type Spot } from "../lib/piece-flow";
import { ruleOffers, type RuleOffer } from "../lib/rule-offers";
import { addPick, isValueStep, ownCases, removePick } from "../lib/value-steps";
import { RuleList } from "./RuleList";
import { listRules } from "../lib/rule-list";
import { conditionConnection } from "../lib/conditions";
import { PropertyPicker } from "./PropertyPicker";
import { choiceFor, editableDiagram, propertyChoices, propertySource } from "../lib/properties";
import { isMany, relationshipLabel, setRelationshipTarget } from "../lib/relationships";
import { saveDiagram, systemSounds } from "../app/diagram-actions";
import { addLayerTo, addTo, blockersIn, changeIn, changeLayerIn, dropLayerFrom, effectsIn, playIn, removeFrom, startsWith } from "../lib/effects";
import { uploadSound } from "../lib/upload";
import { EffectList, EffectPanel, EffectView, type Keeper, useDesigner } from "./EffectDesigner";
import { autoSaver, PAUSE } from "../lib/auto-save";
import { portUnder, blocksOf, handledAbove, handleEvent, stopHandling, subscriptions, grant, addRule, ruleFor, putOnMap, onMapFrom, setTemplate, templateFrom,
  type Card,
  type Row,
  ruleShown,
  rulesView,
  cardPresentation,
  effectUse,
  poisonChain,
  upgradePoison,
  conditionCard,
  filterCard,
  formulaCard,
  setPublish,
  setCommand,
  implement,
  withHandled,
  withFalse,
  shownOutputs,
  outputName,
  canUpgradeFilter,
  upgradeFilter,
  uid,
  groups,
  row,
  entity,
  enumCard,
  fromSystem,
  shapes,
  step,
  ports,
  compatible,
  bind,
  isaChoices,
  takenProblem,
  prune,
  eventUsers,
  inherited,
  parentChoices,
  renameCard,
  withOwn,
} from "../lib/diagram";

/** What a part of a node is called on it. */
const called = (group: string) => FACETS[group as Facet] ?? group;
type Data = {
  collapsed: string[];
  /** The system's list an enum draws, once it's saved. */
  list?: SystemView["enums"][number];
  /** The parts of entities that don't show. */
  hidden: Facet[];
  /** The chosen node, which everything of shows: an event it handles is drawn from its publisher. */
  chosen: string;
  /** The node the canvas is narrowed to: what connects to it or from it has its line, whatever is hidden. */
  near: string;
  foldAll: () => void;
  toggle: (key: string) => void;
  card: Card;
  doc: Diagram;
  rules: boolean;
  focused: boolean;
  focus: (id: string) => void;
  publish: (card: string, owner: string, event: string) => void;
  change: (card: string, fn: (c: Card, d: Diagram) => void) => void;
  say: (words: string) => void;
  /** Whether this drawn rule runs in play, or what keeps it a draft, as it was last saved. */
  status?: { runs: boolean; words: string };
  /** To the rule for an event an entity handles; one it doesn't have yet is started. */
  rule: (handler: string) => void;
  unhandle: (handler: string) => void;
  /** To the canvas of the condition, filter or formula this is a use of. */
  open?: () => void;
};
function Block({ data: { card: c, doc, rules, focused, focus, publish, change, say, status, collapsed, hidden, chosen, near, foldAll, toggle, open, rule, unhandle, list }, selected }: NodeProps<Node<Data>>) {
  const { title, detail, slots } = cardPresentation(c);
  const choices = c.operation === "Read property" ? propertyChoices(doc, c) : [];
  const update = useUpdateNodeInternals();
  // It's measured as it appears; this is for what changes on it after.
  const appeared = useRef(false);
  useLayoutEffect(() => { if (appeared.current) update(c.id); appeared.current = true; }, [update, c.rows, c.id, rules, collapsed, hidden, chosen, near]);
  const shows = (f: string) => !hidden.includes(f as Facet);
  /** Whose a relationship is, and how many: "One · Creature". */
  const toOwner = (r: Row) => { const to = doc.cards.find((t) => t.id === r.ref); return to ? (isMany(r) ? "Many" : "One") + " · " + to.name : r.type; };
  /** An input that takes anything shows what's connected to it. */
  const connected = (r: Row) => { const w = /^Any(\[\])?$/.test(r.type) && r.group === "Inputs" && doc.wires.find((w) => w.target === c.id && w.targetHandle === r.id); return w ? doc.cards.find((o) => o.id === w.source)?.rows.find((o) => o.id === w.sourceHandle)?.type : undefined; };
  const target = (id: string) => <Handle type="target" position={Position.Left} id={id} />;
  const source = (id: string) => <Handle type="source" position={Position.Right} id={id} />;
  const eventPort = (r: Row) => <Handle type="source" position={Position.Right} id={r.id} className="sg-event-port" title={`Drag “${r.name}” to the entity that handles it`} />;
  /** An event an entity handles: its name, who publishes it and what it carries. */
  const handled = (r: Row) => { const of = doc.cards.find((o) => o.id === r.ref), e = of?.rows.find((x) => x.id === r.event); return e && <><b>ϟ {e.name}</b><div className="sg-muted">from {of!.name}</div>{e.type && <div className="sg-muted">{listWords(e.type)}</div>}</>; };
  // An entity is changed on its own node while it's chosen on the domain canvas.
  const editing = selected && !rules && c.kind === "entity" && c.app !== PLATFORM;
  const listing = selected && !rules && c.kind === "enum" && (!list || list.editable);
  /** The events some entity handles. */
  const said = rules ? [] : subscriptions(doc), heard = new Set(said.map((w) => w.sourceHandle)), toChosen = new Set(said.filter((w) => w.target === chosen).map((w) => w.sourceHandle));
  const mapped = c.kind === "entity" ? onMapFrom(doc, c) : undefined, copied = c.kind === "entity" ? templateFrom(doc, c) : undefined;
  const parts = [...groups, "Starts"].every((g) => collapsed.includes(sectionKey(c.id, g)));
  return (
    <div className={"sg-card" + (selected ? " chosen" : "") + (everyFacet.every((f) => !shows(f)) ? " sg-bare" : "")}>
      <header>
        {!rules && target("entity")}
        {!shows("Publishes") && c.rows.filter((r) => r.group === "Publishes" && (shows("Handles") ? heard.has(r.id) : toChosen.has(r.id) || (near && said.some((w) => w.sourceHandle === r.id && [c.id, w.target].includes(near))))).map((r) => <Handle key={r.id} type="source" position={Position.Right} id={r.id} isConnectable={false} className="sg-event-port" />)}
        {near && c.rows.filter((r) => linesFrom(r).some((to) => [c.id, to].includes(near)) && !shows(r.group === "Attributes" ? "Fields" : r.group)).map((r) => <Handle key={r.id} type="source" position={Position.Right} id={r.id} isConnectable={false} className="sg-type-port" />)}
        <span>{c.kind === "entity" ? "◇" : c.kind === "enum" ? "≡" : "↳"}</span>
        {(editing && !isBuiltIn(c)) || (listing && !isBuiltIn(c) && (!list || list.mine)) ? <NameInput label={c.kind === "enum" ? "Enum name" : "Entity name"} value={c.name} change={(name) => (doc.cards.some((o) => o.id !== c.id && o.kind !== "step" && o.name.trim().toLowerCase() === name.toLowerCase()) ? say(`There’s already something called ${name}, so ${c.name} keeps its name.`) : change(c.id, (x, d) => renameCard(d, x, name)))} /> : title}
        {editing && <button type="button" className="nodrag nopan sg-fold-all" aria-label={(parts ? "Expand" : "Collapse") + " all of " + c.name} title={parts ? "Expand all" : "Collapse all"} onKeyDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); foldAll(); }}>{parts ? "▸ Expand all" : "▾ Collapse all"}</button>}
        {slots && <div className="sg-detail" title={detail}>{detail}</div>}
      </header>
      {!rules && c.kind === "entity" && (editing || c.kindOf) && (
        <div className="sg-kind">
          <span>a kind of</span>
          {editing && !KIND_DOES[c.app ?? ""] && !STRUCTURE_KINDS.some((k) => k === c.app) ? <select className="nodrag nopan" aria-label={c.name + " is a kind of"} value={c.kindOf ?? ""} onChange={(e) => { const id = e.target.value; change(c.id, (x) => { if (id) x.kindOf = id; else delete x.kindOf; }); }}>
            <option value="">Nothing else</option>
            {parentChoices(doc, c).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select> : <b>{doc.cards.find((o) => o.id === c.kindOf)?.name}</b>}
          {c.kindOf && <Handle type="source" position={Position.Right} id="kind" isConnectable={false} className="sg-kind-port" />}
        </div>
      )}
      {!rules && c.kind === "entity" && shows("Map") && ((editing && !isBuiltIn(c)) || canBeOnMap(c)) && (
        <div className="sg-kind">
          {editing ? <label className="nodrag nopan"><input type="checkbox" checked={!!mapped || canBeOnMap(c)} disabled={!!mapped || isBuiltIn(c)} onChange={(e) => { const can = e.target.checked; change(c.id, (x) => putOnMap(x, can)); }} /><span>Can be on a map{mapped && `, because ${mapped.name} can`}</span></label> : <span>Can be on a map</span>}
        </div>
      )}
      {!rules && c.kind === "entity" && ((editing && (!isBuiltIn(c) || (isMade(c) && !isPlace(c)))) || (c.template && !copied) || copied) && (
        <div className="sg-kind">
          {editing ? <label className="nodrag nopan"><input type="checkbox" checked={c.template ?? !!copied} onChange={(e) => { const on = e.target.checked; change(c.id, (x) => setTemplate(doc, x, on)); }} /><span>Template: choosing one makes a copy{copied && (c.template === false ? `. ${copied.name} is one, this isn’t` : `, as ${copied.name} is one`)}</span></label> : <span>{c.template === false ? `Not a template, though ${copied?.name} is one` : "Template"}</span>}
        </div>
      )}
      {c.operation === "Publish event" && (
        <select className="nodrag nopan sg-choose" aria-label="Event to publish" value={c.publish ? c.publish.entity + "|" + c.publish.event : ""}
          onChange={(e) => { const [owner, event] = e.target.value.split("|"); publish(c.id, owner, event); }}>
          <option value="" disabled>Choose an event…</option>
          {byName(doc.cards.filter((o) => o.kind === "entity")).map((o) => {
            const events = byName(o.rows.filter((r) => r.group === "Publishes"));
            return events.length ? <optgroup key={o.id} label={o.name}>
              {events.map((r) => <option key={r.id} value={o.id + "|" + r.id}>{o.name} · {r.name}</option>)}
            </optgroup> : null;
          })}
        </select>
      )}
      {c.operation === "Create" && <select className="nodrag nopan sg-choose" aria-label="What it creates" value={c.isa ?? ""} onChange={(e) => { const isa = e.target.value; change(c.id, (x) => { x.isa = isa; }); }}>
        <option value="" disabled>Choose an entity…</option>
        {byName(doc.cards.filter((o) => o.kind === "entity" && !isBuiltIn(o))).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>}
      {c.operation === "Give command" && <select className="nodrag nopan sg-choose" aria-label="Command to give" value={c.command ? c.command.entity + "|" + c.command.command : ""}
        onChange={(e) => { const [owner, id] = e.target.value.split("|"); change(c.id, (x, d) => { const o = d.cards.find((k) => k.id === owner)!; setCommand(d, x, o, o.rows.find((r) => r.id === id)!); }); }}>
        <option value="" disabled>Choose a command…</option>
        {byName(doc.cards.filter((o) => o.kind === "entity" && o.app !== PLATFORM && o.rows.some((r) => r.group === "Commands"))).map((o) => <optgroup key={o.id} label={o.name}>{byName(o.rows.filter((r) => r.group === "Commands")).map((r) => <option key={r.id} value={o.id + "|" + r.id}>{o.name} · {r.name}</option>)}</optgroup>)}
      </select>}
      {c.operation === "Refuse" && <input className="nodrag nopan sg-choose" aria-label="Why it's refused" placeholder="Why, in words…" maxLength={100} value={typeof c.said === "string" ? c.said : ""} onChange={(e) => { const said = e.target.value; change(c.id, (x) => { if (said) x.said = said; else delete x.said; }); }} />}
      {c.inclusive && <div className="sg-status sg-inclusive">or equal to</div>}
      {c.operation === "Constant" && <ConstantValue kind={typeof c.said === "string" ? "text" : c.said !== undefined ? "yesno" : "amount"} value={c.said ?? c.dice ?? c.number} change={(kind, v) => change(c.id, (x) => { delete x.number; delete x.dice; delete x.said; if (typeof v === "number") x.number = v; else if (kind === "amount") x.dice = v as string; else x.said = v; })} />}
      {c.operation === "Request Roll" && <input className="nodrag nopan sg-choose" aria-label="What the roll is called" placeholder="What it’s for…" maxLength={120} value={c.rollLabel ?? ""} onChange={(e) => { const said = e.target.value; change(c.id, (x) => { if (said) x.rollLabel = said; else delete x.rollLabel; }); }} />}
      {c.operation === "Round" && <RoundWay value={c.round} change={(to) => change(c.id, (x) => { x.round = to; })} />}
      {c.operation === "Is a" && <select className="nodrag nopan sg-choose" aria-label="Which entity" value={c.isa ?? ""} onChange={(e) => { const isa = e.target.value; change(c.id, (x) => { x.isa = isa; }); }}>
        <option value="" disabled>{isaChoices(doc, c).length ? "Choose an entity…" : "Connect something that has kinds…"}</option>
        {isaChoices(doc, c).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>}
      {c.operation === "Select" && <PickValue card={c} list={selectFrom(doc, c)} pick={(id) => change(c.id, (x) => { x.pick = id; })} />}
      {c.operation === "Calculate" && <select className="nodrag nopan sg-choose" aria-label="What it does" value={c.math ?? "+"} onChange={(e) => { const math = e.target.value as "+"; change(c.id, (x) => { x.math = math; }); }}>
        <option value="+">first + second</option><option value="-">first − second</option><option value="*">first × second</option><option value="/">first ÷ second</option>
      </select>}
      {open && <button type="button" className="nodrag nopan sg-open" aria-label={"Open " + c.name} onClick={(e) => { e.stopPropagation(); open(); }}>Open ↗</button>}
      {status && <div className={"sg-status" + (status.runs ? " runs" : "")}>{status.words}</div>}
      {(c.effectId || c.action) && <div className="sg-action">{actionDetail(doc, c)}</div>}
      {c.operation === IF_ELSE ? <Cases card={c} edit={(fn) => change(c.id, fn)} target={target} source={source} /> : (c.kind === "entity" ? groups : c.kind === "enum" ? ["Values"] : ["Inputs", "Outputs"]).filter(shows).filter((g) => c.app !== PLATFORM || c.rows.some((r) => r.group === g)).map((g) => {
        const rows = g === "Outputs" ? shownOutputs(c) : c.rows.filter((r) => r.group === g);
        const got = rules || c.kind !== "entity" ? [] : g === "Handles" ? handledAbove(doc, c) : inherited(doc, c).filter((x) => x.r.group === g);
        const count = slots && (g === "Inputs" || g === "Outputs") ? slots[g] : 0;
        const layout = count ? { minHeight: `calc(var(--sg-group-height) + ${count} * var(--sg-row-height))` } : undefined;
        if (!rows.length && (focused || slots)) {
          return count ? <div key={g} aria-hidden style={layout} /> : null;
        }
        const key = sectionKey(c.id, g);
        const folded = !rules && collapsed.includes(key);
        // Keep each wire on its own original handle, even in the compact heading.
        const ports = folded ? rows.filter((r) => (g === "Handles" ? false : g === "Publishes" ? heard.has(r.id) : g === "Relationships" || g === "Grants" ? r.ref : typeTargets(r).length)) : [];
        return (
          <section key={g} style={layout}>
            {rules ? <small>{g}</small> : (
              <div className="sg-heading" style={{ minHeight: ports.length * 16 }}>
                <button
                  type="button"
                  className="nodrag nopan"
                  aria-label={called(g) + " (" + (rows.length + got.length) + ") for " + title}
                  aria-expanded={!folded}
                  onKeyDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggle(key);
                  }}
                >
                  <span aria-hidden="true">{folded ? "▸" : "▾"}</span>
                  {called(g)} <span>{rows.length + got.length}</span>
                </button>
                {ports.map((r, i) => (
                  <Handle key={r.id} type="source" position={Position.Right} id={r.id}
                    title={g === "Relationships" ? relationshipLabel(r) : g === "Grants" ? r.name : r.name + " · " + r.type} isConnectable={false} style={{ top: ((i + 0.5) * 100 / ports.length) + "%" }} />
                ))}
              </div>
            )}
            {!folded && got.map(({ from, r }, i) => (
              <Fragment key={r.id}>
                {from !== got[i - 1]?.from && <div className="sg-from">from {from.name}</div>}
                <div className="sg-row sg-got">
                  <div>{g === "Handles" ? handled(r) : <b>{g === "Publishes" ? "ϟ " : g === "Commands" ? "▷ " : ""}{r.name}</b>}{(g === "Publishes" || g === "Commands") && r.type && <div className="sg-muted">{listWords(r.type)}</div>}</div>
                  {g !== "Publishes" && g !== "Commands" && g !== "Grants" && g !== "Handles" && <span>{g === "Relationships" ? toOwner(r) : r.type}</span>}
                </div>
              </Fragment>
            ))}
            {!folded && editing && (g === "Fields" || g === "Publishes" || g === "Commands") ? <EntityRows card={c} group={g} doc={doc} draw={rule} drop={unhandle} edit={(fn) => change(c.id, fn)} say={say}
              port={(r) => (g === "Commands" ? null : g === "Publishes" ? eventPort(r) : typeTargets(r).length > 0 && <Handle type="source" position={Position.Right} id={r.id} isConnectable={false} className="sg-type-port" />)} /> : !folded && listing ? <EnumRows card={c} doc={doc} list={list} say={say} edit={(fn) => change(c.id, fn)} /> : <>
            {!folded && rows.map((r) => {
              const owner = doc.cards.find((t) => t.id === r.ref);
              const origin = r.group === "Outputs" && choiceFor(r, choices)?.label;
              const event = owner?.rows.find((v) => v.id === r.event);
              return (
                <div key={r.id} className="sg-row">
                  {(g === "Inputs" || (g === "Handles" && rules)) && target(r.id)}
                  <div>
                    {event ? handled(r) : <b>
                      {g === "Publishes" ? "ϟ " : g === "Commands" ? "▷ " : ""}
                      {g === "Fields" ? fieldLabel(c, r) : outputName(c, r)}
                    </b>}
                    {origin && <div className="sg-muted">{origin}</div>}
                    {g === "Fields" && matchWords(doc, r) && <div className="sg-muted">{matchWords(doc, r)}</div>}
                    {g === "Fields" && r.grantor && <div className="sg-muted">what grants it</div>}
                    {(g === "Publishes" || g === "Commands") && r.type && <div className="sg-muted">{listWords(r.type)}</div>}
                    {event && (
                      <button
                        className="nodrag"
                        onClick={(e) => {
                          e.stopPropagation();
                          rule(r.id);
                        }}
                      >
                        {ruleFor(doc, r.id) ? r.name + " ↗" : "＋ Add its rule"}
                      </button>
                    )}
                  </div>
                  {ownCases(c).length > 1 && ownCases(c).includes(r.id) && <button type="button" className="nodrag nopan" aria-label={"Remove " + r.name} onClick={(e) => { e.stopPropagation(); change(c.id, (x) => removePick(x, r.id)); }}>×</button>}
                  {event && editing && <button type="button" className="nodrag nopan" aria-label={"Stop handling " + event.name} onClick={(e) => { e.stopPropagation(); unhandle(r.id); }}>×</button>}
                  {g === "Grants" && editing && <button type="button" className="nodrag nopan" aria-label={"Stop granting " + r.name} onClick={(e) => { e.stopPropagation(); change(c.id, (x) => { x.rows = x.rows.filter((o) => o.id !== r.id); }); }}>×</button>}
                  {g !== "Publishes" && g !== "Commands" && g !== "Grants" && !event && (
                    <span>{g === "Relationships" ? toOwner(r) : (c.operation === "Select" || isValueStep(c) || comparisonCalled(c.operation)) && r.type === "Any" ? "" : listWords(connected(r) ?? r.type)}</span>
                  )}
                  {(g === "Outputs" ||
                    (rules && (g === "Publishes" || g === "Handles")) ||
                    (!rules && (g === "Relationships" || g === "Grants"))) &&
                    source(r.id)}
                  {!rules && g === "Publishes" && eventPort(r)}
                  {!rules && typeTargets(r).length > 0 &&
                    <Handle type="source" position={Position.Right} id={r.id} isConnectable={false} className="sg-type-port" />}
                </div>
              );
            })}
            {g === "Inputs" && ownCases(c).length > 0 && <button type="button" className="nodrag nopan sg-add-case" onClick={(e) => { e.stopPropagation(); change(c.id, addPick); }}>＋ Add a case</button>}
            {!folded && ((rules && !focused && g === "Handles") || (!rules && (g === "Relationships" || g === "Grants")) ? (
              <div className="sg-row sg-slot">
                {rules ? target("new") : source(g === "Grants" ? "grant" : "new")}
                {rules ? "Drop event here" : g === "Grants" ? "Drag to an action to grant it" : "Drag to an entity"}
              </div>
            ) : (
              !rows.length && !got.length && <i>None</i>
            ))}
            </>}
          </section>
        );
      })}
      {!rules && c.kind === "entity" && shows("Starts") && <StartValues open={focus} folded={collapsed.includes(sectionKey(c.id, "Starts"))} fold={() => toggle(sectionKey(c.id, "Starts"))} card={c} doc={doc} editing={editing} edit={(fn) => change(c.id, fn)} />}
    </div>
  );
}
/** On the Select block itself: which of the connected enum's values it gives. */
function PickValue({ card, list, pick }: { card: Card; list?: Card; pick: (id: string) => void }) {
  return <select className="nodrag nopan sg-choose" aria-label="Which value" value={card.pick ?? ""} disabled={!list} onChange={(e) => pick(e.target.value)}>
    <option value="" disabled>{list ? "Choose a value…" : "Connect an enum first"}</option>
    {list?.rows.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
  </select>;
}
/** The value, each case with its own answer beside it, and the answer when it's none of them. */
function Cases({ card, edit, target, source }: { card: Card; edit: (fn: (c: Card) => void) => void; target: (id: string) => ReactNode; source: (id: string) => ReactNode }) {
  const { value, cases, otherwise } = casesOf(card), what = (r: Row) => (r.type === "Any" ? "" : listWords(r.type));
  return (
    <section className="sg-cases">
      <div className="sg-row">{target(value.id)}<b>{value.name}</b><span>{what(value)}</span></div>
      {cases.map(({ is, then }) => (
        <div key={is.id} className="sg-row">
          {!is.pick && target(is.id)}
          {!is.pick && <div><b>{is.name}</b><div className="sg-muted">{what(is)}</div></div>}
          {!is.pick && cases.length > 1 && <button type="button" className="nodrag nopan" aria-label={"Remove " + is.name} onClick={(e) => { e.stopPropagation(); edit((c) => removeCase(c, is.id)); }}>×</button>}
          <b>{then.name}</b>
          {source(then.id)}
        </div>
      ))}
      <div className="sg-row">{!cases[0].is.pick && <button type="button" className="nodrag nopan" onClick={(e) => { e.stopPropagation(); edit(addCase); }}>＋ Add a case</button>}<b>{otherwise.name}</b>{source(otherwise.id)}</div>
    </section>
  );
}
const nodeTypes = { block: Block };
const NONE: Facet[] = [];
const ruleMime = "application/x-wanderlust-rule-node";
/** What the canvas starts from. `doc` isn't what's `saved` when unsaved edits were brought back. */
function starting(system: SystemView): { doc: Diagram; saved: Diagram; tab: string; found?: Found; more: boolean; view: StudioView } {
  const saved = withOwn(withFalse(withHandled(system.diagram ? unifyFields(system.diagram) : fromSystem(system)))), kept = open(system.id, system.revision, saved);
  kept.doc = withOwn(withFalse(withHandled(kept.doc)));
  // What the app has that this system hasn't yet is saved like an edit, so its worlds have it once it's been opened here.
  const more = !!system.diagram && withBuiltIns(system.diagram) !== system.diagram;
  return { ...kept, more, saved: more ? { ...saved } : saved, view: restoreView(readView(system.id), kept.doc, system.revision) };
}
export default function Studio({ system }: { system: SystemView }) {
  // Resolve tab-local state after hydration, before React Flow fits its first set of nodes.
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    setReady(true);
  }, []);
  if (!ready) return null;
  return (
    <ReactFlowProvider>
      <Editor system={system} />
    </ReactFlowProvider>
  );
}
function Editor({ system }: { system: SystemView }) {
  // Read here, not above: a code change can start this afresh and leave what's around it as it was.
  const [initial] = useState(() => starting(system));
  const [doc, setDoc] = useState(initial.doc);
  const [revision, setRevision] = useState(system.revision);
  const [saved, setSaved] = useState(initial.saved);
  const [found, setFound] = useState(initial.found);
  const [busy, setBusy] = useState(false);
  /** Why the last save didn't happen. */
  const [refused, setRefused] = useState("");
  const [drawn, setDrawn] = useState(system.drawn);
  const [rules, setRules] = useState(initial.view.rules);
  // The Rules tab lists the rules first; opening one shows what it is built with.
  const [listing, setListing] = useState(true);
  const [selected, select] = useState(initial.view.selected);
  const [tab, setTab] = useState(initial.view.tab);
  const [collapsed, setCollapsed] = useState(initial.view.collapsed ?? []);
  const [viewport, setViewport] = useState(initial.view.viewport);
  const [hidden, setHidden] = useState(() => readHidden(system.id));
  const hide = (next: Facet[]) => { setHidden(next); writeHidden(system.id, next); };
  const canvas = useRef<HTMLElement>(null);
  const [query, search] = useState("");
  // A rule's own list has everything it can use, so what's looked for there is its own.
  const [wanted, want] = useState("");
  const [message, say] = useState("");
  const [link, choose] = useState("");
  // The conditions, filters and formulae open over the canvas, each over the one it was opened from.
  const [levels, setLevels] = useState<Level[]>([]);
  const at = useRef(revision), typed = useRef(0), untouched = useRef<Diagram | undefined>(initial.more && !initial.found ? undefined : doc);
  const saver = useRef<ReturnType<typeof autoSaver<Diagram, Awaited<ReturnType<typeof saveDiagram>>>>>(null);
  const counted = useRef(0), unsaved = useRef(new Set<number>()), names = useRef(new Map<number, string>());
  /** A new one, or one of the system's that isn't open already. */
  function enter(level: Omit<Level, "key">) {
    if (isOpen(levels, level.kind, level.id)) return false;
    saver.current?.flush(); // it's saved on its own from here
    setLevels([...levels, { ...level, key: ++counted.current }]);
    return true;
  }
  const leave = () => setLevels((all) => all.slice(0, -1));
  // Which one, asked where a Condition, Filter or Formula was dropped.
  const [picking, ask] = useState<{ kind: Kind; client: { x: number; y: number }; at: Spot } | null>(null);
  // One just saved is known by its name until the system comes back with it.
  const [news, setNews] = useState<(Omit<Arrival, "piece"> & { id: string; name: string; revision: number }) | null>(null);
  const arrival = useMemo(() => {
    const piece = news && system.revision >= news.revision ? piecesOf(system, news.kind).find((p) => (news.id ? p.id === news.id : p.name === news.name)) : undefined;
    return news && piece ? { ...news, piece } : undefined;
  }, [news, system]);
  const settledNews = useRef(0);
  useEffect(() => {
    if (!arrival || settledNews.current === arrival.seq) return;
    settledNews.current = arrival.seq;
    const { kind, piece, before, at, to } = arrival;
    if (before) {
      const next = syncTiles(doc, kind, before, piece);
      if (next === doc) return;
      // Only its name can change under a saved rule without the rule changing.
      const named = next.wires === doc.wires && next.cards.every((c, i) => c.rows === doc.cards[i]!.rows || JSON.stringify(c.rows) === JSON.stringify(doc.cards[i]!.rows));
      setDoc(next);
      if (named) setSaved(saved === doc ? next : syncTiles(saved, kind, before, piece));
    } else if (at && to === undefined) {
      placeDefinition(kind, piece, at === "next" ? undefined : at);
      say(`${piece.name} is saved, and placed here.`);
    }
  });
  const [measurements, setMeasurements] = useState(() => new Map<string, Dimensions>());
  const graph = useReactFlow();
  // Every node changes at once then, so they're measured at once: one at a time, each would have all the wires routed again.
  const remeasure = useUpdateNodeInternals();
  const drawnAs = useRef(hidden);
  useLayoutEffect(() => { if (drawnAs.current !== hidden && !rules) remeasure(doc.cards.flatMap((c) => (c.kind === "step" ? [] : [c.id]))); drawnAs.current = hidden; }, [remeasure, hidden]);
  const sure = useConfirm();
  useLayoutEffect(() => {
    writeView(system.id, revision, { rules, selected: selected || (rules === true ? shown.current : ""), rule: rules === true ? shown.current : undefined, tab, viewport, collapsed });
  }, [system.id, revision, rules, selected, tab, viewport, collapsed]);
  useLayoutEffect(() => {
    if (!graph.viewportInitialized) return;
    // Check the actual rendered cards after zoom is applied. A resized window
    // or reverted layout can leave the previous viewport completely empty.
    const frame = requestAnimationFrame(() => {
      const pane = canvas.current;
      if (!pane) return;
      const area = pane.getBoundingClientRect();
      if (!area.width || !area.height) return;
      const cards = pane.querySelectorAll(".sg-card");
      const visible = Array.from(cards).some((card) => {
        const r = card.getBoundingClientRect();
        return r.left < area.right && r.right > area.left && r.top < area.bottom && r.bottom > area.top;
      });
      if (cards.length && !only.isActive() && (!initial.view.viewport || !visible)) void graph.fitView({ maxZoom: 1 });
    });
    return () => cancelAnimationFrame(frame);
  }, [initial, graph]);
  const undo = useRef<Diagram[]>([]);
  const drag = useRef<Diagram | null>(null);
  const current = doc.cards.find((c) => c.id === selected);
  const dirty = doc !== saved;
  // The copy the edits came back from: this tab's own takes its place.
  const from = useRef(initial.found?.back ? initial.found.kept.key : undefined);
  const settled = () => setFound((f) => (f?.back ? undefined : f));
  const unkept = useRef(false);
  useEffect(() => {
    if (!dirty) return forgetOwn(system.id, initial.tab);
    if (keep(system.id, initial.tab, revision, doc)) {
      if (from.current) forget(from.current, initial.tab);
      from.current = undefined;
      return;
    }
    if (unkept.current) return;
    unkept.current = true;
    say("This browser can’t keep unsaved changes, so they’re lost if this page closes. Save often.");
  }, [dirty, doc, revision, system.id, initial.tab]);
  /** Where a new node goes, unless it was dropped somewhere: beside what's shown. */
  const beside = (height?: number) => spotBeside(graph, canvas.current, cards, selected, only.active, height);
  const showNew = (id: string) => revealNew(graph, () => canvas.current, id, () => only.isActive());
  const base = "/systems/" + system.id;
  useEffect(() => {
    if (!dirty || !unkept.current) return; // it's here when they're back
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function fit(id?: string, tries = 20, after = 90) {
    setTimeout(() => {
      // Switching views draws the cards again: a card can't be brought into view until it has a size.
      if (id && tries && !graph.getInternalNode(id)?.measured.width) return fit(id, tries - 1);
      if (id ? only.isNarrowed() : only.isActive()) return; // it fits what it shows itself
      void graph.fitView({ padding: 0.16, maxZoom: 1, duration: 240, ...(id ? { nodes: [{ id }] } : {}) });
    }, after);
  }
  function focus(id: string) {
    if (effects.some((x) => x.id === id)) { setTab(2); return designer.choose(id); }
    const card = doc.cards.find((c) => c.id === id);
    if (card?.rule) setListing(false);
    if (card?.rule || (!rules && card?.kind === "step")) setRules(true);
    else if (rules && card?.kind === "entity" && !cards.some((c) => c.id === id)) {
      setRules(rulesView(doc, id).cards.some((c) => c.id === id) ? true : "all");
    }
    select(id);
    choose("");
    fit(card?.rule ? undefined : id);
  }
  function replace(d: Diagram) {
    undo.current = [...undo.current.slice(-39), doc];
    setDoc(d);
    say("");
    choose("");
  }
  /** Whether it was made; if not, why is on the canvas. */
  function applyEdit(d: Diagram): boolean {
    prune(d);
    const problem = gateProblem(d) ?? actionProblem(d) ?? grantProblem(d);
    if (problem) { say(problem); return false; }
    const reads = new Set(doc.cards.filter((c) => c.operation === "Read property" || c.each).map((c) => c.id));
    const cleared = doc.cards.some((c) => c.mutation && d.cards.some((next) => next.id === c.id && !next.mutation));
    if (cleared && !confirm("This change clears the field a Change Value changes, and its value. Continue?")) return false;
    const retained = new Set(d.wires.map((w) => w.id));
    const lost = doc.wires.filter((w) => reads.has(w.source) && w.id !== link && !retained.has(w.id));
    if (lost.length && !confirm(`This change removes ${lost.length} downstream connection(s). Continue?`)) return false;
    replace(d);
    return true;
  }
  function edit(fn: (c: Card, d: Diagram) => void) {
    const d = editableDiagram(doc),
      c = d.cards.find((c) => c.id === selected);
    if (!c) return;
    fn(c, d);
    applyEdit(d);
  }
  function change(id: string, fn: (c: Card, d: Diagram) => void) {
    const d = editableDiagram(doc), c = d.cards.find((x) => x.id === id);
    if (!c) return;
    fn(c, d);
    applyEdit(d);
  }
  function addEnum(list?: SystemView["enums"][number]) {
    const { x, y } = beside(), c = enumCard("New enum", x, y, list);
    replace({ ...doc, cards: [...doc.cards, c] });
    select(c.id);
    showNew(c.id);
  }
  function add(op?: string, list?: Card, point?: { x: number; y: number }, math?: Card["math"]) {
    const { x, y } = point ?? beside(op || list ? undefined : FRESH.entity);
    const c = list ? enumStep(list, step("Enum", x, y)) : op ? step(op, x, y) : entity("New entity", x, y);
    if (math) c.math = math;
    replace({ ...doc, cards: [...doc.cards, c] });
    select(c.id);
    choose("");
    if (!point) showNew(c.id);
  }
  /** Pressed, or dropped where the pointer is. */
  function placeOffer(o: RuleOffer | Asks, client?: { x: number; y: number }) {
    const point = client && only.spotAt(client);
    if (!("asks" in o)) return o.piece ? placeDefinition(o.piece.kind, o.piece.of, point) : add(o.step, o.enum, point, o.math);
    const r = canvas.current!.getBoundingClientRect(), spot = client ?? { x: r.left + r.width / 2 - 146, y: r.top + r.height / 3 };
    ask({ kind: o.asks, client: spot, at: point ?? "next" });
  }
  function connect({ source, target, sourceHandle: a, targetHandle: b }: Connection) {
    const d = editableDiagram(doc),
      s = d.cards.find((c) => c.id === source)!,
      t = d.cards.find((c) => c.id === target)!;
    const out = s.rows.find((r) => r.id === a),
      input = t.rows.find((r) => r.id === b);
    if (t.kind === "enum") return say("Choose the enum as a field's type in the panel.");
    if (t.app === PLATFORM) return say(`${t.name} is the app’s own, so nothing goes to it. Drag worldReady from it to World.`);
    if (!rules && b === "entity" && (a === "grant" || out?.group === "Grants")) {
      const no = grant(d, s, t, out);
      if (no) return say(no);
      select(s.id);
    } else if (!rules && b === "entity" && (a === "new" || out?.group === "Relationships")) {
      const r = out ?? row("Relationships", t.name.charAt(0).toLowerCase() + t.name.slice(1));
      setRelationshipTarget(r, t);
      if (!out) s.rows.push(r);
      select(s.id);
    } else if (!rules && b === "entity" && out?.group === "Publishes") {
      const no = handleEvent(d, s, out, t);
      if (no) return say(no);
      select(t.id);
      if (applyEdit(d)) say(`${t.name} handles “${out.name}” now.`);
      return;
    } else if (rules && out?.group === "Publishes" && b === "new") {
      if (t.rows.some((r) => r.event === a && r.ref === s.id && ruleFor(d, r.id))) return say("This event already has a handler here.");
      const ctx = bind(d, s, out, t);
      select(ctx.id);
      fit(ctx.id);
    } else if (out && input && out.group === "Outputs" && input.group === "Inputs" && !t.rule && s !== t) {
      if (!conditionConnection(s, out, t, input, d.cards))
        return say(isPiece(t) ? "Connect compatible types: " + out.type + " cannot feed " + input.type + "." : "Feed a list to For each. Send current to both Creature inputs and the Boolean result to Filter.condition.");
      const reading = t.operation === "Read property";
      const taken = enumProblem(s, t) ?? takenProblem(d, out, t, input, s);
      if (taken) return say(taken);
      if (!reading && t.operation !== IF_ELSE && t.operation !== "Is set" && !isValueStep(t) && !comparisonCalled(t.operation) && t.operation !== "Select" && t.operation !== "Calculate" && t.operation !== "Total" && !(t.operation === "Collect" && out.type !== "Signal") && !(t.each && conditionConnection(s, out, t, input, d.cards)) && !compatible(out.type, input.type, d.cards))
        return say("Connect compatible types: " + out.type + " cannot feed " + input.type + ".");
      d.wires = d.wires.filter((w) => w.target !== target || w.targetHandle !== b);
      d.wires.push({ id: uid(), source, target, sourceHandle: out.id, targetHandle: input.id });
      if (reading) {
        if (!propertySource(d, t).root) return say("Connect a single identifiable entity, such as Handler self.");
        select(t.id);
      }
    } else
      return say(
        rules
          ? "Drag a published event to Drop event here, or an output to a step input."
          : "Drag a relationship, an action it grants or an event to an entity.",
      );
    applyEdit(d);
  }
  /** A wire let go somewhere React Flow has no port: anywhere on an entity counts as the entity, and anywhere else says where it goes. */
  function letGo(e: MouseEvent | TouchEvent, state: { isValid: boolean | null; fromNode: { id: string } | null; fromHandle: { id?: string | null; type: string } | null }) {
    if (state.isValid || !state.fromNode || state.fromHandle?.type !== "source") return;
    const { clientX: x, clientY: y } = "changedTouches" in e ? e.changedTouches[0] : e;
    const over = document.elementsFromPoint(x, y).map((el) => el.closest<HTMLElement>(".react-flow__node")?.dataset.id).find(Boolean);
    const source = state.fromNode.id, sourceHandle = state.fromHandle.id ?? null, from = cards.find((c) => c.id === source), to = cards.find((c) => c.id === over);
    const event = from?.rows.find((r) => r.id === sourceHandle && r.group === "Publishes");
    // Let go where it started: not a drag to anywhere.
    if (over === source && document.elementsFromPoint(x, y).some((el) => el.matches(`.react-flow__handle[data-handleid="${CSS.escape(sourceHandle ?? "")}"]`))) return;
    const targetHandle = portUnder(!!rules, from, sourceHandle, to);
    if (over && targetHandle) return connect({ source, target: over, sourceHandle, targetHandle });
    if (event) say(`Drop “${event.name}” on the entity that handles it.${only.active ? " Only connected is on, so entities that aren’t connected to this one are hidden: turn it off to see them." : ""}`);
  }
  // It saves itself a moment after an edit, but not while they're dragging or typing.
  saver.current ??= autoSaver({
    busy: setBusy,
    blocked: () => !!drag.current || Date.now() - typed.current < PAUSE,
    send: (sent) => saveDiagram(system.id, editableDiagram(sent), at.current),
    done: (sent, result) => {
      setRefused(result.revision ? "" : result.error ?? "Something went wrong.");
      if (!result.revision) return;
      setRevision((at.current = result.revision));
      // Older inside/outside tests came back as the system's conditions: show those, unless there are newer edits.
      const next = sent.conditions?.length && "diagram" in result && result.diagram ? result.diagram : sent;
      setSaved(next);
      settled();
      setDoc((now) => (now === sent ? next : now));
      setDrawn(("drawn" in result && result.drawn) || []);
    },
  });
  useEffect(() => {
    if (doc === saved) setRefused("");
    if (doc === untouched.current) return saver.current!.rest(doc); // only what they change is saved by itself, and what the app has more of now
    untouched.current = undefined;
    if (doc === saved) saver.current!.rest(doc);
    else saver.current!.edited(doc);
  }, [doc, saved]);
  useEffect(() => {
    const path = location.pathname, hidden = () => { if (document.visibilityState === "hidden") saver.current!.flush(); }, key = () => { typed.current = Date.now(); };
    document.addEventListener("visibilitychange", hidden);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      document.removeEventListener("keydown", key, true);
      // A code change starts this afresh on the same page, and goes on from the browser's copy.
      if (location.pathname !== path) saver.current!.flush();
      saver.current!.stop();
    };
  }, []);
  // An enum made here is always drawn, so only the lists the system came with are offered.
  const offered = system.enums.filter((e) => !e.mine && !doc.cards.some((c) => c.list === e.id));
  const listOf = (c: Card) => system.enums.find((e) =>
    e.id === (c.list ?? system.diagram?.cards.find((p) => p.id === c.id)?.list));
  // Choosing something this rule shows, such as an entity other rules share, stays on this rule, and so does choosing nothing.
  const shown = useRef(initial.view.rule ?? selected);
  if (rules === true) shown.current = ruleShown(doc, shown.current, selected);
  const view = rules ? rulesView(doc, shown.current, rules === "all") : null;
  const cards = view?.cards ?? doc.cards.filter((c) => c.kind !== "step");
  const every = view
    ? view.wires
    : [...kindLines(cards), ...typeLines(cards), ...subscriptions(doc).map((w) => ({ ...w, targetHandle: "entity", label: "handled by" })), ...cards.flatMap((c) =>
        c.rows
          .filter((r) => (r.group === "Relationships" || r.group === "Grants") && r.ref)
          .map((r) => ({
            id: r.id,
            source: c.id,
            target: r.ref!,
            sourceHandle: r.id,
            targetHandle: "entity",
            label: r.group === "Grants" ? "grants" : relationshipLabel(r),
          })),
      )];
  const wires = view ? every : wiresShown(cards, every, hidden, selected);
  const only = useOnlyConnected({ view: rules === true ? "rule " + (cards.find((c) => c.rule)?.id ?? "") : String(rules), pane: canvas, nodes: cards, wires, every, chosen: selected,
    less: rules ? "" : hidden.join(), height: (id) => measurements.get(id)?.height });
  // The outline names each connection by the event, output or relationship it leaves from.
  const flows = every.map((w) => {
    const from = cards.find((c) => c.id === w.source)?.rows.find((r) => r.id === w.sourceHandle);
    return { source: w.source, target: w.target, label: w.sourceHandle === "kind" ? "a kind of" : from && (from.group === "Relationships" ? relationshipLabel(from) : from.group === "Grants" ? "grants" : outputName(doc.cards.find((c) => c.id === w.source), from)) };
  });
  const scopes = rules ? loopScopes(cards, wires) : [];
  function cleanUp() {
    const { boxes, links } = measure(cards.map((c) => graph.getInternalNode(c.id)), wires);
    if (boxes.length !== cards.length || links.length !== wires.length)
      return say("Waiting for card and port measurements. Try Clean up again.");
    const placed = arrange(boxes, links, scopes);
    if (route(placed, links).size !== links.length)
      return say("Could not find a clear path for every connection. Layout unchanged.");
    const positions = new Map(placed.map(({ id, x, y }) => [id, { x, y }]));
    if (cards.some((c) => {
      const p = positions.get(c.id)!;
      return c.position.x !== p.x || c.position.y !== p.y;
    })) {
      replace({ ...doc, cards: doc.cards.map((c) => {
        const position = positions.get(c.id);
        return position ? { ...c, position } : c;
      }) });
    }
    fit();
  }
  function focusRules() {
    setRules(true);
    if (!current || !rulesView(doc, current.id).cards.some((c) => c.id === current.id))
      select(doc.cards.find((c) => c.rule)?.id ?? selected);
    choose("");
    fit();
  }
  // The first two tabs are the two canvases, so the one shown always matches the canvas; the rest act on whichever is open.
  const shownTab = tab > 1 ? tab : rules ? 1 : 0;
  // The rule on the canvas, when it shows one.
  const ruleName = rules === true && !listing ? cards.find((c) => c.rule)?.name || undefined : undefined;
  function openTab(next: number) {
    if (next === 0 && rules) {
      setRules(false);
      choose("");
      if (current?.kind === "step") select(doc.cards[0]?.id);
      fit();
    } else if (next === 1 && !rules) {
      setListing(true);
      focusRules();
    } else if (next === 1 && shownTab === 1) setListing(true);
    setTab(next);
  }
  function openRule(id: string) {
    setListing(false);
    focus(id);
  }
  /** To a node found by name, wherever it is: the tab and drawing it's in, with it chosen and in the middle. */
  function goTo(place: Place) {
    choose("");
    // Over whatever is open, so leaving it comes back here.
    if ("piece" in place) return void enter({ kind: place.piece, id: place.id, node: place.node });
    setLevels([]);
    const step = doc.cards.find((c) => c.id === place.card)?.kind === "step";
    setRules(step);
    if (step) setListing(false);
    setTab(step ? 1 : 0);
    select(place.card);
    // What's found is chosen, so all of it shows, whatever the others hide.
    fit(place.card, 20, 90);
  }
  function ruleOf(handler: string) {
    const has = ruleFor(doc, handler);
    if (has) return focus(has.id);
    const d = editableDiagram(doc), owner = d.cards.find((c) => c.rows.some((r) => r.id === handler && r.group === "Commands"));
    const made = owner ? implement(d, owner, owner.rows.find((r) => r.id === handler)!) : addRule(d, handler);
    if (!made || !applyEdit(d)) return;
    setRules(true);
    setListing(false);
    setTab(1);
    select(made.id);
    fit();
  }
  function newRule(name: string, source: string, event: string, target: string) {
    const d = editableDiagram(doc), at = (id: string) => d.cards.find((c) => c.id === id)!;
    const context = bind(d, at(source), at(source).rows.find((r) => r.id === event)!, at(target), name);
    applyEdit(d);
    setRules(true);
    setListing(false);
    select(context.id);
    fit();
  }
  /** Stops an entity handling an event; a rule with anything in it is asked about first, and Undo brings it back. */
  async function unhandle(id: string) {
    const rule = doc.cards.find((c) => c.rule === id), more = blocksOf(doc, id).length;
    if (more && !(await sure({ title: `Remove the rule “${rule?.name}”?`, message: `${doc.cards.find((c) => c.rows.some((r) => r.id === id))?.name} ${doc.cards.some((c) => c.rows.some((r) => r.id === id && r.group === "Commands")) ? "has this command no longer, and what it does goes too:" : "stops handling this event, and"} the rule’s ${more === 1 ? "one block goes" : `${more} blocks go`} with it. Undo brings it all back.`, confirm: "Remove rule" }))) return;
    const d = editableDiagram(doc);
    stopHandling(d, id);
    applyEdit(d);
  }
  function removeLink() {
    if (doc.cards.some((c) => c.rows.some((r) => r.id === link && r.group === "Handles"))) return void unhandle(link);
    const d = editableDiagram(doc);
    const wire = d.wires.find((w) => w.id === link);
    if (wire) {
      const ctx = d.cards.find((c) => c.id === wire.target);
      if (ctx?.rule) return say("Remove the handler on its receiving entity to delete this binding.");
      d.wires = d.wires.filter((w) => w.id !== link);
    } else for (const c of d.cards) c.rows = c.rows.filter((r) => r.id !== link);
    applyEdit(d);
  }
  // The system's effects, designed beside its entities and its rules: on tab 2, in place of the canvas.
  const designing = shownTab === 2, now = useRef(doc), effects = useMemo(() => effectsIn(doc), [doc.cards, doc.library]), blockers = useMemo(() => blockersIn(doc), [doc.cards]); // eslint-disable-line react-hooks/exhaustive-deps
  now.current = doc;
  const [heard, hear] = useState<Record<string, string>>({});
  useEffect(() => { if (designing) void systemSounds(system.id).then((all) => hear((had) => ({ ...had, ...Object.fromEntries(all.map((s) => [s.id, s.url])) })), () => undefined); }, [designing, system.id]);
  const redo = (to: (d: Diagram) => Diagram) => { const was = now.current, next = to(was); if (next === was) return; now.current = next; undo.current = [...undo.current.slice(-39), was]; setDoc(next); };
  const keeper: Keeper = {
    add: async (start) => { const id = crypto.randomUUID(); redo((d) => addTo(d, start, id)); return id; },
    change: (id, p) => redo((d) => changeIn(d, id, p)),
    addLayer: async (id, l) => { const layer = crypto.randomUUID(); redo((d) => addLayerTo(d, id, l, layer)); return layer; },
    changeLayer: (_, layer, p) => redo((d) => changeLayerIn(d, layer, p)),
    dropLayer: (id, layer) => redo((d) => dropLayerFrom(d, id, layer)),
    cant: (fx) => { const users = startsWith(now.current, fx.id); return users.length ? `${users.join(" and ")} start${users.length > 1 ? "" : "s"} with ${fx.name}, so it can’t be removed. Choose another there first.` : undefined; },
    remove: async (id) => void redo((d) => removeFrom(d, id)),
    upload: async (id, file, progress) => {
      const r = await uploadSound(system.id, file, progress);
      if (!r.ok) return r.message;
      hear((had) => ({ ...had, [r.value.id]: URL.createObjectURL(file) }));
      redo((d) => playIn(d, id, r.value));
    },
  };
  const designer = useDesigner({ effects, blockers, sounds: (doc.library?.media ?? []).map((m) => ({ id: m.id, name: m.name, url: heard[m.id] })), unit: system.measurement.unit, keeper });
  const placeEffect = (def: EffectDraft, point?: { x: number; y: number }) => put((x, y) => effectUse(def, x, y), point);
  const placeDefinition = (kind: Kind, p: Piece, point?: { x: number; y: number }) => put((x, y) => pieceCard(kind, p, x, y), point);
  function put(card: (x: number, y: number) => Card, point?: { x: number; y: number }) {
    const { x, y } = point ?? beside(), c = card(x, y);
    replace({ ...doc, cards: [...doc.cards, c] });
    setRules((now) => now || "all");
    select(c.id);
    if (!point) showNew(c.id);
  }
  function publish(id: string, owner: string, event: string) {
    const d = editableDiagram(doc), at = (i: string) => d.cards.find((c) => c.id === i)!;
    setPublish(d, at(id), at(owner), at(owner).rows.find((r) => r.id === event)!);
    applyEdit(d);
    select(id);
  }
  /** Said on the card it's about; an unsaved change hasn't been checked yet. */
  function statusOf(id: string) {
    if (dirty) return undefined;
    const stuck = drawn.find((r) => r.problem?.card === id)?.problem;
    if (stuck) return { runs: false, words: "Draft: " + stuck.words };
    const note = drawn.find((r) => r.card === id)?.note;
    return note ? { runs: false, words: note } : drawn.some((r) => r.card === id && !r.problem) ? { runs: true, words: "Runs in play" } : undefined;
  }
  const used = (["condition", "filter", "formula"] as const).find((k) => current?.[k]);
  /** How a tile's own drawing is opened, when it has one. */
  function openerOf(c?: Card) {
    const kind = c && (["condition", "filter", "formula"] as const).find((k) => c[k]), id = kind && c[kind];
    return kind && id && piecesOf(system, kind).some((p) => p.id === id) ? () => void enter({ kind, id }) : undefined;
  }
  const nameOf = (l: Level) => names.current.get(l.key) || (l.id ? piecesOf(system, l.kind).find((p) => p.id === l.id)?.name : "") || "New " + l.kind;
  /** Each over the one it was opened from, which stays as it was. */
  function openedPiece(level: Level, i: number) {
    const { kind, id } = level, under = levels[i - 1], piece = piecesOf(system, kind).find((p) => p.id === id);
    return <PieceCanvas key={level.key} {...{ kind, system, revision, doc, goTo, piece, enter, arrival }} level={level.key} top={i === levels.length - 1} start={level.node} called={level.name}
      trail={[...(ruleName ? [ruleName] : []), ...levels.slice(0, i).map(nameOf)]} back={under ? nameOf(under) : ruleName ?? (rules ? "rules" : "the domain model")}
      placed={!!id && (i > 0 || doc.cards.some((c) => c[kind] === id))} close={leave}
      named={(name) => void names.current.set(level.key, name)} dirty={(is) => { if (is) unsaved.current.add(level.key); else unsaved.current.delete(level.key); }} anyDirty={() => unsaved.current.size > 0}
      saved={(next, name) => {
        setRevision((at.current = next));
        leave();
        if (name) setNews({ seq: ++counted.current, kind, id, name, revision: next, ...(id ? { before: piece?.inputs ?? [] } : { at: level.at }), to: under?.key });
        say(heading(kind).replace(/s$|e$/, "") + (name ? " saved." : " removed."));
      }} />;
  }
  const entityList = (query: string) => (
    <>
      <small>Entities</small>
      {rules && (
        <button onClick={() => {
          if (rules === "all") return focusRules();
          setRules("all");
          choose("");
          fit();
        }}>
          {rules === "all" ? "Focus selection" : "Show all for wiring"}
        </button>
      )}
      {byName(doc.cards)
        .filter((c) => c.kind === "entity" && c.name.toLowerCase().includes(query.toLowerCase()))
        .map((c) => (
          <div key={c.id}>
            <button aria-pressed={selected === c.id} onClick={() => focus(c.id)}>
              ◇ {c.name}
            </button>
            {rules &&
              byName(c.rows)
                .filter((r) => r.group === "Handles" && ruleFor(doc, r.id))
                .map((r) => (
                  <button key={r.id} onClick={() => ruleOf(r.id)}>
                    　↳ {r.name}
                  </button>
                ))}
          </div>
        ))}
      <button onClick={() => add()}>＋ Add entity</button>
    </>
  );
  return (
    <div className={designing ? "studio fx-wide" : "studio"}>
      {/* A condition or filter has a canvas of its own over all of this, which stays as it was underneath. */}
      <div style={{ display: "contents" }} inert={levels.length > 0}>
      <nav>
        <a href="/systems">Systems</a> / <strong>{system.name}</strong>{ruleName && <> / <span>{ruleName}</span></>}
        {!levels.length && !designing && <><CanvasSearch doc={doc} system={system} go={goTo} />{!rules && <FacetFilter offered={facetsOf(cards)} hidden={hidden} change={hide} />}<OnlyConnected only={only} /></>}
        <span className="sg-status" role="status" title={refused || undefined}>{busy ? "Saving…" : refused ? <><b>Not saved.</b> {refused}</> : dirty ? "Not saved yet" : "Saved"}</span>
        <button
          disabled={!undo.current.length}
          onClick={() => {
            setDoc(undo.current.pop()!);
            say("");
            choose("");
          }}
        >
          ↶ Undo
        </button>
        <button className="sg-primary" disabled={!dirty || busy} onClick={() => void saver.current!.save(doc)}>
          Save now
        </button>
      </nav>
      <StudioSidebar active={shownTab} setActive={openTab} back={[null, !listing && <BackTo list="rules" go={() => setListing(true)} />]}>
        <>
          <input aria-label="Search entities" placeholder="Search entities…" value={query} onChange={(e) => search(e.target.value)} />
          {entityList(query)}
          <small>Enums</small>
          {byName(doc.cards)
            .filter((c) => c.kind === "enum" && c.name.toLowerCase().includes(query.toLowerCase()))
            .map((c) => (
              <button key={c.id} aria-pressed={selected === c.id} onClick={() => focus(c.id)}>≡ {c.name || "Untitled"}</button>
            ))}
          <button onClick={() => addEnum()}>＋ Add enum</button>
          {offered.length > 0 && (
            <select aria-label="Show a system list" value="" onChange={(e) => addEnum(offered.find((l) => l.id === e.target.value))}>
              <option value="" disabled>Show a system list…</option>
              {byName(offered).map((l) => <option key={l.id} value={l.id}>{l.name}{l.editable ? "" : " (locked)"}</option>)}
            </select>
          )}
        </>
        {listing ? <>
          <RuleList rules={listRules(doc)} entities={byName(doc.cards.filter((c) => c.kind === "entity"))} open={openRule} create={newRule} more={(query) => <PieceList doc={doc} system={system} query={query} open={(kind, id) => enter({ kind, id })} />} />
        </> : <>
          <input aria-label="Search nodes" placeholder="Search nodes…" value={wanted} onChange={(e) => want(e.target.value)} />
          {entityList(wanted)}
          <NodePalette groups={grouped(ruleOffers(system, doc.cards, wanted), wanted)} mime={ruleMime} add={(o) => placeOffer(o)} />
          <EffectLibrary query={wanted} definitions={doc.effects ?? []} place={placeEffect} save={(def) => {
            const library = doc.effects ?? [];
            replace({
              ...doc,
              effects: library.some((v) => v.id === def.id)
                ? library.map((v) => v.id === def.id ? def : v) : [...library, def],
              cards: doc.cards.map((c) => c.effectId === def.id ? { ...c, name: def.name } : c),
            });
          }} />
        </>}
        <EffectList d={designer} />
        <DiagramOutline nodes={cards.map((c) => ({ id: c.id, ...cardPresentation(c) }))} links={flows} selected={link ? undefined : selected}
          select={(id) => { select(id); choose(""); reveal(graph, canvas.current, id); }} />
      </StudioSidebar>
      {designing && <main><EffectView d={designer} /></main>}
      <main ref={canvas} hidden={designing}
        onDragOver={(e) => {
          if (e.dataTransfer.types.some((type) => rules && (type === effectMime || type === ruleMime))) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
          }
        }}
        onDrop={(e) => {
          const key = e.dataTransfer.getData(ruleMime), offer = asksOf(key) ?? ruleOffers(system, doc.cards).flatMap(([, l]) => l).find((o) => o.key === key);
          if (offer) { e.preventDefault(); return placeOffer(offer, { x: e.clientX, y: e.clientY }); }
          const def = doc.effects?.find((d) => d.id === e.dataTransfer.getData(effectMime));
          if (!def) return;
          e.preventDefault();
          placeEffect(def, only.spotAt({ x: e.clientX, y: e.clientY }));
        }}
      >
        <ReactFlow
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          nodes={cards.filter((c) => only.shows(c.id)).map((c) => ({
            id: c.id,
            type: "block",
            measured: measurements.get(c.id),
            ...only.place(c),
            selected: c.id === selected && !link,
            data: {
              card: c, doc, rules: !!rules, focused: !!view?.focused, focus, publish, change, say, status: rules ? statusOf(c.id) : undefined, collapsed, hidden: rules || c.id === selected ? NONE : hidden, chosen: rules || !hidden.length ? "" : selected, near: rules || !hidden.length ? "" : only.at, foldAll: () => setCollapsed((keys) => toggleAll(keys, c.id)), open: openerOf(c), rule: ruleOf, unhandle: (id: string) => void unhandle(id), list: c.kind === "enum" ? listOf(c) : undefined,
              toggle: (key: string) => setCollapsed((keys) => toggleSection(keys, key)),
            },
          }))}
          edges={only.wires.map((w) => ({
            ...w,
            type: "routed",
            selected: w.id === link,
            ...(w.id.endsWith(":type")
              ? { style: { stroke: "#3db5a0", strokeWidth: 2, strokeDasharray: "6 5" }, markerEnd: { type: MarkerType.ArrowClosed, color: "#3db5a0" } }
              : w.id.endsWith(":kind") ? { style: { stroke: "#ede7db", strokeWidth: 2 }, markerEnd: { type: MarkerType.Arrow, color: "#ede7db", width: 20, height: 20 } }
              : { style: { stroke: link === w.id ? "#e9a23b" : "#c7a4f6", strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: "#c7a4f6" } }),
            labelStyle: { fill: "#ede7db" },
            labelBgStyle: { fill: "#161b22" },
          }))}
          onNodeClick={(_, n) => {
            select(n.id);
            choose("");
          }}
          onNodeDoubleClick={(_, n) => openerOf(doc.cards.find((c) => c.id === n.id))?.()}
          onEdgeClick={(_, e) => {
            // A type line is changed on its field, and what an entity is a kind of on its node.
            if (!/:(type|kind)$/.test(e.id)) return choose(e.id);
            select(e.source);
            choose("");
          }}
          onPaneClick={() => { choose(""); select(""); only.off(); }}
          onConnect={connect}
          onConnectEnd={letGo}
          onNodeDragStart={() => {
            if (!only.active) drag.current = doc;
          }}
          onNodesChange={(changes) => {
            setMeasurements((previous) => updateMeasurements(previous, changes));
            if (only.active) return only.moved(changes);
            for (const change of changes)
              if (change.type === "position" && change.position)
                setDoc((d) => ({
                  ...d,
                  cards: d.cards.map((c) => (c.id === change.id ? { ...c, position: change.position! } : c)),
                }));
          }}
          onNodeDragStop={() => {
            if (drag.current) undo.current = [...undo.current.slice(-39), drag.current];
            drag.current = null;
          }}
          minZoom={0.1}
          maxZoom={2}
          defaultViewport={initial.view.viewport}
          onMoveEnd={(_, next) => { if (!only.isActive()) setViewport(next); }}
          deleteKeyCode={null}
          colorMode="dark"
        >
          {scopes.length > 0 && !only.active && <LoopBoundary scopes={scopes} />}
          <Background color="#364251" gap={20} />
          <CanvasControls cleanUp={cleanUp} disabled={!cards.length || only.active} />
        </ReactFlow>
        {found && <KeptChanges found={found} close={() => setFound(undefined)}
          bring={() => { replace((untouched.current = found.kept.doc)); // it replaces a newer save, so not by itself
            from.current = found.kept.key; setFound({ ...found, back: true }); }}
          discard={async () => {
            if (found.back) { replace(saved); settled(); return say("Your unsaved changes are discarded. Undo brings them back."); }
            if (!(await sure({ title: "Discard these unsaved changes?", message: "They were never saved, so they can’t be brought back.", confirm: "Discard them" }))) return;
            forget(found.kept.key); setFound(undefined);
          }} />}
        {message && (
          <button className="sg-notice" role="status" onClick={() => say("")}>
            {message} ×
          </button>
        )}
      </main>
      {designing ? <aside aria-label="Effect"><EffectPanel d={designer} /></aside> : <aside>
        {(link || current) && <h2>{link ? "Connection" : cardPresentation(current!).title}</h2>}
        {link ? (
          <button onClick={removeLink}>Disconnect</button>
        ) : (
          current && <Inspector key={current.id} card={current} doc={doc} edit={edit} rule={ruleOf} unhandle={(id) => void unhandle(id)} focus={focus} say={say} list={listOf(current)} base={base}
            piece={used && piecesOf(system, used).find((p) => p.id === current[used])}
            openPiece={() => openerOf(current)?.()} />
        )}
        <small>Guide</small>
        <p>
          {view?.focused
            ? "Add steps, conditions, filters and formulae from the left. Connect triggered to what the rule does, and connect what the event carries to each input."
            : rules
            ? "Drag a published event to an empty Handles port. Name the rule, then connect its outputs to step inputs."
            : "Drag from Relationships to another entity. Name the relationship and choose One or Many here. Drag from Granted Actions to an action to grant it. Whatever an entity’s own fields hold gives it its actions too, but not what’s inside that, and not a creature’s own. An event is a name and what it carries. Drag it to every entity that handles it; its rule can come later, from Handles. A command is something a person or a rule can ask of it; draw what it does from its line. Fields, events and what each event carries are changed on the block."}
        </p>
        <p>Entities, events, enums, Conditions, Filters and Formulae are the system’s own, so changing them here changes the system: the canvas saves itself a moment after each change. A rule that says “Runs in play” is what worlds on this system play by, from the moment it’s saved, in place of the system’s own rule with the same name and event. One marked “Draft” doesn’t run yet, and says why.</p>
      </aside>}
      </div>
      {picking && <PiecePicker kind={picking.kind} at={picking.client} close={() => ask(null)}
        defined={ruleOffers(system, doc.cards).find(([g]) => g === heading(picking.kind))?.[1] ?? []}
        pick={(key) => { const o = ruleOffers(system, doc.cards).flatMap(([, l]) => l).find((x) => x.key === key)!; ask(null); placeDefinition(picking.kind, o.piece!.of, picking.at === "next" ? undefined : picking.at); }}
        create={(name) => { ask(null); enter({ kind: picking.kind, id: "", name, at: picking.at }); }} />}
      {levels.map(openedPiece)}
    </div>
  );
}
function Inspector({
  card,
  doc,
  edit,
  rule,
  unhandle,
  focus,
  say,
  list,
  base,
  piece,
  openPiece,
}: {
  rule: (handler: string) => void;
  unhandle: (handler: string) => void;
  piece?: Piece;
  openPiece: () => void;
  say: (message: string) => void;
  list?: SystemView["enums"][number];
  base: string;
  card: Card;
  doc: Diagram;
  edit: (fn: (c: Card, d: Diagram) => void) => void;
  focus: (id: string) => void;
}) {
  const receiver = doc.cards.find((c) => c.rows.some((r) => r.id === card.rule));
  return (
    <>
      {card.kind === "enum" && (isBuiltIn(card) ? <p>Every system has {card.name}, because the engine goes by it for what stops what. Add values of your own to it on the block. Its name stays, and so do the values it came with.</p> : <EnumNote list={list} />)}
      {card.kind === "entity" && (card.app === PLATFORM ? <p>Where the app and your system meet. When someone opens a world, {card.name} publishes worldReady for World to handle.</p> : isPlace(card) ? <p>Every system has {card.name}, because the engine draws levels and measures on them. Add what you like to it on the block. Its name stays, and so do the fields the engine reads.</p> : isMade(card) ? <p>Every system has {card.name}, because the engine draws it on levels. Add what you like to it on the block, or make a kind of your own of it. Its name stays, and so do the fields the engine reads.</p> : isBuiltIn(card) ? <p>Every system has {card.name}, because the app does. Add fields, events and commands to it on the block. Its name stays, and so does what the app fills in.</p> : <p>Change its name, fields, events and commands on the block.</p>)}
      {card.kind !== "enum" && card.kind !== "entity" && !isPiece(card) && !card.conditionId && !card.effectId && !card.action && card.operation !== "Publish event" && <label>
        {card.rule ? "Rule name" : card.kind === "step" ? "Step detail" : "Name"}
        <input
          value={!card.rule && card.name === card.operation ? "" : card.name}
          placeholder={card.kind === "step" && !card.rule ? cardPresentation(card).title : undefined}
          maxLength={100}
          onChange={(e) =>
            edit((c, d) => {
              c.name = e.target.value || (!c.rule && c.operation) || "";
              if (c.rule) for (const t of d.cards) for (const r of t.rows) if (r.id === c.rule) r.name = c.name;
            })
          }
        />
      </label>}
      {receiver && <button onClick={() => focus(receiver.id)}>← {receiver.name} · Handles</button>}
      {canUpgradeFilter(doc, card) && (
        <button onClick={() => edit((c, d) => upgradeFilter(d, c))}>
          Upgrade to For each first
        </button>
      )}
      {card.operation === "End" && <p>Ends this branch for the current creature. For each continues with the next creature.</p>}
      {poisonChain(doc, card) && <>
        <button onClick={() => edit((c, d) => upgradePoison(d, c))}>Upgrade to shared Poisoned effect</button>
        <p>Replaces the difficulty wire. Choose the DC, duration and modifiers in Effects.</p>
      </>}
      {card.rule && !card.rows.some((r) => r.name === "triggered" && r.type === "Signal") &&
        <button onClick={() => edit((c) => c.rows.push(row("Outputs", "triggered", "Signal")))}>Expose trigger signal</button>}
      {card.action === "write" ? <MutationEditor card={card} doc={doc} edit={edit} /> :
        card.effectId || card.action ? <>
          <strong>{card.name}</strong>
          <p>{actionDetail(doc, card)}</p>
          <p>Edit the shared definition in Effects. Request save uses the initial save. Connect fail and the same target and Effect to Apply effect.</p>
        </> :
        card.operation === "Collect" ? <p>Connect something a For each comes to. Everything it comes to is here as one list; when each gives a list, they’re joined.</p> :
        card.each ? <p>Connect a list or a map. A map’s empty places are skipped. For each sends one current item at a time. A false Filter advances to the next item.</p> :
        isPiece(card) || card.conditionId || card.filterBy ? <ConditionInfo card={card} doc={doc} condition={piece} open={openPiece} /> :
        card.operation === "Publish event" ? <p>Choose the event on the block. What it carries becomes the block’s inputs. Connect a condition to “if” to publish only when it’s yes.</p> :
        card.operation === "Create" ? <p>Choose an entity on the block. Its fields become the inputs; one that isn’t connected starts as the entity says. It’s there for as long as something holds it.</p> :
        card.operation === "Give command" ? <p>Choose the command on the block. Connect what it’s given to and what it carries. If it’s refused, all of this is.</p> :
        card.operation === "Refuse" ? <p>Say why on the block. Nothing the command led to happens, and whoever gave it is told.</p> :
        card.operation === "Implementation" ? <p>What this command does. Connect a yes or no to “available when” to say who can give it and when, from “player” and “self”; what it carries isn’t chosen by then.</p> :
        card.operation === "Calculate" ? <p>Choose what it does on the block. Connect two numbers, or a Dice formula and what to add to it or take from it.</p> :
        card.operation === "Round" ? <p>Connect a number. Choose on the block whether it goes down, up or to the nearest whole number; halfway goes up.</p> :
        card.operation === "Roll dice" ? <p>Connect a Dice formula. It’s thrown once, when something first needs the total, and every die is recorded.</p> :
        card.operation === "Only if" ? <p>Connect a condition to “if”. What’s connected to “yes”, and everything after it, happens only when it’s true.</p> :
        card.operation === IF_ELSE ? <p>Connect a value. An enum has an output for each of its values. For anything else, connect what to compare it with to each case; the first case that’s the same gives yes on its “then”; “else” gives yes when none is. Connect a yes or no to a step’s “when” to run it only on yes.</p> :
        comparisonCalled(card.operation) ? <>
          {comparisonCalled(card.operation)!.inclusive && <label className="sg-check"><input type="checkbox" checked={!!card.inclusive} onChange={(e) => { const on = e.target.checked; edit((c) => { if (on) c.inclusive = true; else delete c.inclusive; }); }} /> Inclusive (or equal to)</label>}
          <p>{comparisonCalled(card.operation)!.hint}. Connect both, from a Constant if it’s a value you type. If either is missing, the result is no. Both are passed on as outputs.</p>
        </> :
        card.operation === "Is set" ? <p>Connect anything that may be missing. “value” passes it on; what needs it happens only when there is one. “true” is yes when there is one, and “false” when there’s nothing. Zero, no and an empty list are something.</p> :
        card.operation === "Look up" ? <p>Connect a map to “in”, and which of its keys to look for to “for”. “value” is what the map holds there; what needs it happens only when there’s something.</p> :
        card.operation === "All of" || card.operation === "At least one of" || card.operation === "None of" ? <p>Connect yes or no values. There’s always room for one more. One that’s missing counts as no.</p> :
        card.operation === "Use a default" ? <p>Connect something that may be missing, and what to use instead when it is.</p> :
        card.operation === "Pick by value" ? <p>Connect a value, and what to give for each thing it can be. An enum has one for each of its values. One you leave empty gives “otherwise”.</p> :
        card.operation === "First match" ? <p>Connect a For each’s current to “item”, and a yes or no about it to “condition”. It gives the first item that’s a yes; what needs it happens only when there is one.</p> :
        card.operation === "At least one item" || card.operation === "Every item" || card.operation === "No item" ? <p>Connect a For each’s current to “item”, and a yes or no about it to “condition”. It gives one yes or no for the whole list.</p> :
        card.operation === "How many" ? <p>Connect a list. It gives how many things are in it; an empty list is 0.</p> :
        card.operation === "Enum" ? <p>All of this enum’s values. Connect it to a Select to choose one.</p> :
        card.operation === "Select" ? <p>Connect an enum, then choose one of its values on the block.</p> :
        card.operation === "Position of" ? <p>Connect something on the map. It gives where that is; what needs it happens only when it’s on the map.</p> :
        card.operation === "Feet between" ? <p>Connect two positions. It gives the feet between them in a straight line.</p> :
        card.operation === "Point toward" ? <p>The position so many feet from “from” toward the other one, never past it.</p> :
        card.operation === "Point away" ? <p>The position so many feet from “from”, straight away from the other one.</p> :
        card.operation === "Ask to move" ? <p>Moves a token toward a position. Connect “at most” to limit how far, in feet; for an action, that’s how far it goes in this second. The platform finds the way.</p> :
        card.operation === "Request Roll" ? <p>Has someone roll. Connect the dice to “roll”, and to “who” whoever’s player makes it; with no one connected, or someone no player has, it’s the GM’s. Type what it’s for on the block. What follows happens once the total is in, and means whatever your rule says. Rolls that don’t need each other are asked for at the same time.</p> :
        card.operation === "Interrupt Action" ? <p>Ends an action before its time is used up. Connect the action, or whoever is doing it.</p> :
        card.operation === "Make dice" ? <p>Connect how many dice, and how many sides each has. They become a Dice formula.</p> :
        card.operation === "Total" ? <p>Connect a list of numbers or of Dice formulae. Everything in it is added up into one. An empty list is 0.</p> :
        card.operation === "Join lists" ? <p>Connect two lists of the same thing. They become one, the first one’s before the second’s.</p> :
        card.operation === "Is a" ? <p>Connect something and choose an entity on the block. “true” and “false” say whether it’s one. “as” gives it as that entity; what needs it happens only when it is one.</p> :
        card.operation === "Constant" ? <p>Choose what it is on the block, then type it: a number, dice such as 1d6 + 2, text, or a yes or no.</p> :
        card.operation === "Read property" ? <PropertyPicker card={card} doc={doc} edit={edit} /> :
        (card.app === PLATFORM ? [] : card.kind === "entity" ? (["Relationships", "Handles"] as const) : card.kind === "enum" ? [] : (["Inputs", "Outputs"] as const)).map((g) => (
        <div key={g}>
          <small>{g}</small>
          {card.rows
            .filter((r) => r.group === g)
            .map((r) => {
              const owner = doc.cards.find((c) => c.id === r.ref);
              const label = r.name;
              function change(field: "name" | "type", value: string) {
                edit((c, d) => {
                  const item = c.rows.find((i) => i.id === r.id)!;
                  item[field] = value;
                });
              }
              if (g === "Handles")
                return (
                  <div key={r.id}>
                    <button onClick={() => rule(r.id)}>
                      {owner?.name} · {owner?.rows.find((e) => e.id === r.event)?.name} {ruleFor(doc, r.id) ? "↗" : "＋ Add its rule"}
                    </button>
                    <button
                      onClick={() => unhandle(r.id)}
                    >
                      Remove handler
                    </button>
                  </div>
                );
              if (card.rule)
                return (
                  <p key={r.id}>
                    {r.name} · {r.type}
                  </p>
                );
              return (
                <div className="sg-field" key={r.id}>
                  <input
                    aria-label={g + " name" + (label !== r.name ? " · " + label : "")}
                    value={r.name}
                    maxLength={100}
                    onChange={(e) => change("name", e.target.value)}
                  />
                  {g === "Relationships" && owner ? (
                    <label className="sg-cardinality">
                      Cardinality · {owner.name}
                      <select
                        aria-label={"Cardinality for " + r.name + " to " + owner.name}
                        value={isMany(r) ? "many" : "one"}
                        onChange={(e) => {
                          const many = e.target.value === "many";
                          edit((c) => setRelationshipTarget(c.rows.find((i) => i.id === r.id)!, owner, many));
                        }}
                      >
                        <option value="one">One (1:1)</option>
                        <option value="many">Many (1:N)</option>
                      </select>
                    </label>
                  ) : (
                      <input
                        aria-label={g + " type" + (label !== r.name ? " · " + label : "")}
                        list="sg-types"
                        value={r.type}
                        maxLength={100}
                        onChange={(e) => change("type", e.target.value)}
                      />
                  )}
                  <button
                    aria-label={"Remove " + label}
                    onClick={() =>
                      edit((c) => {
                        c.rows = c.rows.filter((i) => i.id !== r.id);
                      })
                    }
                  >
                    ×
                  </button>
                  {label !== r.name && (
                    <span className="sg-muted" style={{ gridColumn: "1/-1" }}>Duplicate name · {label}</span>
                  )}
                </div>
              );
            })}
          {!card.rule && g !== "Handles" && g !== "Relationships" && (
            <button
              onClick={() =>
                edit((c) => c.rows.push(row(g, "New " + g.slice(0, -1).toLowerCase(), "Number")))
              }
            >
              ＋ Add {g.slice(0, -1).toLowerCase()}
            </button>
          )}
        </div>
      ))}
      <datalist id="sg-types">
        {[
          "Number",
          "Text",
          "Boolean",
          "Signal",
          "Any",
          ...doc.cards.filter((c) => c.kind === "entity").map((c) => c.name),
        ].sort((a, b) => a.localeCompare(b)).map((name, i) => (
          <option key={i}>{name}</option>
        ))}
      </datalist>
      {card.app && !isBuiltIn(card) && <p>The app fills in {card.name} while it’s played, where a field says so.</p>}
      {!card.rule && !isBuiltIn(card) && (
        <button
          className="sg-delete"
          onClick={() => {
            const events = card.rows.filter((r) => r.group === "Publishes"), users = events.flatMap((r) => eventUsers(doc, r.id));
            const problem = removalProblem(doc, card) ?? (users.length ? `${card.name} publishes what ${users.join(" and ")} uses, so it can't be removed.` : undefined);
            if (problem) return say(problem);
            // A list the system came with only leaves the canvas.
            if (card.kind === "enum" && list && !list.mine) return edit((c, d) => { d.cards = d.cards.filter((t) => t.id !== c.id); });
            if (confirm("Remove " + card.name + " and its connections?")) edit((c, d) => removeCard(d, c));
          }}
        >
          {card.kind === "enum" && list && !list.mine ? "Take off the canvas" : "Remove " + card.kind}
        </button>
      )}
    </>
  );
}
