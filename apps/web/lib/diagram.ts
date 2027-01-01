import { isShape, sizesOf } from "@wanderlust/engine/system/area";
import { SHAPE_NAMES } from "./level-areas";
import { canBeOnMap } from "@wanderlust/engine/system/kinds";
import { byName } from "@wanderlust/contracts";
import { BUILT_NAMES, type BuiltIn, carried, isBuiltIn, placeField, PLATFORM, withBuiltIns } from "@wanderlust/engine/system/platform";
import { COMPARISONS, comparisonCalled, isIn } from "@wanderlust/engine/system/comparisons";
import { answersOf, NO, stepTitle, YES } from "@wanderlust/engine/system/value-steps";
import { isValueStep, typeValueStep, valueStepProblem } from "./value-steps";
import { oneOfWords, partsIn } from "@wanderlust/engine/system/maps";
import { actionEventOf, ofAction, isPiece, goesAs, isEntityField, itemType, lineage, typeUses, heldWays, writeInputs, writeTarget } from "@wanderlust/contracts/diagram";
import { poisonDraft, type EffectDraft } from "./diagram-actions";
import { conditionConnection, defineCondition, type Definition } from "./conditions";
import { effectsIn } from "./effects";
import { caseProblem, IF_ELSE, typeCases, typeEnums } from "./cases";
import { editableDiagram, syncProperties } from "./properties";
import { listWords, ONE_OF_POSITION, PRIMITIVES, setFieldType, syncFieldTypes, valueProblem } from "./field-types";
import type { ConditionView, FilterView, FormulaView, Diagram, SystemView } from "@wanderlust/contracts";
import type { Card, Row, Wire } from "./diagram-types";
export type { Card, Row, Wire } from "./diagram-types";
export const uid = () => crypto.randomUUID();
export const groups = ["Fields", "Relationships", "Grants", "Publishes", "Handles", "Commands"] as const;
export function row(group: Row["group"], name: string, type = ""): Row {
  return { id: uid(), group, name, type };
}
export function entity(name: string, x: number, y: number, rows: Row[] = []): Card {
  return { id: uid(), name, position: { x, y }, kind: "entity", rows };
}
export const shapes: Record<string, [string, string]> = {
  "Read property": ["source:Any", ""],
  Filter: ["item:Any,condition:Boolean", "passed:Any"],
  "For each": ["collection:Any[]", "current:Any,done:Signal"],
  Collect: ["each:Any", "all:Any[]"],
  Condition: ["creature:Creature,area:Area", "result:Boolean"],
  Effect: ["", "effect:Effect"],
  "Request save": ["creature:Creature,effect:Effect", "pass:Signal,fail:Signal"],
  "Change value": ["target:Any,when:Signal,if:Boolean,value:Any", "changed:Signal"],
  "Apply effect": ["when:Signal,target:Creature,effect:Effect", "applied:Signal"],
  "Ask player": ["player:Player", "yes:Signal,no:Signal"],
  "Publish event": ["when:Signal,if:Boolean", "published:Signal,when handled:Signal"],
  Create: ["", "created:Any"],
  "Give command": ["when:Signal,if:Boolean,to:Any", "done:Signal"],
  Refuse: ["when:Signal,if:Boolean", ""],
  Round: ["value:Number", "result:Number"],
  Calculate: ["first:Number,second:Number", "value:Number"],
  "Roll dice": ["formula:Dice formula", "total:Number"],
  "Make dice": ["count:Number,sides:Number", "formula:Dice formula"],
  Total: ["list:Any[]", "total:Any"],
  "Join lists": ["first:Any[],second:Any[]", "all:Any[]"],
  "Is a": ["thing:Any", "is:Boolean,as:Any,false:Boolean"],
  "Is set": ["value:Any", "value:Any,is set:Boolean,false:Boolean"],
  ...Object.fromEntries(COMPARISONS.map((c) => { const [a, b] = c.inputs, type = c.inclusive ? "Number" : "Any", of = `${a}:${type},${b}:${isIn(c) ? "Any[]" : type}`; return [c.title, [of, "result:Boolean," + of + ",false:Boolean"]]; })),
  "Look up": ["in:Any,for:Any", "value:Any"],
  "All of": ["test 1:Boolean", "result:Boolean,false:Boolean"],
  "At least one of": ["test 1:Boolean", "result:Boolean,false:Boolean"],
  "None of": ["test 1:Boolean", "result:Boolean,false:Boolean"],
  "Use a default": ["value:Any,default:Any", "value:Any"],
  "Pick by value": ["value:Any,otherwise:Any,when yes:Any", "value:Any"],
  "At least one item": ["item:Any,condition:Boolean", "result:Boolean,false:Boolean"],
  "Every item": ["item:Any,condition:Boolean", "result:Boolean,false:Boolean"],
  "No item": ["item:Any,condition:Boolean", "result:Boolean,false:Boolean"],
  "First match": ["item:Any,condition:Boolean", "match:Any"],
  "How many": ["list:Any[]", "count:Number"],
  Constant: ["", "value:Number"],
  "Only if": ["when:Signal,if:Boolean", "yes:Signal"],
  [IF_ELSE]: ["value:Any,case 1:Any", "then 1:Boolean,else:Boolean"],
  Enum: ["", "values:Any"],
  Select: ["enum:Enum", "value:Any"],
  "Position of": ["thing:Any", "position:Position"],
  "Feet between": ["from:Position,to:Position", "feet:Number"],
  "Point toward": ["from:Position,toward:Position,feet:Number", "position:Position"],
  "Point away": ["from:Position,away from:Position,feet:Number", "position:Position"],
  "Ask to move": ["when:Signal,if:Boolean,mover:Any,to:Position,at most:Number", "moved:Signal"],
  "Request Roll": ["when:Signal,if:Boolean,roll:Dice formula,who:Any", "rolled:Signal,total:Number"],
  "Interrupt Action": ["when:Signal,if:Boolean,action:Any", "interrupted:Signal"],
  "Set Order": ["when:Signal,if:Boolean,who:Any,order:Number", "set:Signal"],
  End: ["when:Signal", ""],
};
/** The system's own words for a type, as the canvas names it. An event is about a creature, whatever kind of one it is. */
const TYPE_NAMES: Record<string, string> = { int: "Number", text: "Text", bool: "Boolean", diceFormula: "Dice formula", position: "Position", area: "Area", line: "Line", character: "Creature", creature: "Creature" };
export function ports(group: "Inputs" | "Outputs", spec: string) {
  return partsIn(spec).map(({ name, type }) => row(group, name, TYPE_NAMES[type] ?? (type || "Any")));
}
export function step(op: string, x: number, y: number): Card {
  const [a, b] = shapes[op];
  const action = op === "Request save" ? "save" : op === "Apply effect" ? "apply" : op === "Change value" ? "write" : undefined;
  return { ...entity(op, x, y, [...ports("Inputs", a), ...ports("Outputs", b)]), kind: "step", operation: op,
    ...(action ? { action } : {}),
    ...(op === "Constant" ? { number: 0 } : op === "Calculate" ? { math: "+" as const } : op === "Round" ? { round: "down" as const } : {}),
    ...(op === "Pick by value" ? { rows: [...ports("Inputs", a).map((r, i) => (i === 2 ? { ...r, pick: YES } : r)), ...ports("Outputs", b)] } : {}),
    ...(op === "Filter" ? { filterBy: "item" as const } : {}),
    ...(op === "For each" ? { each: true as const } : {}) };
}
export function effectUse(def: EffectDraft, x: number, y: number): Card {
  return { ...step("Effect", x, y), effectId: def.id, name: def.name };
}
export function conditionUse(def: Definition, x: number, y: number): Card {
  return { ...step("Condition", x, y), conditionId: def.id, name: def.name };
}
/** One of the system's conditions as a single block: its inputs and a yes/no result, whatever its test holds. */
export function conditionCard(c: Pick<ConditionView, "id" | "name" | "inputs">, x: number, y: number): Card {
  return { ...entity(c.name, x, y, [...c.inputs.map((i) => row("Inputs", i.name, i.canvas)), row("Outputs", "result", "Boolean"), row("Outputs", NO, "Boolean")]),
    kind: "step", operation: "Condition", condition: c.id };
}
/** One of the system's filters as a single block: its inputs, and every match or the first. */
export function filterCard(f: Pick<FilterView, "id" | "name" | "inputs" | "output">, x: number, y: number): Card {
  return { ...entity(f.name, x, y, [...f.inputs.map((i) => row("Inputs", i.name, i.canvas)), row("Outputs", f.output.name, f.output.type)]),
    kind: "step", operation: "Filter list", filter: f.id };
}
/** One of the system's drawn formulae as a single block: its inputs, and what it comes to. */
export function formulaCard(f: Pick<FormulaView, "id" | "name" | "inputs" | "output">, x: number, y: number): Card {
  const { filter, ...card } = filterCard(f, x, y);
  return { ...card, ...(f.output.type === "Boolean" ? { rows: [...card.rows, row("Outputs", NO, "Boolean")] } : {}), operation: "Formula", formula: filter };
}
export function enumCard(name: string, x: number, y: number, list?: SystemView["enums"][number]): Card {
  return { ...entity(list?.name ?? name, x, y, list?.values.map((v) => row("Values", v.value))), kind: "enum",
    ...(list ? { list: list.id } : {}) };
}
/** Names an enum's value, or puts a new one of that name there. Why not, when it can't be. */
export function nameValue(card: Card, at: number, name: string, fresh = false): string | undefined {
  const was = card.rows[at]?.name;
  if (fresh) card.rows.splice(at, 0, row("Values", name)); else card.rows[at]!.name = name;
  const problem = valueProblem(card);
  if (problem) { if (fresh) card.rows.splice(at, 1); else card.rows[at]!.name = was!; }
  return problem;
}
export function moveValue(card: Card, at: number, by: number) {
  const [v] = card.rows.splice(at, 1);
  if (v) card.rows.splice(at + by, 0, v);
}
export function removeValue(card: Card, id: string) { card.rows = card.rows.filter((r) => r.id !== id); }
export function fromSystem(sys: Pick<SystemView, "kinds" | "attributes"> & Partial<Pick<SystemView, "enums">>): Diagram {
  const cards: Card[] = sys.kinds.map((k, i) => ({
    ...entity(k.name, (i % 3) * 390, Math.floor(i / 3) * 850, [
      ...k.fields.map((f) => row(f.link ? "Relationships" : "Fields", f.name, f.type)),
      ...(k.id === "character" ? sys.attributes.map((a) => row("Fields", a.name, "Number")) : []),
      ...k.events.map((e) =>
        row(
          "Publishes",
          e.phrase,
          [...e.roles.map((r) => r.role + ":" + r.kind), ...e.fields.map((f) => f.field + ":" + f.type)]
            .join(", ")
            .slice(0, 160),
        ),
      ),
    ]),
    id: k.id,
  }));
  for (const card of cards)
    for (const r of card.rows) if (r.group === "Relationships") {
      const target = r.type.replace(/\[\]$/, "");
      r.ref = cards.find((c) => c.id === target)?.id;
    }
  // The system's own words for a type become the canvas's, and the lists its fields use are drawn beside them.
  const doc: Diagram = { version: 1, cards, wires: [] };
  const primitives: Record<string, (typeof PRIMITIVES)[number] | "Media" | "Color"> = { color: "Color", media: "Media", int: "Number", text: "Text", bool: "Boolean", diceFormula: "Dice formula", position: "Position", area: "Area", line: "Line" };
  let y = 0;
  for (const r of cards.flatMap((c) => c.rows)) {
    if (r.group !== "Fields") continue;
    const id = r.type.replace(/\?$/, "");
    const list = sys.enums?.find((e) => e.id === id);
    if (Object.hasOwn(primitives, id)) setFieldType(doc, r, { kind: "primitive", name: primitives[id] });
    else if (list) {
      let card = doc.cards.find((c) => c.list === id);
      if (!card) {
        card = { ...enumCard("", 1170, y, list), id: "enum:" + id };
        y += 160 + card.rows.length * 28;
        doc.cards.push(card);
      }
      setFieldType(doc, r, { kind: "enum", id: card.id });
    } else if (sys.kinds.some((k) => k.id === id)) setFieldType(doc, r, { kind: "entity", id });
  }
  return doc;
}
export function compatible(a: string, b: string, cards: Card[] = []) {
  return goesAs(cards, a, b) || a === "Any" || b === "Any" || (a.endsWith("[]") && b.endsWith("[]") && (a === "Any[]" || b === "Any[]"));
}
/** The rule for an event an entity handles, when it has one: handling it is enough to be said on its own. */
export const ruleFor = (doc: Diagram, handler: string) => doc.cards.find((c) => c.rule === handler);
// A binding owns a rule. Its context is a projection of this exact event and receiver.
export function bind(doc: Diagram, source: Card, event: Row, target: Card, name = event.name) {
  // One it already says it handles, and has no rule for yet, gets this one.
  const said = target.rows.find((r) => r.group === "Handles" && r.event === event.id && r.ref === source.id && !ruleFor(doc, r.id));
  const handler = said ?? { ...row("Handles", name), event: event.id, ref: source.id };
  handler.name = name;
  if (!said) target.rows.push(handler);
  const context: Card = {
    ...entity(
      name,
      target.position.x + 405,
      target.position.y + doc.cards.filter((c) => c.rule && target.rows.some((r) => r.id === c.rule)).length * 320,
      [
        row("Inputs", "event", "Event"),
        row("Outputs", "publisher", source.name),
        row("Outputs", "self", target.name),
        ...ports("Outputs", event.type),
        row("Outputs", "triggered", "Signal"),
      ],
    ),
    kind: "step",
    operation: "Handler",
    rule: handler.id,
  };
  doc.cards.push(context);
  doc.wires.push({
    id: uid(),
    source: target.id,
    sourceHandle: handler.id,
    target: context.id,
    targetHandle: context.rows[0].id,
  });
  return context;
}
/** Chooses what a Publish event publishes: its inputs become what that event carries. */
export function setPublish(doc: Diagram, card: Card, owner: Card, event: Row) {
  card.publish = { entity: owner.id, event: event.id };
  card.name = event.name;
  const kept = ports("Inputs", shapes["Publish event"][0]).map((p) => card.rows.find((r) => r.group === "Inputs" && r.name === p.name && r.type === p.type) ?? p);
  const carried = ports("Inputs", event.type).map((p) => card.rows.find((r) => r.group === "Inputs" && !kept.includes(r) && r.name === p.name && r.type === p.type) ?? p);
  card.rows = [...kept, ...carried, ...card.rows.filter((r) => r.group === "Outputs")];
  prune(doc);
}
/** Chooses the command a Give command gives: whose it is goes to "to", and the rest is what it carries. */
export function setCommand(doc: Diagram, card: Card, owner: Card, command: Row) {
  card.command = { entity: owner.id, command: command.id };
  card.name = command.name;
  const kept = ports("Inputs", shapes["Give command"][0]).map((p) => card.rows.find((r) => r.group === "Inputs" && r.name === p.name && r.type !== "Any" && p.name !== "to") ?? card.rows.find((r) => r.group === "Inputs" && r.name === p.name) ?? p);
  kept[2].type = owner.name;
  card.rows = [...kept, ...ports("Inputs", command.type).map((p) => card.rows.find((r) => r.group === "Inputs" && !kept.includes(r) && r.name === p.name && r.type === p.type) ?? p), ...card.rows.filter((r) => r.group === "Outputs")];
  prune(doc);
}
/** What a command does, drawn: it starts with who gives it, what it's given to and what it carries. The one it has, or a new one. */
export function implement(doc: Diagram, owner: Card, command: Row): Card {
  const had = ruleFor(doc, command.id);
  if (had) return had;
  const player = doc.cards.find((c) => c.app === "user")?.name ?? "Any";
  const card: Card = { ...entity(command.name, owner.position.x + 405, owner.position.y, [row("Inputs", "command", "Command"), row("Inputs", "available when", "Boolean"), row("Outputs", "player", player), row("Outputs", "self", owner.name), ...ports("Outputs", command.type), row("Outputs", "triggered", "Signal")]), kind: "step", operation: "Implementation", rule: command.id };
  doc.cards.push(card);
  return card;
}
/** The rules that give a command. */
export const commandUsers = (doc: Diagram, id: string) => [...new Set(doc.cards.filter((c) => c.command?.command === id).flatMap((c) => rulesAbove(doc, c.id)))];
/** A Publish event drawn before it could say when it was handled gets that output. */
export function withHandled(doc: Diagram): Diagram {
  const old = (c: Card) => c.operation === "Publish event" && !c.rows.some((r) => r.group === "Outputs" && r.name === "when handled");
  return doc.cards.some(old) ? { ...doc, cards: doc.cards.map((c) => (old(c) ? { ...c, rows: [...c.rows, { ...row("Outputs", "when handled", "Signal"), id: c.id + "-handled" }] } : c)) } : doc;
}
/** A step that gives one yes or no, drawn before it gave the opposite too, gets that output. What's connected stays on true. */
export function withFalse(doc: Diagram): Diagram {
  const old = (c: Card) => { const { yes, no } = answersOf(c); return !!yes && !no; };
  return doc.cards.some(old) ? { ...doc, cards: doc.cards.map((c) => (old(c) ? { ...c, rows: [...c.rows, { ...row("Outputs", NO, "Boolean"), id: c.id + "-false" }] } : c)) } : doc;
}
/** What a step gives, as it's shown: true and false together, in the place of its one yes or no. */
export function shownOutputs(c: Card): Row[] {
  const { yes, no } = answersOf(c), outs = c.rows.filter((r) => r.group === "Outputs");
  return outs.flatMap((r) => (r === no ? [] : r === yes && no ? [r, no] : [r]));
}
export const outputName = (c: Card | undefined, r: Row) => (c && answersOf(c).yes === r ? "true" : r.name);
/** One thing an event carries: its name, and its type as the canvas names it. */
export type Part = { name: string; type: string };
export const partsOf = (event: Row): Part[] => partsIn(event.type);
/** The entities an Is a can ask for: the kinds of what's connected, or the ones it can be one of. */
export function isaChoices(doc: Diagram, c: Card): { id: string; name: string }[] {
  const w = doc.wires.find((w) => w.target === c.id), type = (w && doc.cards.find((o) => o.id === w.source)?.rows.find((r) => r.id === w.sourceHandle)?.type) ?? "";
  const from = oneOfWords(type) ?? [type];
  return byName([...(from.length > 1 && from.includes(ONE_OF_POSITION.name) ? [ONE_OF_POSITION] : []), ...doc.cards.filter((o) => o.kind === "entity" && o.name !== type && lineage(doc.cards, o).some((k) => from.includes(k.name)))]);
}
/** Why something can't be connected to one of the steps that take several types, or nothing. */
export function takenProblem(doc: Diagram, out: Row, t: Card, input: Row, source = doc.cards.find((c) => c.rows.includes(out))): string | undefined {
  const words = listWords(out.type), of = itemType(doc.cards, out);
  if (t.operation === "Is set") return out.type === "Signal" ? "A signal says when something happens. Connect a value here." : undefined;
  if (isValueStep(t)) return valueStepProblem(doc, source, out, t, input);
  const comparison = comparisonCalled(t.operation);
  if (comparison) {
    if (out.type === "Signal") return "A signal says when something happens. Connect a value here.";
    const second = t.rows.indexOf(input) === 1, wired = doc.wires.find((w) => w.target === t.id && w.targetHandle !== input.id), other = wired && doc.cards.find((c) => c.id === wired.source)?.rows.find((r) => r.id === wired.sourceHandle)?.type;
    if (comparison.inclusive) return out.type === "Number" ? undefined : `${t.operation} takes two numbers, not ${words}.`;
    if (isIn(comparison) && second && !out.type.endsWith("[]")) return `${t.operation} looks in a list, not ${words}.`;
    if (!other) return undefined;
    const [a, b] = !isIn(comparison) ? [out.type, other] : second ? [other, out.type.slice(0, -2)] : [out.type, other.replace(/\[\]$/, "")];
    return compatible(a, b, doc.cards) || compatible(b, a, doc.cards) ? undefined : isIn(comparison) ? `${t.operation} looks for one of what the list holds: ${listWords(a)} and ${listWords(b)} differ.` : `${t.operation} takes two of the same type: ${listWords(a)} and ${listWords(b)} differ.`;
  }
  if (t.operation === IF_ELSE) return caseProblem(doc, t, input, out.type);
  if (t.operation === "Calculate") return ["Number", "Dice formula"].includes(out.type) ? undefined : `${words} can't be calculated with. Connect a Number or a Dice formula.`;
  if (t.operation === "Total") return of === "Number" || of === "Dice formula" ? undefined : `Total adds up a list of numbers or of Dice formulae, not ${words}.`;
  if (t.operation === "How many") return out.type.endsWith("[]") || out.type === "Any" ? undefined : `How many counts a list, not ${words}.`;
  if (t.operation !== "Join lists") return undefined;
  if (!out.type.endsWith("[]")) return `Combine lists takes two lists, not ${words}.`;
  const other = doc.wires.find((w) => w.target === t.id && w.targetHandle !== input.id), has = other && doc.cards.find((c) => c.id === other.source)?.rows.find((r) => r.id === other.sourceHandle)?.type;
  return has && has !== out.type ? `Combine lists takes two lists of the same thing: ${listWords(has)} and ${words} differ.` : undefined;
}
/** What an entity gets from what it's a kind of, each with where it's from. */
export const inherited = (doc: Diagram, card: Card) => lineage(doc.cards, card).slice(1).reverse().flatMap((from) => from.rows.filter((r) => r.group !== "Handles").map((r) => ({ from, r })));
/** The events it handles because what it's a kind of does. */
export const handledAbove = (doc: Diagram, card: Card) => lineage(doc.cards, card).slice(1).reverse().flatMap((from) => from.rows.filter((r) => r.group === "Handles").map((r) => ({ from, r })));
/** What an entity can be a kind of: anything but itself and its own kinds. */
export const parentChoices = (doc: Diagram, card: Card) => byName(doc.cards.filter((c) => c.kind === "entity" && c.app !== PLATFORM && !lineage(doc.cards, c).includes(card)));
/** The rules that react to an event or publish it, and the entities that handle it without one yet. */
export const eventUsers = (doc: Diagram, id: string) => [...new Set(doc.cards.flatMap((c) => [
  ...c.rows.filter((r) => r.group === "Handles" && r.event === id).map((r) => (ruleFor(doc, r.id) ? r.name : c.name)),
  ...(c.publish?.event === id ? rulesAbove(doc, c.id) : []),
]))];
/** The rules a step is part of, by name: the handlers its wires lead back to. */
function rulesAbove(doc: Diagram, id: string) {
  const seen = new Set([id]);
  for (const at of seen) for (const w of doc.wires) if (w.target === at) seen.add(w.source);
  const names = doc.cards.filter((c) => c.rule && seen.has(c.id)).map((c) => c.name);
  return names.length ? names : ["a Publish event step"];
}
/** Changes what an event carries, on every block that hears it or publishes it. What's kept stays connected. */
export function setParts(doc: Diagram, event: Row, parts: Part[]) {
  const before = partsOf(event);
  event.type = parts.map((p) => p.name + ":" + p.type).join(", ");
  const carried = (card: Card, group: "Inputs" | "Outputs", own: Row[]) => {
    const old = card.rows.filter((r) => r.group === group && !own.includes(r));
    return ports(group, event.type).map((p, i) => {
      const was = old.find((r) => r.name === p.name) ?? (before.length === parts.length ? old.find((r) => r.name === before[i].name) : undefined);
      return was ? { ...p, id: was.id } : p;
    });
  };
  for (const h of doc.cards.flatMap((c) => c.rows).filter((r) => r.group === "Handles" && r.event === event.id)) {
    const handler = doc.cards.find((c) => c.rule === h.id);
    if (!handler) continue;
    const triggered = handler.rows.find((r) => r.name === "triggered" && r.type === "Signal"), first = handler.rows.slice(0, 3);
    handler.rows = [...first, ...carried(handler, "Outputs", [...first, ...(triggered ? [triggered] : [])]), ...(triggered ? [triggered] : [])];
  }
  // A command's own implementation starts with four of its own.
  const does = event.group === "Commands" && ruleFor(doc, event.id);
  if (does) { const end = does.rows.at(-1)!, first = does.rows.slice(0, 4); does.rows = [...first, ...carried(does, "Outputs", [...first, end]), end]; }
  for (const c of doc.cards.filter((x) => x.publish?.event === event.id || x.command?.command === event.id)) {
    const own = c.command ? c.rows.slice(0, 3) : c.rows.filter((r) => r.group === "Inputs" && ((r.name === "when" && r.type === "Signal") || (r.name === "if" && r.type === "Boolean")));
    c.rows = [...own, ...carried(c, "Inputs", own), ...c.rows.filter((r) => r.group === "Outputs")];
  }
}
export function renameEvent(doc: Diagram, event: Row, name: string) {
  event.name = name;
  for (const c of doc.cards) if (c.publish?.event === event.id || c.command?.command === event.id || (event.group === "Commands" && c.rule === event.id)) c.name = name;
}
/** The drawing with what every system has: the app's own entities under their own names, and what's drawn by who gives a command and what the app's events carry. */
export function withOwn(before: Diagram): Diagram {
  const made = withBuiltIns(before), doc = structuredClone(made) as Diagram, was = before.cards.find((c) => c.app === "user" || c.app === "player")?.name;
  for (const c of doc.cards) {
    const name = BUILT_NAMES[c.app as BuiltIn];
    // One the designer had under another name takes the app's, unless something else has that.
    if (name && c.name !== name && !doc.cards.some((o) => o !== c && o.kind !== "step" && o.name.trim().toLowerCase() === name.toLowerCase())) renameCard(doc, c, name);
  }
  const user = doc.cards.find((c) => c.app === "user")!.name;
  for (const c of doc.cards) if (c.operation === "Implementation") for (const r of c.rows) if (r.group === "Outputs" && r.name === "player" && (r.type === "Any" || r.type === was)) r.type = user;
  syncFieldTypes(doc);
  syncOwn(doc);
  return JSON.stringify(doc.cards) === JSON.stringify(before.cards) ? before : doc;
}
/** What the app's events, and Platform's lists and commands, say now. */
function syncOwn(doc: Diagram) {
  for (const { id, parts } of doc.cards.some((c) => c.app === "run") ? carried(doc) : []) {
    const event = doc.cards.flatMap((c) => c.rows).find((r) => r.id === id);
    if (event && event.type !== parts.map((p) => p.name + ":" + p.type).join(", ")) setParts(doc, event, parts);
  }
}
/** Renames an entity or enum, and the word for it everywhere on the canvas. */
export function renameCard(doc: Diagram, card: Card, name: string) {
  const old = card.name, now = (type: string) => (type === old ? name : type === old + "[]" ? name + "[]" : oneOfWords(type)?.includes(old) ? "One of " + oneOfWords(type)!.map((t) => (t === old ? name : t)).join(", ") : type);
  card.name = name;
  for (const c of doc.cards) for (const r of c.rows) if (r.group === "Grants" && r.ref === card.id) r.name = name;
  for (const c of doc.cards) for (const r of c.rows) r.type = r.group === "Publishes" || r.group === "Commands" ? partsOf(r).map((p) => p.name + ":" + now(p.type)).join(", ") : now(r.type);
}
export function subscriptions(doc: Diagram): Wire[] {
  return doc.cards.flatMap((c) =>
    c.rows.flatMap((r) =>
      r.group === "Handles" && r.ref && r.event
        ? [{ id: r.id, source: r.ref, sourceHandle: r.event, target: c.id, targetHandle: r.id }]
        : [],
    ),
  );
}
/** Where a wire let go anywhere on a node goes: an event, a relationship or an action it grants is for the entity itself, not one of its ports. */
export function portUnder(onRules: boolean, from: Card | undefined, port: string | null | undefined, over: Card | undefined): string | undefined {
  const group = from?.rows.find((r) => r.id === port)?.group;
  if (over?.kind !== "entity") return undefined;
  if (onRules) return group === "Publishes" ? "new" : undefined;
  return from?.kind === "entity" && (port === "new" || port === "grant" || group === "Publishes" || group === "Relationships" || group === "Grants") ? "entity" : undefined;
}
/** An event dragged to an entity that handles it. That's all it says: its rule can come later. Why not, when it can't be. */
export function handleEvent(doc: Diagram, source: Card, event: Row, target: Card): string | undefined {
  if (target.kind !== "entity") return "Only an entity can handle an event.";
  if (target.rows.some((r) => r.group === "Handles" && r.event === event.id && r.ref === source.id)) return `${target.name} already handles “${event.name}”.`;
  target.rows.push({ ...row("Handles", event.name), event: event.id, ref: source.id });
}
/** A rule for an event an entity already handles, called after the event. */
export function addRule(doc: Diagram, handler: string): Card | undefined {
  const target = doc.cards.find((c) => c.rows.some((r) => r.id === handler)), said = target?.rows.find((r) => r.id === handler), source = doc.cards.find((c) => c.id === said?.ref), event = source?.rows.find((r) => r.id === said?.event);
  return target && source && event && bind(doc, source, event, target, doc.cards.some((c) => c.rule && c.name === event.name) ? `${event.name} · ${target.name}`.slice(0, 100) : event.name);
}
/** The blocks that are only in the rule of this handler: without it, they'd be in none. */
export function blocksOf(doc: Diagram, handler: string): Card[] {
  const steps = doc.cards.filter((c) => c.kind === "step"), rule = steps.find((c) => c.rule === handler);
  const reached = (from: Card[]) => {
    const found = new Set(from.map((c) => c.id));
    for (const id of found) for (const w of doc.wires) for (const next of w.source === id ? [w.target] : w.target === id ? [w.source] : []) if (next !== rule?.id && steps.some((c) => c.id === next)) found.add(next);
    return found;
  };
  if (!rule) return [];
  const mine = reached([rule]), others = reached(steps.filter((c) => c.rule && c !== rule));
  return steps.filter((c) => c !== rule && mine.has(c.id) && !others.has(c.id));
}
/** An entity stops handling an event: its rule goes, with the blocks only that rule has. */
export function stopHandling(doc: Diagram, handler: string) {
  const gone = new Set(blocksOf(doc, handler));
  doc.cards = doc.cards.filter((c) => !gone.has(c) && c.rule !== handler);
  for (const c of doc.cards) c.rows = c.rows.filter((r) => r.id !== handler);
  prune(doc);
}
export function prune(doc: Diagram) {
  for (const c of doc.cards)
    c.rows = c.rows.filter(
      (r) => !r.ref || c.kind === "step" || doc.cards.some((s) => s.id === r.ref && (!r.event || s.rows.some((v) => v.id === r.event))),
    );
  doc.cards = doc.cards.filter((c) => !c.rule || doc.cards.some((t) => t.rows.some((r) => r.id === c.rule)));
  const exists = (id: string, port: string) => doc.cards.some((c) => c.id === id && c.rows.some((r) => r.id === port));
  doc.wires = doc.wires.filter((w) => exists(w.source, w.sourceHandle) && exists(w.target, w.targetHandle));
  syncFieldTypes(doc);
  syncOwn(doc);
  // What an entity starts with goes with the fields, keys and entities it's about, and so does what's in use.
  for (const c of doc.cards) {
    for (const r of c.rows) { if (r.inUse && !canBeInUse(r)) delete r.inUse; if (r.grantor && !canBeGrantor(doc, c, r)) delete r.grantor; }
    if (!c.values) continue;
    const fields = startsOf(doc, c, true);
    c.values = Object.fromEntries(Object.entries(c.values).filter(([k, v]) => canStart(fields.find((f) => f.key === k), v)));
    if (!Object.keys(c.values).length) delete c.values;
  }
  syncProperties(doc, (a, b) => compatible(a, b, doc.cards));
  for (const c of doc.cards.filter((c) => c.mutation)) {
    const root = writeTarget(doc, c), m = c.mutation!;
    if ("held" in m) {
      const r = root && lineage(doc.cards, root).find((o) => o.id === m.owner)?.rows.find((r) => r.id === m.field && isEntityField(r));
      if (r && heldWays(r).includes(m.way)) m.type = r.type; else delete c.mutation;
      continue;
    }
    if (!root || !lineage(doc.cards, root).some((o) => o.id === m.owner && o.rows.some((r) => r.id === m.field && r.type === m.type && isEntityField(r))))
      delete c.mutation;
  }
  // Upstream ports can change type in the inspector after a valid connection.
  const cards = new Map(doc.cards.map((c) => [c.id, c]));
  for (const loop of doc.cards.filter((c) => c.each)) {
    const w = doc.wires.find((w) => w.target === loop.id);
    const out = w && cards.get(w.source)?.rows.find((r) => r.id === w.sourceHandle);
    loop.rows[1].type = (out && itemType(doc.cards, out)) ?? "Any";
  }
  // One from each in, a list of them out; lists are joined into one.
  for (const all of doc.cards.filter((c) => c.operation === "Collect")) {
    const w = doc.wires.find((w) => w.target === all.id), type = (w && cards.get(w.source)?.rows.find((r) => r.id === w.sourceHandle)?.type) ?? "Any";
    all.rows[0].type = type;
    all.rows[1].type = type.replace(/(\[\])?$/, "[]");
  }
  // One item in, the same one out: it takes the type of what's first connected.
  for (const gate of doc.cards.filter((c) => c.filterBy === "item")) {
    const w = doc.wires.find((w) => w.target === gate.id && w.targetHandle === gate.rows[0].id);
    if (!w || gate.rows[0].type === "Any") gate.rows[0].type = gate.rows[2].type = (w && cards.get(w.source)?.rows.find((r) => r.id === w.sourceHandle)?.type) ?? "Any";
  }
  // A Create takes what its entity's fields hold now.
  for (const c of doc.cards.filter((c) => c.operation === "Create")) {
    const of = cards.get(c.isa ?? "");
    if (!of) { delete c.isa; c.rows = c.rows.filter((r) => r.group === "Outputs"); c.rows[0].type = "Any"; continue; }
    const fields = lineage(doc.cards, of).reverse().flatMap((k) => k.rows.filter((r) => r.group === "Fields" && (r.fieldType?.kind === "list" ? r.fieldType.of : r.fieldType)?.kind !== "condition"));
    c.rows = [...fields.map((f) => ({ ...(c.rows.find((r) => r.group === "Inputs" && r.ref === f.id) ?? { id: uid(), group: "Inputs" as const, ref: f.id }), name: f.name, type: f.fieldType?.kind === "list" ? f.type.replace(/^List of /, "") + "[]" : f.type })), ...c.rows.filter((r) => r.group === "Outputs")];
    c.rows.at(-1)!.type = of.name;
  }
  const given = (c: Card, i: number) => { const w = doc.wires.find((w) => w.target === c.id && w.targetHandle === c.rows[i].id); return w && cards.get(w.source)?.rows.find((r) => r.id === w.sourceHandle); };
  typeEnums(doc);
  // What these give follows from what's connected. A few passes, since one can feed another.
  const shaped = doc.cards.filter((c) => ["Calculate", "Total", "Join lists", "Is a", "Constant", "Is set", IF_ELSE].includes(c.operation ?? "") || isValueStep(c) || comparisonCalled(c.operation));
  for (const _ of shaped) for (const c of shaped) {
    if (c.operation === IF_ELSE) typeCases(doc, c);
    const comparison = comparisonCalled(c.operation);
    if (comparison && !comparison.inclusive) {
      // Each side is what's connected to it; one that isn't yet takes what the other has.
      const [a, b] = [given(c, 0)?.type, given(c, 1)?.type], list = isIn(comparison);
      c.rows[0].type = c.rows[3].type = a ?? (list ? b?.replace(/\[\]$/, "") : b) ?? "Any";
      c.rows[1].type = c.rows[4].type = b ?? (list ? a && a + "[]" : a) ?? (list ? "Any[]" : "Any");
    }
    if (c.operation === "Is set") c.rows[0].type = c.rows[1].type = given(c, 0)?.type ?? "Any";
    if (isValueStep(c)) typeValueStep(doc, c);
    if (c.operation === "Constant") c.rows[0].type = typeof c.said === "string" ? "Text" : c.said !== undefined ? "Boolean" : c.dice === undefined ? "Number" : "Dice formula";
    if (c.operation === "Calculate") {
      for (const i of [0, 1]) c.rows[i].type = given(c, i)?.type === "Dice formula" ? "Dice formula" : "Number";
      c.rows[2].type = c.rows[0].type === "Dice formula" ? c.rows[0].type : c.rows[1].type;
    }
    if (c.operation === "Total") { const from = given(c, 0); c.rows[1].type = (from && itemType(doc.cards, from)) ?? "Any"; }
    if (c.operation === "Join lists") c.rows[2].type = (given(c, 0) ?? given(c, 1))?.type ?? "Any[]";
    if (c.operation === "Is a") {
      const from = given(c, 0);
      if (from && !isaChoices(doc, c).some((o) => o.id === c.isa)) delete c.isa;
      c.rows[2].type = (c.isa === ONE_OF_POSITION.id ? ONE_OF_POSITION : doc.cards.find((o) => o.id === c.isa))?.name ?? "Any";
    }
  }
  doc.wires = doc.wires.filter((w) => exists(w.source, w.sourceHandle) && exists(w.target, w.targetHandle));
  // A change takes what its field holds, and the key it's under in a map.
  for (const c of doc.cards.filter((c) => c.action === "write" && c.rows[2]?.name === "if")) {
    const takes = c.mutation ? writeInputs(doc, c.mutation) : ["value:Any"];
    c.rows.splice(3, c.rows.length - 4, ...takes.map((t) => { const at = t.indexOf(":"), name = t.slice(0, at), had = c.rows.find((r) => r.group === "Inputs" && r.name === name); return { ...(had ?? { id: uid(), group: "Inputs" as const, name }), type: t.slice(at + 1) }; }));
  }
  doc.wires = doc.wires.filter((w) => exists(w.source, w.sourceHandle) && exists(w.target, w.targetHandle));
  doc.wires = doc.wires.filter((w) => {
    const s = cards.get(w.source)!, t = cards.get(w.target)!;
    if (!isPiece(t) && !t.conditionId && !t.filterBy && !t.each) {
      if (!s.each && !isPiece(s) && !s.conditionId && s.filterBy !== "item") return true;
      return compatible(s.rows.find((r) => r.id === w.sourceHandle)!.type, t.rows.find((r) => r.id === w.targetHandle)!.type, doc.cards);
    }
    return conditionConnection(s, s.rows.find((r) => r.id === w.sourceHandle)!,
      t, t.rows.find((r) => r.id === w.targetHandle)!, doc.cards);
  });
}
function insideDefinition(library: Definition[]) {
  const base = "Creature in Area";
  let name = base;
  for (let i = 2; ; i++) {
    const found = library.find((d) => d.name.toLowerCase() === name.toLowerCase());
    if (!found) return defineCondition(name);
    if (!found.test.negate) return found;
    name = base + " (" + i + ")";
  }
}

