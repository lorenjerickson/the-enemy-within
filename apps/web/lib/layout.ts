import { bounds, type Scope } from "./loop-scope";
import type { Wire } from "./diagram";

export type Point = { x: number; y: number };
export type Box = Point & { id: string; width: number; height: number };
export type Link = Pick<Wire, "id" | "source" | "target"> & { from: Point; to: Point };
const right = (b: Box) => b.x + b.width;
const bottom = (b: Box) => b.y + b.height;
const gap = 84;
const gutter = 152;

// Rank each connected component separately. Break cycles at a high-outdegree
// node, keeping the original direction of every wire for the router.
function layer(group: Box[], links: Link[]) {
  const rank = new Map(group.map((b) => [b.id, 0]));
  const pending = new Set(rank.keys());
  const incoming = new Map(group.map((b) => [b.id, links.filter((w) => w.target === b.id)]));
  const outgoing = new Map(group.map((b) => [b.id, links.filter((w) => w.source === b.id)]));
  const degree = new Map(group.map((b) => [b.id, incoming.get(b.id)!.length]));
  const ready = group.filter((b) => !degree.get(b.id)).map((b) => b.id);
  while (pending.size) {
    if (!ready.length) {
      const score = (id: string) => outgoing.get(id)!.length - degree.get(id)!;
      ready.push([...pending].reduce((a, b) => score(a) >= score(b) ? a : b));
    }
    const id = ready.shift()!;
    pending.delete(id);
    for (const w of outgoing.get(id)!) {
      if (!pending.has(w.target)) continue;
      rank.set(w.target, Math.max(rank.get(w.target)!, rank.get(id)! + 1));
      degree.set(w.target, degree.get(w.target)! - 1);
      if (!degree.get(w.target)) ready.push(w.target);
    }
  }
  // Put independent inputs such as a shared Effect beside their first
  // consumer, avoiding long routes across the entire flow.
  for (const b of group) {
    if (incoming.get(b.id)!.length || !outgoing.get(b.id)!.length) continue;
    const first = Math.min(...outgoing.get(b.id)!.map((w) => rank.get(w.target)!));
    rank.set(b.id, Math.max(0, first - 1));
  }
  const layers: Box[][] = [];
  for (const b of group) (layers[rank.get(b.id)!] ??= []).push(b);
  const lookup = new Map(group.map((b) => [b.id, b]));
  let x = 0;
  for (const col of layers) {
    let y = 0;
    for (const b of col) {
      b.x = x;
      b.y = y;
      y = bottom(b) + gap;
    }
    x += Math.max(...col.map((b) => b.width)) + gutter;
  }
  // Order branches by the opposite ports, not their nodes' centers. Alternate
  // directions to account for both forks and joins, then compact vertically.
  for (const forward of [true, false, true, false, true]) {
    for (const col of forward ? layers : [...layers].reverse()) {
      const ideal = new Map<string, number>();
      const order = new Map<string, number>();
      for (const b of col) {
        const neighbors = (forward ? incoming : outgoing).get(b.id)!;
        // Keep pass/fail branches aligned with their immediate source even
        // when another input arrives from several columns away.
        const adjacent = neighbors.filter((w) => rank.get(w.target)! === rank.get(w.source)! + 1);
        const primary = adjacent.length ? adjacent : neighbors;
        // Different header heights must not reverse a fork's port order.
        if (primary.length === 1) {
          const w = primary[0];
          order.set(b.id, forward ? lookup.get(w.source)!.y + w.from.y : lookup.get(w.target)!.y + w.to.y);
        }
        const ys = primary.flatMap((w) => {
          const s = lookup.get(w.source)!, t = lookup.get(w.target)!;
          if (s.x >= t.x) return [];
          return [forward ? s.y + w.from.y - w.to.y : t.y + w.to.y - w.from.y];
        }).sort((a, b) => a - b);
        ideal.set(b.id, ys.length ? ys[Math.floor(ys.length / 2)] : b.y);
      }
      col.sort((a, b) => (order.get(a.id) ?? ideal.get(a.id)!) - (order.get(b.id) ?? ideal.get(b.id)!));
      let floor = -Infinity, excess = 0;
      for (const b of col) {
        b.y = Math.max(floor, ideal.get(b.id)!);
        excess += b.y - ideal.get(b.id)!;
        floor = bottom(b) + gap;
      }
      for (const b of col) b.y -= excess / col.length;
    }
  }
}

