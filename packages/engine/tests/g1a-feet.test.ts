/**
 * G1a: zones, tripwires and level links in feet, at their drawn size; a token keeps half its size from walls.
 * The seeded comparison runs the same random walks through the old grid-unit rules (copied here as they were before
 * G1a, frozen) and the new ones in feet: stops and zones must agree wherever the old rules didn't widen a link.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { firstStop } from "../src/walkStops.ts";
import { firedByStep, type Zone, type TrapArea } from "../src/traps.ts";
import type { LevelLink } from "../src/levelLinks.ts";
import { crosses, pointToSegment, shortestPath, clearPath } from "../src/movement.ts";
import type { Point } from "../src/visibility.ts";

// --- The old rules, in grid units (1 = 5 ft), as they were before G1a ---
const OLD_ON_LINE = 0.25;
function oldIn(a: TrapArea, p: Point): boolean {
  if (a.shape === "circle") return Math.hypot(p.x - a.x, p.y - a.y) <= a.r + 1e-9;
  if (a.shape === "rect") return p.x >= a.x - 1e-9 && p.x <= a.x + a.w + 1e-9 && p.y >= a.y - 1e-9 && p.y <= a.y + a.h + 1e-9;
  return pointToSegment(p, { x: a.x1, y: a.y1 }, { x: a.x2, y: a.y2 }) <= OLD_ON_LINE;
}
function oldEnters(a: TrapArea, from: Point, to: Point): boolean {
  if (oldIn(a, from)) return false;
  if (a.shape === "line" && crosses(from, to, { a: { x: a.x1, y: a.y1 }, b: { x: a.x2, y: a.y2 } })) return true;
  const n = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 0.25));
  for (let i = 1; i <= n; i++) if (oldIn(a, { x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n })) return true;
  return false;
}
const oldInLink = (l: LevelLink, at: Point) => { const cx = at.x + 0.5, cy = at.y + 0.5; return cx >= Math.min(l.x1, l.x2) && cx <= Math.max(l.x1, l.x2) + 1 && cy >= Math.min(l.y1, l.y2) && cy <= Math.max(l.y1, l.y2) + 1; };
function oldFirstStop(path: Point[], zones: Zone[], links: LevelLink[]): { at: Point; kind: string; i: number } | null {
  const grid = (p: Point) => ({ x: p.x / 5, y: p.y / 5 }), corner = (p: Point) => ({ x: p.x / 5 - 0.5, y: p.y / 5 - 0.5 });
  let from = path[0]!;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!, b = path[i]!, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2.5));
    for (let k = 1; k <= n; k++) {
      const to = { x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n };
      const z = zones.findIndex((x) => x.firesWhen.includes("enter") && oldEnters(x.area, grid(from), grid(to)));
      if (z >= 0) return { at: to, kind: "zone", i: z };
      const l = links.findIndex((x) => oldInLink(x, corner(to)) && !oldInLink(x, corner(from)));
      if (l >= 0) return { at: to, kind: "link", i: l };
      from = to;
    }
  }
  return null;
}
// The old API turned a drawn link (feet, corners a and b) into cells: [min/5, max(min/5, max/5 - 1)].
const oldLinkOf = (a: Point, b: Point, id: number): LevelLink => {
  const x1 = Math.min(a.x, b.x) / 5, y1 = Math.min(a.y, b.y) / 5;
  return { id, kind: "staircase", x1, y1, x2: Math.max(x1, Math.max(a.x, b.x) / 5 - 1), y2: Math.max(y1, Math.max(a.y, b.y) / 5 - 1), targetLevelId: 0 };
};
const gridArea = (a: TrapArea): TrapArea => a.shape === "circle" ? { ...a, x: a.x / 5, y: a.y / 5, r: a.r / 5 }
  : a.shape === "rect" ? { ...a, x: a.x / 5, y: a.y / 5, w: a.w / 5, h: a.h / 5 } : { ...a, x1: a.x1 / 5, y1: a.y1 / 5, x2: a.x2 / 5, y2: a.y2 / 5 };

// --- A seeded generator ---
const seeded = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test("seeded comparison: 200 walks stop at the same place, for the same zone or link, as before G1a", () => {
  const r = seeded(20261223), at = (n: number) => Math.round(r() * n * 4) / 4; // feet on a quarter-foot step, as drawn
  let stops = 0, zonesHit = 0, linksHit = 0;
  for (let w = 0; w < 200; w++) {
    const zones: Zone[] = Array.from({ length: 4 }, (_, i): Zone => {
      const k = r(), x = at(100), y = at(100);
      const area: TrapArea = k < 0.33 ? { shape: "circle", x, y, r: 1 + at(12) } : k < 0.66 ? { shape: "rect", x, y, w: 1 + at(20), h: 1 + at(20) }
        : { shape: "line", x1: x, y1: y, x2: x + at(30) - 15, y2: y + at(30) - 15 };
      return { area, firesWhen: ["enter"], who: "", often: "always", firedFor: [], ...{ i } };
    });
    // Links at least 5 ft across both ways: the old rules widened narrower ones, so only these compare.
    const drawn = Array.from({ length: 2 }, () => { const a = { x: at(100), y: at(100) }; return { a, b: { x: a.x + 5 + at(15), y: a.y + 5 + at(15) } }; });
    const path = Array.from({ length: 2 + Math.floor(r() * 3) }, () => ({ x: at(120) - 10, y: at(120) - 10 }));
    const newLinks: LevelLink[] = drawn.map((d, i) => ({ id: i, kind: "staircase", x1: Math.min(d.a.x, d.b.x), y1: Math.min(d.a.y, d.b.y), x2: Math.max(d.a.x, d.b.x), y2: Math.max(d.a.y, d.b.y), targetLevelId: 0 }));
    const oldLinks = drawn.map((d, i) => oldLinkOf(d.a, d.b, i));
    const was = oldFirstStop(path, zones.map((z) => ({ ...z, area: gridArea(z.area) })), oldLinks);
    const now = firstStop(path, { zones, links: newLinks, token: 1, side: "party" });
    if (!was) { assert.equal(now, null, `walk ${w}`); continue; }
    stops++;
    assert.ok(now, `walk ${w} stopped before G1a`);
    assert.deepEqual(now.at, was.at, `walk ${w}: where`);
    assert.equal(now.cause.kind, was.kind, `walk ${w}: why`);
    if (now.cause.kind === "zone") { zonesHit++; assert.equal(zones.indexOf(now.cause.zone), was.i, `walk ${w}: which zone`); }
    if (now.cause.kind === "link") { linksHit++; assert.equal(now.cause.link.id, was.i, `walk ${w}: which link`); }
  }
  assert.ok(stops >= 60 && zonesHit >= 20 && linksHit >= 10, `the walks exercise both: ${stops} stops, ${zonesHit} zones, ${linksHit} links`);
});

test("zones passed by agree too (each step's zones, as the API's passedBy asks them)", () => {
  const r = seeded(7), at = (n: number) => Math.round(r() * n * 4) / 4;
  for (let w = 0; w < 200; w++) {
    const zones: Zone[] = Array.from({ length: 5 }, (): Zone => ({ area: r() < 0.5 ? { shape: "rect", x: at(80), y: at(80), w: 1 + at(15), h: 1 + at(15) } : { shape: "line", x1: at(80), y1: at(80), x2: at(80), y2: at(80) }, firesWhen: ["enter"], who: "", often: "always", firedFor: [] }));
    const from = { x: at(80), y: at(80) }, to = { x: at(80), y: at(80) };
    const now = firedByStep(zones, 1, "party", from, to).map((z) => zones.indexOf(z));
    const was = zones.flatMap((z, i) => (oldEnters(gridArea(z.area), { x: from.x / 5, y: from.y / 5 }, { x: to.x / 5, y: to.y / 5 }) ? [i] : []));
    assert.deepEqual(now, was, `step ${w}`);
  }
});

test("a 5 ft token (2.5 ft from its centre) passes a 5 ft gap, but not a 4 ft one", () => {
  const door = (gap: number) => [{ a: { x: -100, y: 0 }, b: { x: 0, y: 0 } }, { a: { x: gap, y: 0 }, b: { x: 100, y: 0 } }];
  const near = (p: Point) => Math.abs(p.x) < 50 && Math.abs(p.y) < 50; // the far wall ends are out of reach
  assert.ok(clearPath({ x: 2.5, y: -10 }, { x: 2.5, y: 10 }, door(5), 2.5), "straight through the middle");
  const routed = shortestPath({ x: -10, y: -10 }, { x: 15, y: 10 }, door(5), near, 2.5);
  assert.ok(routed, "routed through it from off to one side");
  assert.equal(shortestPath({ x: -10, y: -10 }, { x: 15, y: 10 }, door(4), near, 2.5), null, "4 ft is narrower than the token");
  assert.ok(shortestPath({ x: -10, y: -10 }, { x: 15, y: 10 }, door(4), near, 1.5), "a smaller body fits");
});

test("a token keeps half its size from a wall: no closer than 2.5 ft going round its end", () => {
  const wall = [{ a: { x: 0, y: -50 }, b: { x: 0, y: 0 } }];
  const p = shortestPath({ x: -10, y: -10 }, { x: 10, y: -10 }, wall, () => true, 2.5)!;
  for (let i = 1; i < p.length; i++) {
    const gap = Math.min(pointToSegment({ x: 0, y: 0 }, p[i - 1]!, p[i]!), ...[p[i - 1]!, p[i]!].map((q) => pointToSegment(q, wall[0]!.a, wall[0]!.b)));
    assert.ok(gap >= 2.5 - 1e-6, `leg ${i}: ${gap}`);
  }
});