// Identify the exact legacy chain by wire endpoints. Never infer ownership
// from display names or mutate a predicate shared by another filter.
function legacyChain(doc: Diagram, filter: Card) {
  if (filter.operation !== "Filter" || filter.filterBy === "item" || filter.rows.length !== 3) return;
  const [list, test, matches] = filter.rows;
  const predicate = filter.filterBy === "condition";
  if (list.name !== "list" || matches.name !== "matches" || test.name !== (predicate ? "condition" : "area")) return;
  const only = (ws: Wire[]) => ws.length === 1 ? ws[0] : undefined;
  const input = (c: Card, r: Row) => only(doc.wires.filter((w) => w.target === c.id && w.targetHandle === r.id));
  const from = (w: Wire) => doc.cards.find((s) => s.id === w.source);
  const output = (w: Wire) => from(w)?.rows.find((r) => r.id === w.sourceHandle && r.group === "Outputs");
  const participants = input(filter, list), binding = input(filter, test);
  const collection = only(doc.wires.filter((w) => w.source === filter.id));
  if (!participants || output(participants)?.type !== "Creature[]" || !binding ||
      !collection || collection.sourceHandle !== matches.id) return;
  const loop = doc.cards.find((c) => c.id === collection.target);
  if (loop?.operation !== "For each" || loop.rows.length !== 3 || loop.rows[0].name !== "collection" ||
      loop.rows[1].name !== "current" || loop.rows[2].name !== "done" || input(loop, loop.rows[0]) !== collection) return;
  const use = predicate ? from(binding) : undefined;
  if (predicate && (!use?.conditionId || use.rows.length !== 2 || use.rows[1].id !== binding.sourceHandle ||
      doc.wires.filter((w) => w.source === use.id).length !== 1)) return;
  const area = use ? input(use, use.rows[0]) : binding;
  if (!area || output(area)?.type !== "Area") return;
  const consumers = doc.wires.filter((w) => w.source === loop.id && w.sourceHandle === loop.rows[1].id);
  if (consumers.some((w) => {
    const target = doc.cards.find((c) => c.id === w.target);
    const port = target?.rows.find((r) => r.id === w.targetHandle);
    return !port || !["Creature", "Any"].includes(port.type) || target === use || target === filter;
  })) return;
  return { loop, participants, collection, area, binding, use, consumers };
}

