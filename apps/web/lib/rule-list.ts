import type { Diagram, SystemView } from "@wanderlust/contracts";

export type ListedRule = { id: string; name: string; when: string[]; href?: string };
/** Every rule in the system: the ones drawn here, by their handler card, then the stored ones not drawn under the same name and event. */
export function listRules(doc: Diagram, system: Pick<SystemView, "rules">, base: string): ListedRule[] {
  const drawn = doc.cards.filter((c) => c.rule).map((c) => {
    const handler = doc.cards.flatMap((t) => t.rows).find((r) => r.id === c.rule);
    if (handler?.group === "Commands") return { id: c.id, name: c.name || "Untitled", when: [`${doc.cards.find((t) => t.rows.includes(handler))!.name} · command`] };
    const owner = doc.cards.find((t) => t.id === handler?.ref);
    const event = owner?.rows.find((r) => r.id === handler?.event);
    return { id: c.id, name: c.name || "Untitled", when: owner && event ? [owner.name + " · " + event.name] : [] };
  });
  const same = (r: ListedRule) => r.name.toLowerCase() + "|" + r.when.join("|").toLowerCase();
  const seen = new Set(drawn.map(same));
  const stored = system.rules.map((r) => ({
    id: "system:" + r.id, name: r.name, when: r.when.map((w) => w.entity + " · " + w.event),
    ...(r.written ? { href: base + "/rules/" + encodeURIComponent(r.id) } : {}),
  })).filter((r) => !seen.has(same(r)));
  return [...drawn, ...stored].sort((a, b) => a.name.localeCompare(b.name));
}
export function findRules(rules: ListedRule[], query: string) {
  const q = query.trim().toLowerCase();
  return rules.filter((r) => [r.name, ...r.when].some((s) => s.toLowerCase().includes(q)));
}
