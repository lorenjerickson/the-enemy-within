import { visibilityPolygon, type Point, type Segment } from "./visibility.ts";

/** Feet per grid square (and per unit of distance on gridless maps), as in D&D. */
export const FEET_PER_SQUARE = 5;

/** Whether segment p–q touches segment s (endpoints included, so squeezing past a wall's corner is blocked). */
export function crosses(p: Point, q: Point, s: Segment): boolean {
  const d = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  const d1 = d(s.a, s.b, p), d2 = d(s.a, s.b, q), d3 = d(p, q, s.a), d4 = d(p, q, s.b);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  const on = (a: Point, b: Point, c: Point) => Math.abs(d(a, b, c)) < 1e-9 && Math.min(a.x, b.x) - 1e-9 <= c.x && c.x <= Math.max(a.x, b.x) + 1e-9 && Math.min(a.y, b.y) - 1e-9 <= c.y && c.y <= Math.max(a.y, b.y) + 1e-9;
  return on(s.a, s.b, p) || on(s.a, s.b, q) || on(p, q, s.a) || on(p, q, s.b);
}

/**
 * Grid maps: every square reachable from `start` in at most `squares` steps, with the steps it takes.
 * A step goes to any of the 8 neighbours and costs one square (diagonals too, as in D&D 5e);
 * walls and closed doors block a step whose centre-to-centre line touches them.
 */
export type Reach = Map<string, { col: number; row: number; steps: number; prev: string | null; len?: number }>; // len: the route's length in a straight-line sense (diagonals √2), to pick the straightest of equally short routes
export const squareKey = (c: number, r: number) => `${c},${r}`;

export function reachableSquares(start: { col: number; row: number }, squares: number, walls: Segment[]): Reach {
  const key = squareKey;
  const seen: Reach = new Map([[key(start.col, start.row), { col: start.col, row: start.row, steps: 0, prev: null, len: 0 }]]);
  let frontier = [{ col: start.col, row: start.row }];
  for (let step = 1; step <= Math.floor(squares); step++) {
    const next: typeof frontier = [];
    for (const f of frontier) {
      const fl = seen.get(key(f.col, f.row))!.len ?? 0;
      for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
        if (!dc && !dr) continue;
        const c = f.col + dc, r = f.row + dr, len = fl + (dc && dr ? Math.SQRT2 : 1), had = seen.get(key(c, r));
        // Reached already: only a route as short in steps but straighter replaces it (so open ground walks a straight line).
        if (had && (had.steps < step || (had.len ?? 0) <= len + 1e-9)) continue;
        const from = { x: f.col + 0.5, y: f.row + 0.5 }, to = { x: c + 0.5, y: r + 0.5 };
        if (walls.some((w) => crosses(from, to, w))) continue;
        seen.set(key(c, r), { col: c, row: r, steps: step, prev: key(f.col, f.row), len });
        if (!had) next.push({ col: c, row: r });
      }
    }
    frontier = next;
  }
  return seen;
}

/** The squares walked from the start to `key` (start first), following the shortest route found. */
export function routeTo(reach: Reach, key: string): { col: number; row: number }[] {
  const route: { col: number; row: number }[] = [];
  for (let k: string | null = key; k; k = reach.get(k)?.prev ?? null) {
    const s = reach.get(k);
    if (!s) break;
    route.unshift({ col: s.col, row: s.row });
  }
  return route;
}

/**
 * How close a token's centre may come to a wall, in grid units, for the round engine until G1c (0.4 of a 5 ft unit).
 * Live walking passes its own: half the token (Loren, 2026-12-23: "why not token dimension / 2?"), which until token
 * sizes (BACKLOG T1) is half the system's character token space.
 */
export const BODY = 0.4;

/** How far a point is from segment a–b. */
export const pointToSegment = (p: Point, a: Point, b: Point) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = dx || dy ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
};
/** The closest a segment p–q comes to segment s. */
const segmentGap = (p: Point, q: Point, s: Segment) =>
  crosses(p, q, s) ? 0 : Math.min(pointToSegment(p, s.a, s.b), pointToSegment(q, s.a, s.b), pointToSegment(s.a, p, q), pointToSegment(s.b, p, q));

/**
 * Whether a straight move from a to b is clear of walls and closed doors: it doesn't cross one, and the token's body
 * (`body` from its centre) doesn't pass over one; a gap exactly as wide as the token fits. A token already standing that
 * close may still move away.
 */