export function canUpgradeFilter(doc: Diagram, c: Card) {
  return !!legacyChain(doc, c);
}

export function upgradeFilter(doc: Diagram, filter: Card) {
  const chain = legacyChain(doc, filter);
  if (!chain) return;
  const { loop, participants, collection, area, binding, consumers } = chain;
  let use = chain.use;
  if (use) {
    use.rows.unshift(row("Inputs", "creature", "Creature"));
    Object.assign(use.rows[2], { name: "result", type: "Boolean" });
  } else {
    const def = insideDefinition(doc.conditions ?? []);
    if (!doc.conditions?.some((d) => d.id === def.id)) (doc.conditions ??= []).push(def);
    use = conditionUse(def, filter.position.x + 370, filter.position.y + 370);
    doc.cards.push(use);
    Object.assign(area, { target: use.id, targetHandle: use.rows[1].id });
  }
  [loop.position, filter.position] = [filter.position, loop.position];
  loop.each = true;
  loop.rows[0].type = "Any[]";
  loop.rows[1].type = "Creature";
  filter.filterBy = "item";
  filter.rows = step("Filter", 0, 0).rows.map((r, i) => ({ ...r, id: filter.rows[i].id }));
  Object.assign(participants, { target: loop.id, targetHandle: loop.rows[0].id });
  Object.assign(collection, { source: loop.id, sourceHandle: loop.rows[1].id, target: filter.id, targetHandle: filter.rows[0].id });
  doc.wires.push({ id: uid(), source: loop.id, sourceHandle: loop.rows[1].id, target: use.id, targetHandle: use.rows[0].id });
  if (binding === area)
    doc.wires.push({ id: uid(), source: use.id, sourceHandle: use.rows[2].id, target: filter.id, targetHandle: filter.rows[1].id });
  for (const wire of consumers) Object.assign(wire, { source: filter.id, sourceHandle: filter.rows[2].id });
}

