import type { Card, Wire } from "./diagram-types";
import type { Box, Link, Point } from "./layout-types";

export type Scope = { id: string; label: string; members: Set<string> };

export function loopScopes(cards: Card[], wires: Wire[]): Scope[] {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const outgoing = new Map<string, Wire[]>();
  for (const w of wires) {
    if (!outgoing.has(w.source)) outgoing.set(w.source, []);
    outgoing.get(w.source)!.push(w);
  }
  const scopes: Scope[] = [];
  for (const loop of cards.filter((c) => c.operation === "For each")) {
    const current = loop.rows.find((r) => r.group === "Outputs" && r.name === "current");
    if (!current) continue;
    function branch(port: string) {
      const reached = new Set<string>();
      function visit(id: string) {
        const c = byId.get(id);
        if (c && c.kind === "step" && !c.rule && !c.effectId && c !== loop) reached.add(id);
      }
      for (const w of outgoing.get(loop.id) ?? []) if (w.sourceHandle === port) visit(w.target);
      // A Collect brings what each came to back together: what follows it isn't done for each.
      for (const id of reached) if (byId.get(id)!.operation !== "Collect") for (const w of outgoing.get(id) ?? []) visit(w.target);
      return reached;
    }
    const members = branch(current.id);
    const done = loop.rows.find((r) => r.group === "Outputs" && r.name === "done");
    if (done) for (const id of branch(done.id)) members.delete(id);
    if (members.size) scopes.push({ id: loop.id, members,
      label: "For each " + (current.type === "Any" ? "item" : current.type.toLowerCase()) });
  }
  return scopes;
}

export function bounds(boxes: Box[], points: Point[] = []) {
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  function include(x: number, y: number) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  for (const b of boxes) {
    include(b.x, b.y);
    include(b.x + b.width, b.y + b.height);
  }
  for (const p of points) include(p.x, p.y);
  const pad = 44, heading = 32;
  return { x: left - pad, y: top - pad - heading,
    width: right - left + 2 * pad, height: bottom - top + 2 * pad + heading };
}

export function scopeBounds(scope: Scope, boxes: Box[], links: Link[], paths: Map<string, Point[]>) {
  const body = boxes.filter((b) => scope.members.has(b.id));
  if (!body.length) return;
  // External inputs and completion wires cross the border by design.
  const internal = links.filter((w) => scope.members.has(w.source) && scope.members.has(w.target));
  return bounds(body, internal.flatMap((w) => paths.get(w.id) ?? []));
}