export function arrange(boxes: Box[], links: Link[], scopes: Scope[] = []): Box[] {
  if (!boxes.length) return [];
  const items = boxes.map((b) => ({ ...b }));
  const adjacent = new Map(items.map((b) => [b.id, new Set<string>()]));
  for (const w of links) {
    adjacent.get(w.source)!.add(w.target);
    adjacent.get(w.target)!.add(w.source);
  }
  const remaining = new Set(adjacent.keys());
  const groups: Box[][] = [];
  for (const start of remaining) {
    const ids = new Set([start]);
    for (const id of ids) {
      remaining.delete(id);
      for (const n of adjacent.get(id)!) ids.add(n);
    }
    groups.push(items.filter((b) => ids.has(b.id)));
  }
  const left = Math.min(...boxes.map((b) => b.x));
  let top = Math.min(...boxes.map((b) => b.y));
  const singles: Box[] = [];
  let wrap = left;
  for (const group of groups.sort((a, b) => b.length - a.length)) {
    if (group.length === 1) {
      singles.push(group[0]);
      continue;
    }
    const ids = new Set(group.map((b) => b.id));
    layer(group, links.filter((w) => ids.has(w.source)));
    // Keep independent inputs and loop completion outside the per-item region.
    for (const scope of scopes) {
      const body = group.filter((b) => scope.members.has(b.id));
      if (!body.length) continue;
      const region = bounds(body);
      const others = group.filter((b) => !scope.members.has(b.id) &&
        right(b) > region.x && b.x < region.x + region.width);
      if (!others.length) continue;
      const shift = Math.max(...others.map(bottom)) + 44 - region.y;
      if (shift > 0) for (const b of body) b.y += shift;
    }
    const offset = top - Math.min(...group.map((b) => b.y));
    for (const b of group) {
      b.x += left;
      b.y = Math.round(b.y + offset);
    }
    wrap = Math.max(wrap, ...group.map(right));
    top = Math.max(...group.map(bottom)) + gap * 2;
  }
  // Loose cards should not make the canvas a single, very tall column.
  wrap = Math.max(wrap, left + Math.sqrt(singles.reduce((area, b) =>
    area + (b.width + gutter) * (b.height + gap), 0) * 1.5));
  let x = left, floor = top;
  for (const b of singles) {
    if (x !== left && x + b.width > wrap) {
      x = left;
      top = floor + gap;
    }
    b.x = x;
    b.y = top;
    floor = Math.max(floor, bottom(b));
    x = right(b) + gutter;
  }
  return items;
}

const between = (v: number, a: number, b: number) => v > Math.min(a, b) && v < Math.max(a, b);
const overlap = (a: number, b: number, c: number, d: number) =>
  Math.min(Math.max(a, b), Math.max(c, d)) - Math.max(Math.min(a, b), Math.min(c, d));

export function hits(a: Point, b: Point, box: Box, pad = 0) {
  return a.x === b.x
    ? between(a.x, box.x - pad, right(box) + pad) && overlap(a.y, b.y, box.y - pad, bottom(box) + pad) > 0
    : between(a.y, box.y - pad, bottom(box) + pad) && overlap(a.x, b.x, box.x - pad, right(box) + pad) > 0;
}

function conflict(a: Point, b: Point, c: Point, d: Point): number {
  const vertical = a.x === b.x;
  if (vertical !== (c.x === d.x)) {
    if (vertical) return conflict(c, d, a, b);
    return between(c.x, a.x, b.x) && between(a.y, c.y, d.y) ? 350 : 0;
  }
  const length = vertical
    ? (a.x === c.x ? overlap(a.y, b.y, c.y, d.y) : 0)
    : (a.y === c.y ? overlap(a.x, b.x, c.x, d.x) : 0);
  return length > 8 ? 450 + length : 0;
}

function simplify(points: Point[]) {
  const path: Point[] = [];
  for (const p of points) {
    const a = path.at(-2), b = path.at(-1);
    if (b && b.x === p.x && b.y === p.y) continue;
    if (a && b && ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y))) path.pop();
    path.push(p);
  }
  return path;
}