export function example(library: Definition[] = [], effects: EffectDraft[] = []): Diagram {
  const poisonDef = poisonDraft(effects);
  const def = insideDefinition(library);
  const round = row("Publishes", "Round started", "participants:Creature[]");
  const plate = row("Publishes", "Plate pressed", "visitor:Creature");
  const encounter = entity("Encounter", 0, 0, [
    row("Fields", "roundNumber", "Number"),
    row("Relationships", "participants", "Creature[]"),
    round,
    row("Publishes", "Round ended"),
  ]);
  const pressure = entity("Pressure plate", 0, 475, [row("Fields", "pressed", "Boolean"), plate]);
  const trap = entity("Trap", 410, 135, [
    row("Fields", "active", "Boolean"),
    row("Fields", "roundsRemaining", "Number"),
    row("Relationships", "cloud", "Gas cloud"),
    row("Publishes", "Trap activated"),
  ]);
  const cloud = entity("Gas cloud", 410, 790, [row("Fields", "area", "Area")]);
  trap.rows[2].ref = cloud.id;
  const attrs = entity(
    "Attributes",
    820,
    940,
    ["Strength", "Agility", "Fortitude"].map((n) => row("Fields", n, "Number")),
  );
  const creature = entity("Creature", 0, 950, [
    row("Fields", "health", "Number"),
    { ...row("Relationships", "attributes", "Attributes"), ref: attrs.id },
    row("Publishes", "Health changed", "health:Number"),
  ]);
  encounter.rows[1].ref = creature.id;
  const d: Diagram = { version: 1, conditions: [def], effects: [poisonDef], cards: [encounter, pressure, trap, cloud, attrs, creature], wires: [] };
  const ctx = bind(d, encounter, round, trap, "Resolve gas exposure");
  const activate = bind(d, pressure, plate, trap, "Activate trap");
  activate.position.y = 700;
  const read = step("Read property", 1190, 450);
  read.name = "Read cloud";
  read.rows = [row("Inputs", "trap", "Trap"), row("Outputs", "area", "Area")];
  const condition = conditionUse(def, 1570, 280);
  const filter = step("Filter", 1950, 130);
  filter.name = "Inside cloud?";
  filter.rows[0].type = filter.rows[2].type = "Creature";
  const loop = step("For each", 1190, 80),
    save = step("Request save", 2710, 130);
  const effect = effectUse(poisonDef, 2320, 870);
  const write = step("Change value", 1200, 900);
  write.mutation = { owner: trap.id, field: trap.rows[0].id, type: "Boolean", way: "becomes", value: true };
  write.rows[3].type = "Boolean";
  loop.rows[1].type = "Creature";
  d.cards.push(loop, read, condition, filter, effect, save, write);
  function link(a: Card, x: string, b: Card, y: string) {
    d.wires.push({
      id: uid(),
      source: a.id,
      target: b.id,
      sourceHandle: a.rows.find((r) => r.name === x)!.id,
      targetHandle: b.rows.find((r) => r.name === y)!.id,
    });
  }
  link(ctx, "participants", loop, "collection");
  link(ctx, "self", read, "trap");
  link(loop, "current", condition, "creature");
  link(loop, "current", filter, "item");
  link(read, "area", condition, "area");
  link(condition, "result", filter, "condition");
  link(filter, "passed", save, "creature");
  link(effect, "effect", save, "effect");
  const resist = step("End", 3110, 80);
  resist.name = "Resisted";
  const poison = step("Apply effect", 3110, 400);
  d.cards.push(resist, poison);
  link(save, "pass", resist, "when");
  link(save, "fail", poison, "when");
  link(filter, "passed", poison, "target");
  link(effect, "effect", poison, "effect");
  link(activate, "self", write, "target");
  link(activate, "triggered", write, "when");
  finishApplication(d, poison);
  return editableDiagram(d);
}