export const clearPath = (a: Point, b: Point, walls: Segment[], body = BODY) =>
  !walls.some((w) => {
    // Most walls are nowhere near.
    if (Math.min(w.a.x, w.b.x) - Math.max(a.x, b.x) > body || Math.min(a.x, b.x) - Math.max(w.a.x, w.b.x) > body
      || Math.min(w.a.y, w.b.y) - Math.max(a.y, b.y) > body || Math.min(a.y, b.y) - Math.max(w.a.y, w.b.y) > body) return false;
    if (crosses(a, b, w)) return true;
    const gap = segmentGap(a, b, w);
    return gap < body - 1e-6 && gap < pointToSegment(a, w.a, w.b) - 1e-6;
  });

/**
 * Free movement on grid maps: the shortest route of squares (8-way steps, walls and closed doors block) from start to
 * goal, only through squares `allowed` says the player may enter (e.g. ones they've seen). Null if there's none.
 */
export function squareRoute(
  start: { col: number; row: number },
  goal: { col: number; row: number },
  walls: Segment[],
  allowed: (col: number, row: number) => boolean,
  maxSquares = 40000,
): { col: number; row: number }[] | null {
  // Breadth first, a step at a time; of equally short routes to a square, the straightest (diagonals √2) wins.
  const prev = new Map<string, string | null>([[squareKey(start.col, start.row), null]]);
  const info = new Map<string, { step: number; len: number }>([[squareKey(start.col, start.row), { step: 0, len: 0 }]]);
  let frontier = [start];
  const goalKey = squareKey(goal.col, goal.row);
  for (let step = 1; frontier.length && prev.size < maxSquares; step++) {
    const next: typeof frontier = [];
    for (const f of frontier) {
      const fl = info.get(squareKey(f.col, f.row))!.len;
      for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) {
        if (!dc && !dr) continue;
        const c = f.col + dc, r = f.row + dr, k = squareKey(c, r), len = fl + (dc && dr ? Math.SQRT2 : 1), had = info.get(k);
        if ((had && (had.step < step || had.len <= len + 1e-9)) || !allowed(c, r)) continue;
        if (walls.some((w) => crosses({ x: f.col + 0.5, y: f.row + 0.5 }, { x: c + 0.5, y: r + 0.5 }, w))) continue;
        prev.set(k, squareKey(f.col, f.row));
        info.set(k, { step, len });
        if (!had) next.push({ col: c, row: r });
      }
    }
    if (prev.has(goalKey)) {
      const route: { col: number; row: number }[] = [];
      for (let at: string | null = goalKey; at; at = prev.get(at) ?? null) {
        const [cc, rr] = at.split(",").map(Number);
        route.unshift({ col: cc, row: rr });
      }
      return route;
    }
    frontier = next;
  }
  return null;
}

/** Where a walk may turn: just off each wall end, and through each doorway. */
function waypoints(walls: Segment[], allowed: (p: Point) => boolean, body: number): Point[] {
  const OFF = body + 0.15; // diagonally off each wall end, clear of the token's body
  const nodes: Point[] = [];
  const ends = walls.flatMap((w) => [w.a, w.b]);
  for (const p of ends) {
    for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const n = { x: p.x + dx * OFF, y: p.y + dy * OFF };
      if (allowed(n)) nodes.push(n);
    }
  }
  // A doorway: two wall ends close enough that the corner waypoints can't thread it. Its middle, and a little to
  // either side of it across the gap, are waypoints too.
  for (let i = 0; i < ends.length; i++) for (let j = i + 1; j < ends.length; j++) {
    const p = ends[i]!, q = ends[j]!, d = Math.hypot(q.x - p.x, q.y - p.y);
    if (d < 1e-6 || d > 4 * OFF) continue;
    const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, nx = -(q.y - p.y) / d, ny = (q.x - p.x) / d;
    for (const k of [0, OFF, -OFF]) {
      const n = { x: m.x + nx * k, y: m.y + ny * k };
      if (allowed(n)) nodes.push(n);
    }
  }
  return nodes;
}

/** Dijkstra from the first node over straight, clear hops between nodes, until `goal` (if there is one) is reached. */
function routes(nodes: Point[], walls: Segment[], body: number, goal = -1) {
  const dist = nodes.map(() => Infinity), from = nodes.map(() => -1), done = nodes.map(() => false);
  dist[0] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === goal) break;
    done[u] = true;
    for (let v = 0; v < nodes.length; v++) {
      if (done[v] || v === u) continue;
      const d = dist[u] + Math.hypot(nodes[v].x - nodes[u].x, nodes[v].y - nodes[u].y);
      if (d < dist[v] && clearPath(nodes[u], nodes[v], walls, body)) {
        dist[v] = d;
        from[v] = u;
      }
    }
  }
  const to = (end: number) => { const path: Point[] = []; for (let i = end; i >= 0; i = from[i]) path.unshift(nodes[i]); return path; };
  return { dist, to };
}