// Prefer the short wires first. Later bypasses can choose a different lane
// around an intervening card, avoiding crossings and long coincident runs.
export function route(boxes: Box[], links: Link[]) {
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const paths = new Map<string, Point[]>();
  const segments: [Point, Point][] = [];
  // Reserve distinct approach lanes for long wires sharing a target card.
  const arrivals = new Map<string, number[]>();
  for (const w of links) {
    if (byId.get(w.target)!.x + w.to.x - byId.get(w.source)!.x - w.from.x <= gutter) continue;
    if (!arrivals.has(w.target)) arrivals.set(w.target, []);
    arrivals.get(w.target)!.push(w.to.y);
  }
  const span = (w: Link) => Math.abs(byId.get(w.target)!.x - byId.get(w.source)!.x);
  for (const w of [...links].sort((a, b) => span(a) - span(b))) {
    const s = byId.get(w.source)!, t = byId.get(w.target)!;
    const a = { x: s.x + w.from.x, y: s.y + w.from.y };
    const b = { x: t.x + w.to.x, y: t.y + w.to.y };
    let best: Point[] = [], cost = Infinity;
    const low = Math.min(a.x, b.x) - 88, high = Math.max(a.x, b.x) + 88;
    const obstacles = boxes.filter((box) => right(box) >= low && box.x <= high);
    const nearby = segments.filter(([c, d]) => Math.max(c.x, d.x) >= low && Math.min(c.x, d.x) <= high);
    function consider(points: Point[]) {
      const path = simplify(points);
      let score = (path.length - 2) * 22;
      for (let i = 1; i < path.length; i++) {
        const u = path[i - 1], v = path[i];
        score += Math.abs(u.x - v.x) + Math.abs(u.y - v.y);
        if (score >= cost || obstacles.some((box) => hits(u, v, box, box === s || box === t ? 0 : 14))) return;
        for (const [c, d] of nearby) {
          // Wires from the same output necessarily share their first stub.
          if (i === 1 && c.x === a.x && c.y === a.y && c.y === d.y) continue;
          score += conflict(u, v, c, d);
          if (score >= cost) return;
        }
      }
      if (score < cost) { best = path; cost = score; }
    }
    if (b.x > a.x + 32) {
      for (const fraction of [0.5, 0.32, 0.68]) {
        const x = a.x + (b.x - a.x) * fraction;
        consider([a, { x, y: a.y }, { x, y: b.y }, b]);
      }
    }
    const direct = Math.abs(b.x - a.x) + Math.abs(b.y - a.y);
    // For forward skips, follow the destination port until an intervening
    // card forces a bend. Project onto that card's clearance edge. The source
    // and destination bounds must never become competing bypass tracks.
    if (b.x - a.x > gutter && cost > direct + 44) {
      const ports = arrivals.get(w.target)!;
      const below = Math.min(3, ports.filter((y) => y > w.to.y).length);
      const above = Math.min(3, ports.filter((y) => y < w.to.y).length);
      const approach = 26 + below * 16;
      const x2 = b.x - approach;
      const blockers = obstacles.filter((box) => box !== s && box !== t &&
        right(box) + 14 > a.x + 26 && box.x - 14 < x2);
      const lanes = new Set([b.y]);
      for (const box of blockers) {
        lanes.add(box.y - 28 - below * 16);
        lanes.add(bottom(box) + 28 + above * 16);
      }
      const candidates = [...lanes].sort((u, v) => Math.abs(u - b.y) - Math.abs(v - b.y));
      for (const y of candidates) {
        if (blockers.some((box) => between(y, box.y - 28 - below * 16, bottom(box) + 28 + above * 16))) continue;
        for (const offset of new Set([approach, 26, 44, 60])) {
          const x1 = a.x + offset;
          consider([a, { x: x1, y: a.y }, { x: x1, y }, { x: x2, y }, { x: x2, y: b.y }, b]);
        }
        if (best.length) break;
      }
    }
    if (!best.length || (b.x - a.x <= gutter && cost > direct + 44)) {
      const tracks = new Set<number>();
      for (const box of obstacles) {
        for (const distance of [28, 44]) {
          tracks.add(box.y - distance);
          tracks.add(bottom(box) + distance);
        }
      }
      // Test the nearest clear channels first. Very dense graphs only need
      // a bounded set plus the outside lanes, which are always unobstructed.
      const extra = (y: number) => Math.abs(a.y - y) + Math.abs(b.y - y);
      const ys = [...tracks].sort((p, q) => extra(p) - extra(q));
      const lanes = ys.length > 24 ? [...ys.slice(0, 24), Math.min(...ys), Math.max(...ys)] : ys;
      for (const y of lanes) {
        if (extra(y) + Math.abs(a.x - b.x) + 88 >= cost) continue;
        if (obstacles.some((box) => box.x > a.x + 60 && right(box) < b.x - 60 &&
            between(y, box.y - 14, bottom(box) + 14))) continue;
        for (const offset of [26, 44, 60]) {
          const x1 = a.x + offset, x2 = b.x - offset;
          consider([a, { x: x1, y: a.y }, { x: x1, y }, { x: x2, y }, { x: x2, y: b.y }, b]);
        }
      }
    }
    if (best.length) {
      paths.set(w.id, best);
      for (let i = 1; i < best.length; i++) segments.push([best[i - 1], best[i]]);
    }
  }
  return paths;
}