// Traverse steps only. A shared receiver or publisher does not join sibling rules.
export function rulesView(doc: Diagram, selected: string, showAll = false) {
  // A command and its implementation belong together as an event's handler and its rule do.
  const every = subscriptions(doc), bindings = [...every.filter((w) => ruleFor(doc, w.id)), ...doc.cards.flatMap((c) => c.rows.filter((r) => r.group === "Commands" && ruleFor(doc, r.id)).map((r) => ({ id: r.id, source: c.id, sourceHandle: r.id, target: c.id, targetHandle: r.id })))];
  const all = { cards: doc.cards.filter((c) => c.kind !== "enum"), wires: [...every, ...doc.wires], focused: false };
  if (showAll || !bindings.length) return all;

  const steps = doc.cards.filter((c) => c.kind === "step");
  const neighbors = new Map(steps.map((c) => [c.id, new Set<string>()]));
  for (const w of doc.wires) {
    if (!neighbors.has(w.source) || !neighbors.has(w.target)) continue;
    neighbors.get(w.source)!.add(w.target);
    neighbors.get(w.target)!.add(w.source);
  }
  const binding = bindings.find((w) => w.target === selected) ?? bindings.find((w) => w.source === selected);
  const start = neighbors.has(selected) ? selected : steps.find((c) => c.rule === (binding ?? bindings[0]).id)?.id;
  if (!start) return all;
  const reached = (...from: string[]) => {
    const found = new Set(from);
    for (const id of found) for (const next of neighbors.get(id) ?? []) found.add(next);
    return found;
  };
  // Steps no rule reaches yet belong to the rule that's open, so they can be connected there.
  const placed = reached(...steps.filter((c) => c.rule).map((c) => c.id));
  const visible = new Set([...reached(start), ...steps.filter((c) => !placed.has(c.id)).map((c) => c.id)]);
  const handlers = new Set(steps.filter((c) => visible.has(c.id) && c.rule).map((c) => c.rule));
  if (!handlers.size) return all;

  const events = bindings.filter((w) => handlers.has(w.id));
  for (const w of events) {
    visible.add(w.source);
    visible.add(w.target);
  }
  const wires = [...events.filter((w) => w.source !== w.target || w.sourceHandle !== w.targetHandle), ...doc.wires.filter((w) => visible.has(w.source) && visible.has(w.target))];
  const ports = new Set([...events, ...wires].flatMap((w) => [w.sourceHandle, w.targetHandle]));
  const cards = doc.cards.filter((c) => visible.has(c.id)).map((c) => ({
    ...c,
    rows: c.rows.filter((r) => c.kind === "step" || ports.has(r.id) || (c.id === selected && r.property)),
  }));
  return { cards, wires, focused: true };
}

