import type { Diagram, SystemView } from "@wanderlust/contracts";
import { conditionCard, filterCard, formulaCard, rulesView, type Card } from "./diagram";
import { PLURAL, type Graph, type Kind } from "./condition-graph";

/** One of the system's conditions, filters or formulae. */
export type Piece = SystemView["conditions"][number] | SystemView["filters"][number] | SystemView["formulas"][number];
export const KINDS: Kind[] = ["condition", "filter", "formula"];
export const piecesOf = (system: Pick<SystemView, "conditions" | "filters" | "formulas">, kind: Kind): Piece[] => ({ condition: system.conditions, filter: system.filters, formula: system.formulas })[kind];
export const heading = (kind: Kind) => PLURAL[kind][0]!.toUpperCase() + PLURAL[kind].slice(1);
export const pieceCard = (kind: Kind, p: Piece, x: number, y: number): Card => ("output" in p ? (kind === "formula" ? formulaCard : filterCard)(p, x, y) : conditionCard(p, x, y));

// ── What a list offers: one entry for each kind, which asks which one; each by its own name once it's looked for ──

export type Asks = { key: string; label: string; hint: string; asks: Kind };
const ASKS: Asks[] = [
  { key: "asks:condition", label: "Condition", hint: "A yes or no question: pick one or create it", asks: "condition" },
  { key: "asks:filter", label: "Filter", hint: "What matches in a list: pick one or create it", asks: "filter" },
  { key: "asks:formula", label: "Formula", hint: "A value worked out: pick one or create it", asks: "formula" },
];
export const asksOf = (key: string) => ASKS.find((a) => a.key === key);
export function grouped<O>(groups: [string, O[]][], query: string): [string, (O | Asks)[]][] {
  const q = query.trim().toLowerCase(), named = new Set(KINDS.map(heading)), found = ASKS.filter((a) => [a.label, a.hint].some((s) => s.toLowerCase().includes(q)));
  return [...(found.length ? [["Reuse or create", found] as [string, Asks[]]] : []), ...(q ? groups : groups.filter(([g]) => !named.has(g)))];
}

/** What uses it, with the rules on the canvas by their names. */
export function usersOf(doc: Diagram, kind: Kind, p: Piece): string[] {
  const tiles = doc.cards.filter((c) => c[kind] === p.id), rules = new Set<string>();
  for (const t of tiles) { const v = rulesView(doc, t.id), rule = v.focused && v.cards.find((c) => c.rule); rules.add(rule ? `the rule ${rule.name || "Untitled"}` : "a block that isn’t connected to a rule yet"); }
  return [...p.usedBy.filter((u) => u !== "the saved diagram" || !tiles.length), ...rules];
}

// ── One canvas over another ──
/** Where a new one goes: where it was dropped, or with the others when it was pressed. */
export type Spot = { x: number; y: number } | "next";

/** A canvas open over the one that led to it: which piece, or a new one (""), and where in what's under it a new one goes. */
export type Level = { key: number; kind: Kind; id: string; node?: string; name?: string; at?: Spot };
export const isOpen = (levels: Level[], kind: Kind, id: string) => !!id && levels.some((l) => l.kind === kind && l.id === id);
/** One that was just saved, for the canvas it was opened from. */
export type Arrival = { seq: number; kind: Kind; piece: Piece; /** Its inputs before; none for a new one. */ before?: Piece["inputs"]; /** The canvas it's placed on, with no key for the rule's own. */ to?: number; at?: Spot };

/** Its tiles after it changed: its name and ports as they are now. A wire stays while its port does and takes the same. */
export function syncTiles(doc: Diagram, kind: Kind, before: Piece["inputs"], piece: Piece): Diagram {
  const fresh = pieceCard(kind, piece, 0, 0), gone = new Set<string>();
  let changed = false;
  const cards = doc.cards.map((c) => {
    if (c[kind] !== piece.id) return c;
    const old = { Inputs: c.rows.filter((r) => r.group === "Inputs"), Outputs: c.rows.filter((r) => r.group === "Outputs") };
    let at = 0;
    const rows = fresh.rows.map((r) => {
      const id = r.group === "Inputs" && piece.inputs[at++]!.id, was = id ? old.Inputs[before.findIndex((b) => b.id === id)] : old.Outputs.find((o) => o.name === r.name) ?? (r.name === "false" ? undefined : old.Outputs[0]);
      return was?.type === r.type ? { ...was, name: r.name } : { ...r, id: crypto.randomUUID() };
    });
    if (c.name === piece.name && JSON.stringify(rows) === JSON.stringify(c.rows)) return c;
    changed = true;
    for (const r of c.rows) if (!rows.some((x) => x.id === r.id)) gone.add(r.id);
    return { ...c, name: piece.name, rows };
  });
  return changed ? { ...doc, cards, wires: gone.size ? doc.wires.filter((w) => !gone.has(w.sourceHandle ?? "") && !gone.has(w.targetHandle ?? "")) : doc.wires } : doc;
}
/** The same for a graph that uses it: each input keeps what's connected to it. */
export function syncUses(g: Graph, before: Piece["inputs"], piece: Piece): Graph {
  if (JSON.stringify(before.map((i) => i.id)) === JSON.stringify(piece.inputs.map((i) => i.id))) return g;
  return { nodes: g.nodes.map((n) => (n.kind === "call" && n.fn === piece.id ? { ...n, in: piece.inputs.map((i) => n.in[before.findIndex((b) => b.id === i.id)] ?? { open: true as const }) } : n)) };
}
