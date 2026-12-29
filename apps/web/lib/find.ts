import { byName } from "@wanderlust/contracts";
import type { SystemView } from "@wanderlust/contracts";
import type { Diagram } from "@wanderlust/contracts/diagram";
import { contextFor, shownNode, type Kind } from "./condition-graph.ts";
import { cardPresentation, rulesView, type Card } from "./diagram.ts";

/** Where a node is: on the system's own canvas, or in one of its conditions, filters or formulae (the drawing itself, with no node). */
export type Place = { card: string } | { piece: Kind; id: string; node?: string };
export type Found = { key: string; name: string; what: string; place: Place; /** The part of its node it's in. */ facet?: string };
/** `within`: the part of the node each of what it holds is in. */
type Entry = Found & { names: string[]; holds: string[]; within?: string[] };

const HOLDS = ["Fields", "Attributes", "Relationships", "Grants", "Values"];
const inside = (what: string, where?: string) => (where ? `${what}, in ${where}` : what);

/** Everything on any of the system's canvases that has a name, the domain first, then the rules, then what's inside each drawing. */
export function findable(doc: Diagram, system: Pick<SystemView, "conditions" | "filters" | "formulas" | "vocabulary">): Entry[] {
  const domain: Entry[] = [], events: Entry[] = [], rules: Entry[] = [], steps: Entry[] = [], pieces: Entry[] = [], nodes: Entry[] = [];
  /** The rule a step belongs to: none until something of a rule reaches it. */
  const ruleOf = (c: Card) => { const v = rulesView(doc, c.id); return v.focused ? v.cards.find((x) => x.rule)?.name : undefined; };
  for (const c of doc.cards) {
    const { title, detail } = cardPresentation(c), place = { card: c.id };
    if (c.rule) rules.push({ key: c.id, name: c.name || "Untitled", what: "rule", place, names: [c.name], holds: [] });
    else if (c.kind === "step") steps.push({ key: c.id, name: detail ? `${title}: ${detail}` : title, what: inside("step", ruleOf(c)), place, names: [detail, title], holds: [] });
    else {
      domain.push({ key: c.id, name: title, what: c.kind, place, names: [title], holds: c.rows.filter((r) => HOLDS.includes(r.group)).map((r) => r.name), within: c.rows.filter((r) => HOLDS.includes(r.group)).map((r) => r.group) });
      for (const r of c.rows) if (r.group === "Publishes")
        events.push({ key: r.id, name: r.name, what: inside("event", title), place, facet: "Publishes", names: [r.name], holds: r.type.split(",").map((x) => x.split(":")[0]!.trim()).filter(Boolean) });
    }
  }
  for (const [piece, all] of [["condition", system.conditions], ["filter", system.filters], ["formula", system.formulas]] as const) for (const p of all) {
    pieces.push({ key: `${piece}:${p.id}`, name: p.name, what: piece, place: { piece, id: p.id }, names: [p.name], holds: p.inputs.map((i) => i.name) });
    if (!p.graph) continue;
    const cx = contextFor(system.vocabulary, p.inputs, p.id, piece);
    for (const n of p.graph.nodes) {
      const { title, detail } = shownNode(p.graph, n, cx);
      nodes.push({ key: `${piece}:${p.id}:${n.id}`, name: detail ? `${title}: ${detail}` : title, what: inside("node", `the ${piece} ${p.name}`), place: { piece, id: p.id, node: n.id }, names: [detail, title], holds: [] });
    }
  }
  return [...domain, ...events, ...rules, ...pieces, ...steps, ...nodes];
}

/** What matches: names that start with it, then names with it in them, then what holds something of that name; each of those by name. */
export function find(entries: Entry[], query: string): Found[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const has = (s: string) => s.toLowerCase().includes(q), ranks: Found[][] = [[], [], []];
  for (const { names, holds, within, ...e } of entries) {
    if (names.some((n) => n.toLowerCase().startsWith(q))) ranks[0]!.push(e);
    else if (names.some(has)) ranks[1]!.push(e);
    else { const i = holds.findIndex(has); if (i >= 0) ranks[2]!.push({ ...e, what: `${e.what}, has ${holds[i]}`, ...(within ? { facet: within[i] } : {}) }); }
  }
  return ranks.flatMap(byName);
}