/**
 * What the rule canvas is on now, to give rulesView: the rule it was on, or that of something chosen elsewhere. It's known by the
 * rule's own first step, which stays while anything else on it is removed. Choosing what's no longer there moves nothing.
 */
export function ruleShown(doc: Diagram, was: string, selected: string) {
  const here = rulesView(doc, was), moved = !here.cards.some((c) => c.id === selected) && doc.cards.some((c) => c.id === selected);
  const at = moved ? selected : was, view = moved ? rulesView(doc, at) : here;
  return (view.focused && view.cards.find((c) => c.rule)?.id) || at;
}

// The operation is the visual vocabulary. Instance names are editable annotations.
// Reserve the standard port groups even when focus hides unconnected handles.
export function cardPresentation(card: Card) {
  if (card.kind !== "step") return { title: card.name || "Untitled", detail: "", slots: undefined };
  const title = card.operation || "Step";
  const [inputs, outputs] = Object.hasOwn(shapes, title) ? shapes[title] : ["", ""];
  const count = (g: string) => card.rows.filter((r) => r.group === g).length;
  const slots = isPiece(card) || card.publish ? { Inputs: count("Inputs"), Outputs: answersOf(card).no ? 2 : 1 } : {
    Inputs: title === "Handler" ? 1 : inputs.split(",").filter(Boolean).length,
    // A property read may expose several selected values, as in the trap example.
    Outputs: Math.max(title === "Read property" || title === "Handler" ? 2 : 0, outputs.split(",").filter(Boolean).length),
  };
  return { title: stepTitle(title, card.math), detail: card.name === title ? "" : card.name, slots };
}

// Only offer the previous poison example's exact local chain. Keep the
// original cloud field and any other consumers of the old output.
export function poisonChain(doc: Diagram, selected: Card) {
  if (selected.action || !["Request save", "Apply effect"].includes(selected.operation ?? "")) return;
  const incoming = (c: Card, name: string) => {
    const port = c.rows.find((r) => r.group === "Inputs" && r.name === name);
    const wires = doc.wires.filter((w) => w.target === c.id && w.targetHandle === port?.id);
    return wires.length === 1 ? wires[0] : undefined;
  };
  const source = (w?: Wire) => doc.cards.find((c) => c.id === w?.source);
  const save = selected.operation === "Request save" ? selected : source(incoming(selected, "when"));
  if (save?.operation !== "Request save" || save.action || save.rows.length !== 4 || save.name !== "Fortitude") return;
  if (save.rows.map((r) => r.name).join() !== "creature,difficulty,pass,fail") return;
  const fails = doc.wires.filter((w) => w.source === save.id && w.sourceHandle === save.rows[3].id);
  const apply = doc.cards.find((c) => c.id === fails[0]?.target);
  if (fails.length !== 1 || apply?.operation !== "Apply effect" || apply.action || apply.name !== "Apply poison" ||
      apply.rows.map((r) => r.name).join() !== "when,target,applied" || incoming(apply, "when") !== fails[0] || (selected !== save && selected !== apply)) return;
  const difficulty = incoming(save, "difficulty"), read = source(difficulty);
  const dc = read?.rows.find((r) => r.id === difficulty?.sourceHandle);
  const creature = incoming(save, "creature"), target = incoming(apply, "target");
  if (!difficulty || !read || read.operation !== "Read property" || dc?.name !== "saveDC" || dc.type !== "Number" ||
      !creature || !target || creature.source !== target.source || creature.sourceHandle !== target.sourceHandle ||
      source(creature)?.filterBy !== "item") return;
  return { save, apply, read, dc, difficulty };
}

