import { bounds, type Scope } from "./loop-scope";
import type { Wire } from "./diagram";

export type Point = { x: number; y: number };
export type Box = Point & { id: string; width: number; height: number };
export type Link = Pick<Wire, "id" | "source" | "target"> & { from: Point; to: Point };
const right = (b: Box) => b.x + b.width;
const bottom = (b: Box) => b.y + b.height;
const gap = 64;
const gutter = 128;
/** Ports this close are in neighboring columns, as far as the lines go. */
const near = 152;
/** This much line is worth one more in size: without it, what belongs together ends up far apart. */
const line = 25;
/** How big a drawing is on a canvas of the usual shape: the smaller, the larger it's shown when it all fits. */
const size = (bs: Box[]) => { const b = around(bs); return Math.max(b.width / 1.6, b.height); };
export function around(bs: Box[]) {
  const x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y));
  return { x, y, width: Math.max(...bs.map(right)) - x, height: Math.max(...bs.map(bottom)) - y };
}
const lengthOf = (paths: Iterable<Point[]>) => [...paths].reduce((sum, p) => sum + p.slice(1).reduce((n, q, i) => n + Math.abs(q.x - p[i]!.x) + Math.abs(q.y - p[i]!.y), 0), 0);

// Rank each connected component separately. Break cycles at a high-outdegree
// node, keeping the original direction of every wire for the router. A column taller
// than `tallest` becomes several side by side, so what's linked still reads left to right.
function layer(group: Box[], links: Link[], tallest: number, turned: boolean) {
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
  place(layers);
  sweep(layers);
  const split = layers.flatMap((col) => { const cols = columnsOf(col, tallest); return turned ? cols.reverse() : cols; });
  if (split.length > layers.length) {
    place(split);
    sweep(split);
  }
  closeGaps(group);

  function place(columns: Box[][]) {
    let x = 0;
    for (const col of columns) {
      let y = 0;
      for (const b of col) {
        b.x = x;
        b.y = y;
        y = bottom(b) + gap;
      }
      x += Math.max(...col.map((b) => b.width)) + gutter;
    }
  }
  function sweep(columns: Box[][]) {
    // Order branches by the opposite ports, not their nodes' centers. Alternate
    // directions to account for both forks and joins, then compact vertically.
    for (const forward of [true, false, true, false, true]) {
      for (const col of forward ? columns : [...columns].reverse()) {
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
}

/** A column in as few as it takes for none to be much taller than `tallest`, in the same order and of about the same height. */
function columnsOf(col: Box[], tallest: number): Box[][] {
  const height = col.reduce((sum, b) => sum + b.height + gap, 0), each = height / Math.min(col.length, Math.ceil(height / tallest));
  const out: Box[][] = [];
  let y = 0;
  for (const b of col) {
    (out[Math.floor((y + b.height / 2) / each)] ??= []).push(b);
    y += b.height + gap;
  }
  return out.filter(Boolean);
}

/** Lining cards up with what they're linked to can leave a band with nothing in it: it's closed. */
function closeGaps(group: Box[]) {
  let floor = Infinity, up = 0;
  for (const b of [...group].sort((a, c) => a.y - c.y)) {
    const top = b.y;
    if (top - floor > gap) up += top - floor - gap;
    floor = Math.max(floor === Infinity ? -Infinity : floor, bottom(b));
    b.y = top - up;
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
  const left = Math.min(...boxes.map((b) => b.x)), top = Math.min(...boxes.map((b) => b.y));
  const spots: Box[] = [];
  for (const group of groups.map(shape).sort((a, b) => b.length - a.length)) {
    // Groups with nothing between them go wherever the whole stays smallest: beside, below, or in a space left over.
    const { width, height, ...from } = around(group);
    let best: Box | undefined, cost = Infinity;
    for (const y of [0, ...spots.map((b) => bottom(b) + gap)]) for (const x of [0, ...spots.map((b) => right(b) + gutter)]) {
      const spot = { id: "", x, y, width, height };
      if (spots.some((b) => x < right(b) + gutter && b.x < x + width + gutter && y < bottom(b) + gap && b.y < y + height + gap)) continue;
      const c = size([...spots, spot]) + (x + y) / 1e6;
      if (c < cost) { best = spot; cost = c; }
    }
    spots.push(best!);
    for (const b of group) Object.assign(b, { x: left + best!.x + b.x - from.x, y: Math.round(top + best!.y + b.y - from.y) });
  }
  return items;

  /** A group of linked cards, in columns of the height that shows it largest and leaves every line a way through. */
  function shape(group: Box[]): Box[] {
    if (group.length === 1) return group;
    const ids = new Set(group.map((b) => b.id)), own = links.filter((w) => ids.has(w.source));
    const total = group.reduce((sum, b) => sum + b.height + gap, 0);
    let best: Box[] | undefined, cost = Infinity;
    for (let n = 1; n <= Math.min(group.length, 12); n++) for (const turned of [false, true]) {
      const bs = group.map((b) => ({ ...b }));
      layer(bs, own, total / n, turned);
      for (const scope of scopes) apart(bs, scope);
      const paths = route(bs, own);
      const c = paths.size < own.length ? 1e9 : size(bs) + lengthOf(paths.values()) / line;
      if (!best || c < cost) { best = bs; cost = c; }
    }
    return group.map((b, i) => Object.assign(b, best![i]));
  }
}

/** One card with the rest close around it: what leads to it on its left, everything else on its right, each in as many columns
 *  as show it all largest on a canvas of this size. */
export function gatherAround(at: string, boxes: Box[], links: Link[], canvas: { width: number; height: number }): Box[] {
  const middle = boxes.find((b) => b.id === at)!, leads = new Set(links.filter((w) => w.target === at && w.source !== at).map((w) => w.source));
  const port = (b: Box) => Math.min(...links.flatMap((w) => (w.source === at && w.target === b.id ? [w.from.y] : w.target === at && w.source === b.id ? [w.to.y] : [])), middle.height);
  const rest = boxes.filter((b) => b !== middle).sort((a, b) => port(a) - port(b));
  const sides = [rest.filter((b) => leads.has(b.id)), rest.filter((b) => !leads.has(b.id))];
  let best: Box[] = boxes, cost = Infinity;
  for (let l = Math.min(1, sides[0]!.length); l <= sides[0]!.length; l++) for (let r = Math.min(1, sides[1]!.length); r <= sides[1]!.length; r++) {
    const [left, right] = [l, r].map((n, i) => (n ? columnsOf(sides[i]!, sides[i]!.reduce((sum, b) => sum + b.height + gap, 0) / n) : []));
    const placed: Box[] = [];
    let x = 0;
    for (const column of [...left!.reverse(), [middle], ...right!]) {
      let y = -(column.reduce((sum, b) => sum + b.height + gap, -gap) / 2);
      for (const b of column) { placed.push({ ...b, x, y: Math.round(y) }); y += b.height + gap; }
      x += Math.max(...column.map((b) => b.width)) + gutter;
    }
    const { width, height } = around(placed), c = Math.max(width / canvas.width, height / canvas.height) + width / 1e6;
    if (c < cost) { best = placed; cost = c; }
  }
  return best;
}

/** Everything as close together as it goes, in the number of columns that shows it largest on a canvas of this size, and what's linked near each other. */
export function pack(boxes: Box[], links: Link[], canvas: { width: number; height: number }): Box[] {
  if (!boxes.length) return [];
  const wide = Math.max(...boxes.map((b) => b.width)) + PACKED.across, near = new Map(boxes.map((b) => [b.id, new Set<string>()]));
  for (const w of links) if (w.source !== w.target) { near.get(w.source)?.add(w.target); near.get(w.target)?.add(w.source); }
  // Each after what it's linked to, starting from what has the most.
  const order: Box[] = [], left = new Map(boxes.map((b) => [b.id, b])), degree = (b: Box) => near.get(b.id)!.size;
  while (left.size) {
    const queue = [[...left.values()].reduce((a, b) => (degree(b) > degree(a) ? b : a)).id];
    for (const id of queue) {
      const b = left.get(id);
      if (!b) continue;
      left.delete(id);
      order.push(b);
      queue.push(...[...near.get(id)!].filter((n) => left.has(n)).sort((x, y) => near.get(x)!.size - near.get(y)!.size));
    }
  }
  const tall = (col: Box[]) => col.reduce((sum, b) => sum + b.height + PACKED.down, -PACKED.down);
  let columns: Box[][] = [order], cost = Infinity;
  for (let n = 1; n <= boxes.length; n++) {
    // The lowest height that needs no more than this many columns.
    let low = Math.max(...boxes.map((b) => b.height)), high = tall(order), best = [order];
    const fill = (most: number) => { const cols: Box[][] = [[]]; for (const b of order) { if (cols.at(-1)!.length && tall([...cols.at(-1)!, b]) > most) cols.push([]); cols.at(-1)!.push(b); } return cols; };
    while (high - low > 1) { const most = (low + high) / 2, cols = fill(most); if (cols.length > n) low = most; else { high = most; best = cols; } }
    const c = Math.max((best.length * wide - PACKED.across) / canvas.width, Math.max(...best.map(tall)) / canvas.height);
    if (c < cost - 1e-9) { columns = best; cost = c; }
  }
  // Then any two change places when that brings what's linked closer and makes nothing taller.
  const most = Math.max(...columns.map(tall)), at = new Map<string, Point>();
  const put = (i: number) => { let y = 0; for (const b of columns[i]!) { at.set(b.id, { x: i * wide, y }); y += b.height + PACKED.down; } };
  columns.forEach((_, i) => put(i));
  const middle = new Map(boxes.map((b) => [b.id, b.height / 2]));
  const length = () => { let sum = 0; for (const [id, all] of near) for (const n of all) if (id < n) { const a = at.get(id)!, b = at.get(n)!; sum += Math.abs(a.x - b.x) + Math.abs(a.y + middle.get(id)! - b.y - middle.get(n)!); } return sum; };
  let now = length();
  for (let round = 0, better = links.length > 0; better && round < 6; round++) {
    better = false;
    for (let i = 0; i < columns.length; i++) for (let k = 0; k < columns[i]!.length; k++) for (let j = i; j < columns.length; j++) for (let l = i === j ? k + 1 : 0; l < columns[j]!.length; l++) {
      const swap = () => { const a = columns[i]![k]!; columns[i]![k] = columns[j]![l]!; columns[j]![l] = a; put(i); if (j !== i) put(j); };
      swap();
      const then = length();
      if (then < now - 1 && tall(columns[i]!) <= most && tall(columns[j]!) <= most) { now = then; better = true; } else swap();
    }
  }
  return boxes.map((b) => ({ ...b, ...at.get(b.id)! }));
}
/** The room left between what's packed: enough for a wire to go through. */
export const PACKED = { across: 72, down: 40 };

/** How big a new node is taken to be, before it's drawn: an entity is chosen as it's added, so it's open for editing. */
export const FRESH = { width: 292, step: 400, entity: 660 };
/** Where a new node goes: beside the one that's chosen, or else the one nearest the middle of what's on the screen. If that's taken,
 *  the nearest free place next to any of them, sooner where it can be seen than where it can't. */
export function besideThese(boxes: readonly Box[], chosen?: string, view?: Omit<Box, "id">, height = FRESH.step): Point {
  const middle = view && { x: view.x + view.width / 2, y: view.y + view.height / 2 };
  if (!boxes.length) return middle ? { x: Math.round(middle.x - FRESH.width / 2), y: Math.round(middle.y - height / 2) } : { x: 0, y: 80 };
  const off = (b: Box) => (middle ? Math.hypot(b.x + b.width / 2 - middle.x, b.y + b.height / 2 - middle.y) : 0);
  const by = boxes.find((b) => b.id === chosen) ?? boxes.reduce((a, b) => (off(b) < off(a) ? b : a));
  const { across, down } = PACKED, want = { x: right(by) + across, y: by.y };
  const free = (p: Point) => boxes.every((b) => p.x >= right(b) + across || b.x >= p.x + FRESH.width + across || p.y >= bottom(b) + down || b.y >= p.y + height + down);
  const unseen = (p: Point) => !!view && (p.x < view.x || p.y < view.y || p.x + FRESH.width > view.x + view.width || p.y + height > view.y + view.height);
  const cost = (p: Point) => Math.abs(p.x - want.x) + Math.abs(p.y - want.y) + (unseen(p) ? 3 * (FRESH.width + across) : 0);
  const best = boxes.flatMap((b): Point[] => [{ x: right(b) + across, y: b.y }, { x: b.x, y: bottom(b) + down }, { x: b.x - across - FRESH.width, y: b.y }, { x: b.x, y: b.y - down - height }])
    .filter(free).reduce((a, p) => (cost(p) < cost(a) ? p : a));
  return { x: Math.round(best.x), y: Math.round(best.y) };
}

/** Where each goes now that some are taller: those under one in the same column move down to make room. */
export function makeRoom(spots: ReadonlyMap<string, Point>, height: (id: string) => number | undefined): ReadonlyMap<string, Point> {
  const out = new Map<string, Point>(), floor = new Map<number, number>();
  for (const [id, p] of [...spots].sort(([, a], [, b]) => a.y - b.y)) {
    const y = Math.max(p.y, floor.get(p.x) ?? -Infinity);
    out.set(id, { x: p.x, y });
    floor.set(p.x, y + (height(id) ?? 0) + PACKED.down);
  }
  return out;
}

// Keep independent inputs and loop completion outside the per-item region.
function apart(group: Box[], scope: Scope) {
  const body = group.filter((b) => scope.members.has(b.id));
  if (!body.length) return;
  const region = bounds(body);
  const others = group.filter((b) => !scope.members.has(b.id) &&
    right(b) > region.x && b.x < region.x + region.width);
  if (!others.length) return;
  const shift = Math.max(...others.map(bottom)) + 44 - region.y;
  if (shift > 0) for (const b of body) b.y += shift;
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
    if (byId.get(w.target)!.x + w.to.x - byId.get(w.source)!.x - w.from.x <= near) continue;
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
    if (b.x - a.x > near && cost > direct + 44) {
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
    if (!best.length || (b.x - a.x <= near && cost > direct + 44)) {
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