/**
 * Free movement: the shortest path from a to b around walls and closed doors, through points `allowed` says are fine
 * (e.g. seen), for a token whose body reaches `body` from its centre. Waypoints sit just off wall ends, so paths hug
 * corners, and in the middle of narrow gaps between wall ends (doorways), so a gap as wide as the token still lets it
 * through. Null if there's none.
 */
export function shortestPath(a: Point, b: Point, walls: Segment[], allowed: (p: Point) => boolean, body = BODY): Point[] | null {
  if (clearPath(a, b, walls, body)) return [a, b];
  const { dist, to } = routes([a, b, ...waypoints(walls, allowed, body)], walls, body, 1);
  return dist[1] < Infinity ? to(1) : null;
}

const feet = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

/**
 * The shortest path from a toward b: all the way, or, where b can't be reached, to the nearest spot to it that can
 * (looked for every half foot around b). Just [a] when nowhere nearer than a can be.
 */
export function pathToward(a: Point, b: Point, walls: Segment[], allowed: (p: Point) => boolean = () => true, body = BODY): Point[] {
  if (allowed(b) && clearPath(a, b, walls, body)) return [a, b];
  // Every turn a walk from a can get to, once; from one of those, a spot is a straight, clear hop away or can't be reached.
  const nodes = [a, ...waypoints(walls, allowed, body)], { dist, to } = routes(nodes, walls, body);
  const turns = nodes.flatMap((n, i) => (dist[i] < Infinity ? [{ n, i }] : []));
  const reach = (p: Point) => {
    if (!allowed(p)) return null;
    const last = turns.map((t) => ({ ...t, far: dist[t.i] + feet(t.n, p) })).sort((x, y) => x.far - y.far).find((t) => clearPath(t.n, p, walls, body));
    return last ? [...to(last.i), p] : null;
  };
  const whole = reach(b);
  if (whole) return whole;
  for (let r = 0.5; r < feet(a, b); r += 0.5) {
    // Of the spots as near as each other, the one on the walker's side.
    const ring = Array.from({ length: 32 }, (_, k) => ({ x: b.x + r * Math.cos((k * Math.PI) / 16), y: b.y + r * Math.sin((k * Math.PI) / 16) })).sort((p, q) => feet(a, p) - feet(a, q));
    for (const p of ring) {
      const path = walls.some((w) => pointToSegment(p, w.a, w.b) < body - 1e-6) ? null : reach(p);
      if (path) return path;
    }
  }
  return [a];
}

/** A path cut to its first so many feet. */
export function firstFeet(path: Point[], most: number): Point[] {
  const out = [path[0]!];
  let left = most;
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1]!, q = path[i]!, d = feet(p, q);
    if (d > left + 1e-9) { if (left > 1e-9) out.push({ x: p.x + ((q.x - p.x) * left) / d, y: p.y + ((q.y - p.y) * left) / d }); break; }
    out.push(q);
    left -= d;
  }
  return out;
}

/**
 * Gridless maps: where a token can get to within `radius` (grid units) by walking around walls and closed doors, as
 * polygons whose union is the area: what it can see within the radius, plus the same from each wall end it can walk
 * to (with what distance is left). The token's centre goes where the area says; the move itself is checked with
 * clearPath / shortestPath (which also keep its body clear of walls).
 */
export function reachPolygons(start: Point, radius: number, walls: Segment[]): Point[][] {
  return reachAreas(start, radius, walls).map((a) => a.poly);
}

/** The same, with each polygon's origin and the distance walked to get there (for showing how far each second goes). */
export function reachAreas(start: Point, radius: number, walls: Segment[]): { poly: Point[]; origin: Point; base: number }[] {
  const OFF = BODY + 0.15;
  const nodes: Point[] = [start];
  for (const w of walls) for (const p of [w.a, w.b]) for (const [dx, dy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const n = { x: p.x + dx * OFF, y: p.y + dy * OFF };
    if (Math.hypot(n.x - start.x, n.y - start.y) < radius) nodes.push(n);
  }
  // Dijkstra from the start over straight, clear hops.
  const dist = nodes.map(() => Infinity), done = nodes.map(() => false);
  dist[0] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < radius && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0) break;
    done[u] = true;
    for (let v = 0; v < nodes.length; v++) {
      if (done[v]) continue;
      const d = dist[u] + Math.hypot(nodes[v].x - nodes[u].x, nodes[v].y - nodes[u].y);
      if (d < dist[v] && d < radius && clearPath(nodes[u], nodes[v], walls)) dist[v] = d;
    }
  }
  // Only wall ends that open up somewhere new are worth a polygon of their own (the start's covers the rest).
  return nodes.flatMap((n, i) => (i === 0 || (done[i] && radius - dist[i] > 0.25) ? [{ poly: visibilityPolygon(n, radius - dist[i], walls), origin: n, base: dist[i] }] : []));
}