export function upgradePoison(doc: Diagram, selected: Card) {
  const chain = poisonChain(doc, selected);
  if (!chain) return;
  const { save, apply, read, dc, difficulty } = chain;
  const def = poisonDraft(doc.effects ?? []);
  (doc.effects ??= []).push(def);
  const effect = effectUse(def, save.position.x - 385, Math.max(save.position.y, apply.position.y) + 500);
  doc.cards.push(effect);
  save.action = "save";
  save.name = "Request save";
  Object.assign(save.rows[1], { name: "effect", type: "Effect" });
  apply.action = "apply";
  apply.name = "Apply effect";
  apply.rows.splice(2, 0, row("Inputs", "effect", "Effect"));
  Object.assign(difficulty, { source: effect.id, sourceHandle: effect.rows[0].id });
  doc.wires.push({ id: uid(), source: effect.id, sourceHandle: effect.rows[0].id, target: apply.id, targetHandle: apply.rows[2].id });
  finishApplication(doc, apply);
  if (!doc.wires.some((w) => w.source === read.id && w.sourceHandle === dc.id))
    read.rows = read.rows.filter((r) => r.id !== dc.id);
}

function finishApplication(doc: Diagram, apply: Card) {
  const port = apply.rows.find((r) => r.group === "Outputs" && r.name === "applied");
  if (!port || doc.wires.some((w) => w.source === apply.id && w.sourceHandle === port.id)) return;
  const end = step("End", apply.position.x + 400, apply.position.y);
  end.name = "Effect applied";
  doc.cards.push(end);
  doc.wires.push({ id: uid(), source: apply.id, sourceHandle: port.id, target: end.id, targetHandle: end.rows[0].id });
}

/** Whether it can be on a map, and isn't one of the areas the GM draws there. */
export const isToken = (c: Card) => canBeOnMap(c) && c.stands !== "hazards" && c.stands !== "triggers";
/** What makes an entity able to be on a map, when it's something it's a kind of and not itself. */
export const onMapFrom = (doc: Diagram, card: Card) => lineage(doc.cards, card).slice(1).find(canBeOnMap);
/** What an entity is a kind of that makes it a template, unless it says it isn't one: the nearest that says decides. */
export const templateFrom = (doc: Diagram, card: Card) => { const says = lineage(doc.cards, card).slice(1).find((c) => c.template !== undefined); return says?.template ? says : undefined; };
/** An entity made a template or not: it says so itself only when that isn't how it would be anyway. */
export const setTemplate = (doc: Diagram, card: Card, on: boolean): void => { if (on === !!templateFrom(doc, card)) delete card.template; else card.template = on; };
/** Says whether an entity can be on a map. What it was in a run before is kept, and holds again once it can. */
export function putOnMap(card: Card, can: boolean) {
  delete card.onMap;
  if (canBeOnMap(card) !== can) card.onMap = can;
}
/** When an event happens, other than when a rule publishes it. */
export const COMES: Record<NonNullable<Row["comes"]>, string> = { declared: "A player declares it", moved: "Something on the map moved", second: "Every second of this action", completes: "This action completes", enters: "Someone enters it", leaves: "Someone leaves it", inside: "Every second someone is in it", used: "Someone starts using it", unused: "Someone stops using it", encounter: "An encounter begins" };
/** Whether an entity can be on a map: it's said to, or a kind of one that is, or what one is a kind of. An encounter isn't. */
export const onAMap = (doc: Diagram, card: Card) => doc.cards.some((c) => canBeOnMap(c) && (lineage(doc.cards, c).includes(card) || lineage(doc.cards, card).includes(c)));
const USE = ["used", "unused"] as const;
const AREA = ["enters", "leaves", "inside"] as const;
/** What an event of an area still needs: its entity, or one it's a kind of for some area, has to be one on a map. */
export const needsArea = (doc: Diagram, card: Card, event: Row) => AREA.some((x) => x === event.comes) && !doc.cards.some((c) => canBeOnMap(c) && lineage(doc.cards, c).includes(card)) && !onMapFrom(doc, card);
/** The fields that can say how long an action lasts, its own and those it gets. */
export const lengths = (doc: Diagram, card: Card) => lineage(doc.cards, card).flatMap((c) => c.rows).filter((r) => isEntityField(r) && r.type === "Number");
/** Says when an event happens. One that comes every second, or when it completes, makes its entity an action, so it carries the action and who's doing it; one of an area, or of something people have, carries that and whoever it is. */
export function setComes(doc: Diagram, card: Card, event: Row, comes: Row["comes"]) {
  delete event.lasts;
  if (comes) event.comes = comes; else delete event.comes;
  // It's the encounter's, and carries nothing but that: whoever's in it hears of it for themselves.
  if (comes === "encounter") setParts(doc, event, [{ name: card.name.trim().toLowerCase(), type: card.name }]);
  const area = [...AREA, ...USE].some((x) => x === comes);
  if (!ofAction(comes) && !area) return;
  const most = area ? [] : lengths(doc, card), tokens = doc.cards.filter(isToken), parts = partsOf(event), is = (name: string, of: Card[]) => of.some((c) => c.name === name);
  // It lasts as long for both of its events.
  const said = card.rows.find((r) => r !== event && ofAction(r.comes) && r.lasts)?.lasts;
  if (!area && (said || most.length === 1)) event.lasts = said ?? most[0]!.id;
  const who = tokens.find((t) => tokens.every((o) => lineage(doc.cards, o).includes(t))) ?? tokens[0];
  setParts(doc, event, [...(parts.some((p) => is(p.type, lineage(doc.cards, card))) ? [] : [{ name: area ? card.name.trim().toLowerCase() : "action", type: card.name }]), ...(!who || parts.some((p) => is(p.type, lineage(doc.cards, who))) ? [] : [{ name: "who", type: who.name }]), ...parts]);
}
/** One of the values an entity starts with, as its node shows it: a field's, or a map's under one of its keys. */
export type Start = { key: string; name: string; typed?: "enum" | "entity" | "Number" | "Text" | "Boolean" | "Dice formula" | "Color"; choices?: { id: string; name: string }[]; own?: number | string | boolean; from?: string; words: (v: unknown) => string };
/**
 * What an entity's fields can start as, its own or what it gets from what it's a kind of. An action's are what it is when
 * it's chosen: what's left open is asked for then, and so is anything it needs from the table (no `typed`).
 */
