import type { Diagram } from "@wanderlust/contracts";

export type ListedRule = { id: string; name: string; when: string[] };
/** Every rule drawn in the system, by its handler card, with what sets it off. */
export function listRules(doc: Diagram): ListedRule[] {
  return doc.cards.filter((c) => c.rule).map((c) => {
    const handler = doc.cards.flatMap((t) => t.rows).find((r) => r.id === c.rule);
    if (handler?.group === "Commands") return { id: c.id, name: c.name || "Untitled", when: [`${doc.cards.find((t) => t.rows.includes(handler))!.name} · command`] };
    const owner = doc.cards.find((t) => t.id === handler?.ref);
    const event = owner?.rows.find((r) => r.id === handler?.event);
    return { id: c.id, name: c.name || "Untitled", when: owner && event ? [owner.name + " · " + event.name] : [] };
  }).sort((a, b) => a.name.localeCompare(b.name));
}
export function findRules(rules: ListedRule[], query: string) {
  const q = query.trim().toLowerCase();
  return rules.filter((r) => [r.name, ...r.when].some((s) => s.toLowerCase().includes(q)));
}
