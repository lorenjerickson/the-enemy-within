/**
 * Conditions beside the entities on the domain canvas: the same ones the Conditions tab lists and rules use. A node there
 * says what the condition is given, and an entity's field can be one. Each input is known by its row: `<card>:<input>`.
 */
import type { Bundle } from "./interpreter.ts";
import { canvasType, drawnCondition, eachOf, find, formulas, freeId, manyOf, metaOf, parts, sigsOf, withGraph, withPiece, type Input } from "./conditions.ts";
import { isWire } from "./condition-graph.ts";

type FieldType = { kind: string; id?: string; name?: string };
type Row = { id: string; name: string; type: string; group: string; fieldType?: FieldType };
type Card = { id: string; name: string; kind: string; list?: string; condition?: string; rows: Row[] };

const WORDS: Record<string, string> = { Integer: "int", Text: "text", Boolean: "bool" };
const onDomain = (cards: Card[]) => cards.filter((c) => c.kind === "condition");
const inputOf = (r: Row) => r.id.slice(r.id.lastIndexOf(":") + 1);

/** What a node's inputs are in the system's own words. One whose type isn't on the canvas keeps the type it has. */
function inputsOn(b: Bundle, c: Card, cards: Card[]): Input[] {
  const sig = c.condition && find(b, c.condition), meta = sig ? metaOf(b, sig) : undefined, now = sig ? parts(sig).params : [];
  return c.rows.map((r) => {
    const id = inputOf(r), t = r.fieldType, of = t?.kind === "enum" ? cards.find((x) => x.id === t.id)?.list : t?.kind === "entity" ? t.id : WORDS[t?.name ?? ""];
    return { id, name: r.name, type: !of ? meta?.inputs[now.indexOf(id)]?.type ?? "any" : t!.kind === "entity" && r.type.endsWith("[]") ? manyOf(of) : of };
  });
}

/** Each new node's condition, made before the entities whose fields are one. What's wrong with a name or an input is said here. */
export function withNewConditions(b: Bundle, cards: Card[]): { bundle: Bundle; problems: string[]; made: Set<string> } {
  const out = structuredClone(b), problems: string[] = [], made = new Set<string>();
  const plain = (s: string) => s.trim().toLowerCase(), nodes = onDomain(cards);
  for (const c of nodes) {
    if (c.condition && !find(out, c.condition)) delete c.condition;
    if (c.condition) continue;
    const name = c.name.trim().replace(/\s+/g, " "), inputs = inputsOn(out, c, cards), ids = inputs.map((i) => i.id);
    if (!name) { problems.push("A condition needs a name."); continue; }
    if (sigsOf(out, "condition").some((s) => plain(metaOf(out, s)!.name) === plain(name) && !nodes.some((n) => n.condition === parts(s).id && plain(n.name) !== plain(name)))) { problems.push(`There's already a condition called ${name}.`); continue; }
    if (ids.some((id) => !/^[a-z][a-zA-Z0-9]{0,29}$/.test(id))) { problems.push(`${name}: add its inputs again.`); continue; }
    if (inputs.some((i) => !i.name.trim())) { problems.push(`${name}: each input needs a name.`); continue; }
    if (new Set(inputs.map((i) => plain(i.name))).size !== inputs.length) { problems.push(`${name}: two inputs have the same name.`); continue; }
    c.condition = freeId(out, name, ids);
    made.add(c.condition);
    (out as unknown as { formulas: object }).formulas = { ...formulas(out), [`${c.condition}(${ids.join(", ")})`]: { expr: "false", condition: { name, inputs: inputs.map(({ name: n, type }) => ({ name: n.trim(), type })), empty: true } } };
  }
  return { bundle: out, problems, made };
}

/** The conditions whose name or inputs were changed on their nodes, changed everywhere. */
export function withChangedConditions(b: Bundle, cards: Card[], made: Set<string>): { bundle: Bundle; problems: string[] } {
  let out = b;
  const problems: string[] = [];
  for (const c of onDomain(cards)) {
    if (!c.condition || made.has(c.condition)) continue;
    const sig = find(out, c.condition)!, meta = metaOf(out, sig)!, inputs = inputsOn(out, c, cards), params = parts(sig).params;
    const same = params.length === inputs.length && inputs.every((i, n) => i.id === params[n] && i.type === (meta.inputs[n]?.type ?? "any"));
    if (same && meta.name === c.name.trim() && inputs.every((i, n) => i.name === meta.inputs[n]?.name)) continue;
    const graph = drawnCondition(out, sig), draft = { name: c.name, inputs, examples: meta.examples ?? [] };
    const read = params.filter((p) => !inputs.some((i) => i.id === p) && graph?.nodes.some((n) => n.in.some((x) => isWire(x) && x.from === "inputs" && x.port === p)));
    if (read.length) { problems.push(`${meta.name} reads ${read.map((p) => meta.inputs[params.indexOf(p)]?.name ?? p).join(" and ")} inside, so it can't be removed.`); continue; }
    if (!graph && !same) { problems.push(`${meta.name} has parts that can't be drawn yet, so its inputs can't change here.`); continue; }
    const next = same || !graph ? withPiece(out, "condition", draft, null, c.condition) : withGraph(out, "condition", { ...draft, graph }, c.condition);
    if (next.ok) out = next.bundle; else problems.push(...next.problems.map((p) => (p.includes(meta.name) || p.includes(c.name) ? p : `${meta.name}: ${p}`)));
  }
  return { bundle: out, problems };
}

/** The drawing with each condition's node, and each field that is one, as the condition is now. */
export function drawConditions<D extends { cards: Card[] }>(b: Bundle, diagram: D): D {
  const named = new Map<string, string>();
  const cards = diagram.cards.map((c) => {
    const sig = c.kind === "condition" && c.condition ? find(b, c.condition) : undefined, meta = sig ? metaOf(b, sig) : undefined;
    if (!sig || !meta) return c;
    named.set(c.id, meta.name);
    return { ...c, name: meta.name, rows: parts(sig).params.map((p, i): Row => {
      const type = meta.inputs[i]?.type ?? "any", of = eachOf(type) ?? type, plain = Object.entries(WORDS).find(([, w]) => w === of)?.[0];
      const card = diagram.cards.find((x) => (x.kind === "enum" ? x.list === of : x.kind === "entity" && x.id === of));
      return { id: `${c.id}:${p}`, group: "Inputs", name: meta.inputs[i]?.name ?? p, type: canvasType(b, type), ...(plain ? { fieldType: { kind: "primitive", name: plain } } : card ? { fieldType: { kind: card.kind, id: card.id } } : {}) };
    }) };
  });
  if (!named.size) return diagram;
  return { ...diagram, cards: cards.map((c) => (c.rows.some((r) => r.fieldType?.kind === "condition") ? { ...c, rows: c.rows.map((r) => (r.fieldType?.kind === "condition" ? { ...r, type: named.get(r.fieldType.id!) ?? r.type } : r)) } : c)) };
}