export const startFields = (doc: Diagram, card: Card): Start[] => startsOf(doc, card, false);
/** `all`: those the app reads too, which the designer isn't asked about, and everything one could have been started with. */
function startsOf(doc: Diagram, card: Card, all: boolean): Start[] {
  const line = lineage(doc.cards, card), action = actionEventOf(doc.cards, card);
  return line.toReversed().flatMap((of) => of.rows.filter((r) => isEntityField(r) && r.name !== "name" && !r.grantor && (all || !r.app)).flatMap((r) => {
    const t = r.fieldType, map = t?.kind === "map" ? t : undefined, is = map ? map.value : t, keys = map && doc.cards.find((c) => c.id === map.key)?.rows;
    // A list starts with things, one after another: there's always room for one more.
    if (is?.kind === "list") {
      if (is.of.kind !== "entity" || action) return [];
      const of = is.of.id, fits = startsFor(doc, [of], all), words = (v: unknown) => fits.find((x) => x.id === v)?.name ?? "";
      const last = Math.max(0, ...line.flatMap((c) => Object.keys(c.values ?? {})).filter((k) => k.startsWith(r.id + "/")).map((k) => Number(k.slice(r.id.length + 1)) || 0));
      return Array.from({ length: last + 1 }, (_, i) => r.id + "/" + (i + 1)).map((key, i) => { const from = line.slice(1).find((c) => c.values && key in c.values); return { key, name: `${r.name} · ${i + 1}`, typed: "entity" as const, choices: fits, own: card.values?.[key], from: from && `${words(from.values![key])}, from ${from.name}`, words }; });
    }
    if (is?.kind === "condition" || (map && action)) return [];
    // An area starts with a shape, then with that shape's sizes. Where it is comes later.
    if (is?.kind === "primitive" && is.name === "Area") {
      if (map || action) return [];
      const at = (part: string) => { const key = r.id + "/" + part, from = line.slice(1).find((c) => c.values && key in c.values); return { key, own: card.values?.[key], had: from?.values![key], from }; };
      const shape = at("shape"), chosen = shape.own ?? shape.had, words = (v: unknown) => SHAPE_NAMES.find(([id]) => id === v)?.[1] ?? String(v);
      return [{ ...shape, typed: "enum" as const, name: r.name, choices: SHAPE_NAMES.map(([id, name]) => ({ id, name })), from: shape.from && `${words(shape.had)}, from ${shape.from.name}`, words },
        ...(isShape(chosen) ? sizesOf(chosen).map((k) => { const x = at(k); return { ...x, typed: "Number" as const, name: `${r.name} · ${k}`, from: x.from && `${x.had}, from ${x.from.name}`, words: String }; }) : [])];
    }
    const list = is?.kind === "enum" ? doc.cards.find((c) => c.id === is.id)?.rows : undefined, holds = is?.kind === "entity" ? [is.id] : is?.kind === "oneOf" ? is.of : [];
    const choices = list ?? (holds.length && !action ? startsFor(doc, holds, all) : undefined);
    const typed = list ? "enum" as const : holds.length ? (action ? undefined : "entity" as const) : (["Number", "Text", "Boolean", "Dice formula", "Color"] as const).find((x) => x === (is?.kind === "primitive" ? is.name : r.type));
    if (!typed && !action) return [];
    const words = (v: unknown) => (v === true ? "Yes" : v === false ? "No" : choices ? choices.find((x) => x.id === v)?.name ?? "" : String(v));
    return (keys ? keys.map((k) => ({ key: r.id + "/" + k.id, name: r.name + " · " + k.name })) : [{ key: r.id, name: r.name }]).map(({ key, name }) => {
      const from = line.slice(1).find((c) => c.values && key in c.values);
      return { key, name, typed, ...(choices ? { choices: choices.map((c) => ({ id: c.id, name: c.name })) } : {}), own: card.values?.[key], from: from && `${words(from.values![key])}, from ${from.name}`, words };
    });
  }));
}
/** What a field of one of these can start with: a new one of an entity, or the very effect when it's one the system has. */
function startsFor(doc: Diagram, of: string[], all: boolean): { id: string; name: string }[] {
  const is = (c: Card) => lineage(doc.cards, c).some((k) => of.includes(k.id)), shown = (c: Card) => c.app === "effect" || c.app === "audioEffect" || c.app === "visualEffect", effects = effectsIn(doc).filter((x) => { const t = doc.library!.things.find((t) => t.id === x.id), c = doc.cards.find((c) => c.id === t?.is); return !!c && is(c); });
  return [...doc.cards.filter((c) => c.kind === "entity" && is(c) && (all || !shown(c))), ...effects.sort((a, b) => a.name.localeCompare(b.name))].map(({ id, name }) => ({ id, name }));
}
/** Whether a value is still one its field can start as. */
const canStart = (f: Start | undefined, v: unknown) => !!f?.typed && (f.choices ? f.choices.some((c) => c.id === v) : typeof v === (f.typed === "Number" ? "number" : f.typed === "Boolean" ? "boolean" : "string"));
/** Whether a field holds something that can be in use, so that its actions are for whoever has it. */
export const canBeInUse = (r: Row) => typeUses(r.fieldType).some((u) => u.kind === "entity");
/** Whether a field of an action can be what granted it. */
export const canBeGrantor = (doc: Diagram, c: Card, r: Row) => r.group === "Fields" && (r.fieldType?.kind === "entity" || r.fieldType?.kind === "oneOf") && !!actionEventOf(doc.cards, c);
const isPlainType = (r: Row, name: string) => r.group === "Fields" && r.fieldType?.kind === "primitive" && r.fieldType.name === name;
const EFFECT_READS: Record<NonNullable<Row["fx"]>, string> = {
  effects: "The effects each world has, beside the system’s.", harmful: "Which of its effects cause the harm. It reaches as far as they do.", name: "What it’s chosen by.", type: "Whether it’s seen or heard.", blocks: "What it stops, at its edge.", blockedBy: "What stops it from reaching further.", media: "The sound it plays.", loops: "Whether it starts again when it ends.", volume: "How loud it is, 0 to 1.", fallOff: "How much it fades toward its edge, 0 to 1.", intensity: "How strong all of it is, 0 to 2.", layers: "What it’s made of. They’re drawn in this order.",
  shape: "The shape of each.", colors: "Each is one of these.", amount: "How many there are each second, 0 to 300.", life: "How many seconds each lasts.", sizeAtStart: "How big each is at first.", sizeAtEnd: "How big each is at the end.", opacityAtStart: "How solid each is at first, 0 to 1.", opacityAtEnd: "How solid each is at the end, 0 to 1.", speed: "How far each moves in a second.", direction: "Where they go, in degrees: 0 is to the right and 90 is down.", spread: "How far from that direction they go, in degrees.", drag: "How much they slow down, 0 to 1.", spin: "How far each turns in a second, in degrees.", variation: "How much they differ from each other, 0 to 1.", glows: "Whether they add light to what’s under them.", middle: "Whether they start in the middle, not all over.",
};
/** What the engine reads one of its own fields for. */
export function readsFor(c: Card, r: Row): string {
  if (r.fx === "effects" && c.app === "hazard") return "What’s seen and heard of it. It stops what they stop.";
  if (r.fx) return EFFECT_READS[r.fx];
  const place = placeField(c, r), held = r.fieldType?.kind === "list" && r.fieldType.of.kind === "entity";
  if (place) return { levels: "The engine finds its levels here.", picture: "The engine shows this as the level.", scale: "How far across the picture is. The engine measures by it.", background: "The color around the picture." }[place];
  if (r.light) return { fades: "How fast its light fades, 0 to 24.", color: "The color of its light.", on: "Whether it's lit.", without: "How light it is with no lights on, 0 to 1." }[r.light];
  if (r.effect) return { rate: "How many times a second it changes, 0 to 20.", amount: "How much it changes, 0 to 1.", takes: "How many seconds each change takes.", colors: "The colors it changes to.", steady: "In a steady beat. Otherwise it’s at random." }[r.effect];
  if (r.token) return { token: "What’s drawn of it on a level.", position: "Where it is on its level. The engine fills it in when it’s put there.", art: "The picture the engine draws there.", control: "Who moves it in play: the game master or a player.", from: "The creatures copies are made of." }[r.token];
  if (r.find) return { thing: "What’s there: one of these.", position: "Where it is on its level. The engine fills it in when it’s put there.", description: "What’s said about it.", public: "Learned through casual observation.", private: "Known only by the GM.", revealed: "Learned through closer examination.", value: "How much it is.", type: "What kind of loot it is.", from: "The items copies are made of.", grants: "What it grants when it’s revealed, and who gets each.", granted: "What’s granted: one of these.", recipient: "Who gets it. A discovery says: whoever finds it, everyone it’s revealed to, or the party. The default is for where it’s implied, like whoever equips an item.", target: "Which of theirs a modifier’s attached to, like their Strength. The GM chooses.", title: "What it’s called.", veracity: "How true it is. Known only by the GM.", trigger: c.app === "cue" ? "What sets its effect off." : "A character that enters its area reveals it.", discoveries: "What can be discovered from it. They go wherever it goes.", when: "When it’s in an item: whether taking or using that reveals it.", audience: "Who it’s revealed to. The GM chooses.", cues: "What gives it away, like a floorboard that creaks: what sets each off, and its effect.", effect: "What’s seen or heard then." }[r.find];
  if (c.app === "level" && r.id === "app-level-placements") return "What there is to find on the level. The engine draws where each is.";
  if (c.app === "level" && r.id === "app-level-creatures") return "Who’s on the level. The engine draws their tokens.";
  if (c.app === "level" && held) return "The engine draws these on the level.";
  const reads: Record<string, string> = {
    mapStructure: "What it stops while it isn’t open.", "door line": "Where it is on the level.", "window line": "Where it is on the level.", "wall line": "Where it is on the level.", "levelTransition line": "Where it is on the level.",
    openable: "Whether it can be opened.", locked: "Whether it’s locked.", "hazard area": "How far it reaches.", "trigger area": "Where it’s set off.", "terrain area": "The ground it covers.",
  };
  if (r.ground) return "What it stops, at its edge.";
  if (r.cast) return c.app === "campaign" ? "Its own characters, beside the world’s." : "The characters every campaign in it has too.";
  if (r.party) return { level: "The level the party starts on.", area: "Where the party’s tokens go when a run starts. The GM draws it on that level." }[r.party];
  if (r.leads) return { from: "The level it’s on. It’s filled in by itself.", to: "The level it leads to.", both: "Both ways: it comes out at the nearest one there that leads back. One way: at the same position." }[r.leads];
  if (r.opens) return "While it’s yes, its line is drawn open and stops nothing.";
  if (["hazard", "trigger", "terrain", "creature", "character", "item", "discovery"].includes(c.app ?? "") && isPlainType(r, "Text")) return "What it’s called on the map.";
  if (c.app === "hazard" && held) return "What sets it off. The map joins each to it with a line.";
  const said = reads[c.app + (r.fieldType?.kind === "entity" ? " level" : isPlainType(r, "Line") ? " line" : isPlainType(r, "Area") ? " area" : "")] ?? (["door", "window"].includes(c.app ?? "") ? reads[r.name.trim().toLowerCase()] : undefined);
  return said ?? (c.app === "light" ? (held ? "What moves or changes its light." : r.type === "Area" ? "Where its light falls." : "What it’s called on the map.") : "The app fills this in.");
}
/** Wires an entity to an action it grants, or says why not. */
export function grant(doc: Diagram, card: Card, action: Card, moved?: Row): string | undefined {
  if (action.kind !== "entity") return "Only an entity can be granted.";
  const had = lineage(doc.cards, card).find((c) => c.rows.some((r) => r !== moved && r.group === "Grants" && r.ref === action.id));
  if (had) return had === card ? `${card.name} already grants ${action.name}.` : `${card.name} already grants ${action.name}, from ${had.name}.`;
  const r = moved ?? row("Grants", "");
  Object.assign(r, { ref: action.id, name: action.name, type: action.name });
  if (!moved) card.rows.push(r);
}
