import { test } from "node:test";
import assert from "node:assert/strict";
import { example, rulesView, step, type Card, type Wire } from "../lib/diagram.ts";
import { arrange, besideThese, route, hits, type Box, type Link } from "../lib/layout.ts";

function fixture(cards: Card[], wires: Wire[]) {
  const boxes = cards.map((c, i) => ({
    id: c.id, ...c.position, width: 215 + (i % 4) * 40, height: 120 + c.rows.length * 55,
  }));
  function port(id: string, handle: string, source: boolean) {
    const i = cards.findIndex((c) => c.id === id);
    const index = cards[i].rows.findIndex((r) => r.id === handle);
    assert.ok(index >= 0);
    return { x: source ? boxes[i].width + 6 : -6, y: 65 + index * 55 };
  }
  const links = wires.map((w) => ({
    ...w, from: port(w.source, w.sourceHandle, true), to: port(w.target, w.targetHandle, false),
  }));
  return { boxes, links };
}
function check(boxes: Box[], links: Link[]) {
  const before = structuredClone(boxes);
  const placed = arrange(boxes, links);
  assert.deepEqual(boxes, before);
  assert.deepEqual(arrange(placed, links), placed);
  for (const a of placed) for (const b of placed) {
    if (a !== b) assert.ok(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
  }
  const paths = route(placed, links);
  assert.equal(paths.size, links.length);
  for (const w of links) {
    const path = paths.get(w.id)!;
    const s = placed.find((b) => b.id === w.source)!, t = placed.find((b) => b.id === w.target)!;
    assert.deepEqual(path[0], { x: s.x + w.from.x, y: s.y + w.from.y });
    assert.deepEqual(path.at(-1), { x: t.x + w.to.x, y: t.y + w.to.y });
    for (let i = 1; i < path.length; i++) {
      assert.ok(path[i].x === path[i - 1].x || path[i].y === path[i - 1].y);
      for (const box of placed) assert.ok(!hits(path[i - 1], path[i], box), w.id + " intersects " + box.id);
    }
  }
  return placed;
}

test("focused trap routes around each card from its actual port and keeps hidden cards out", () => {
  const d = example();
  const view = rulesView(d, d.cards[2].id);
  const { boxes, links } = fixture(view.cards, view.wires);
  const placed = check(boxes, links);
  assert.equal(placed.length, 12);
  assert.equal(links.length, 15);
  for (const w of links)
    assert.ok(placed.find((b) => b.id === w.source)!.x < placed.find((b) => b.id === w.target)!.x);
});

test("two full examples, hidden branches, isolated nodes and different sizes", () => {
  const a = example(), b = example();
  const view = rulesView({ version: 1, cards: [...a.cards, ...b.cards], wires: [...a.wires, ...b.wires] }, "", true);
  const { boxes, links } = fixture(view.cards, view.wires);
  check(boxes, links);
});

test("orders sibling nodes by source ports even when the document order is reversed", () => {
  const boxes = ["root", "lower", "upper"].map((id) => ({ id, x: 0, y: 0, width: 290, height: 320 }));
  const links = ["lower", "upper"].map((id, i) => ({
    id, source: "root", target: id, from: { x: 296, y: 250 - 150 * i }, to: { x: -6, y: 80 },
  }));
  const [, lower, upper] = check(boxes, links);
  assert.ok(upper.y < lower.y);
});

test("feedback arcs, self links, skips, disconnected nodes and a tall intervening card", () => {
  const boxes = Array.from({ length: 14 }, (_, i) => ({
    id: String(i), x: 5, y: 4, width: 200 + 15 * i, height: i === 3 ? 1300 : 160 + 10 * i,
  }));
  const links = [[0,1],[1,2],[2,3],[3,4],[4,5],[1,5],[2,6],[6,5],[5,0],[3,3],[7,7],[9,10],[10,9]]
    .map(([s,t], i) => ({ id: String(i), source: String(s), target: String(t),
      from: { x: boxes[s].width + 6, y: 100 }, to: { x: -6, y: 40 } }));
  check(boxes, links);
});

test("seven of one kind, a chain and loose cards fill the canvas instead of making one tall strip", () => {
  const box = (id: string, height = 380) => ({ id, x: 0, y: 0, width: 292, height });
  const kinds = Array.from({ length: 7 }, (_, i) => "kind" + i);
  const boxes = [box("item"), box("slots", 420), ...kinds.map((id) => box(id)), box("creature", 330), box("health"), box("attributes", 420), box("attribute"), ...["a", "b", "c", "d"].map((id) => box(id, 300))];
  const links = [...kinds.map((id) => [id, "item"]), ["item", "slots"], ["creature", "item"], ["creature", "health"], ["creature", "attributes"], ["attributes", "attribute"]]
    .map(([source, target], i) => ({ id: "l" + i, source: source!, target: target!, from: { x: 298, y: 90 + (i % 3) * 28 }, to: { x: -6, y: 25 } }));
  const placed = check(boxes, links), at = (id: string) => placed.find((b) => b.id === id)!;
  const width = Math.max(...placed.map((b) => b.x + b.width)), height = Math.max(...placed.map((b) => b.y + b.height));
  assert.ok(width / height > 0.8 && width / height < 2.2, `${width} by ${height}`);
  assert.ok(new Set(kinds.map((id) => at(id).x)).size > 1, "the kinds are side by side as well as stacked");
  for (const w of links) assert.ok(at(w.source).x < at(w.target).x, "links still read left to right");
  // No band across the drawing is left empty.
  const rows = [...placed].sort((a, b) => a.y - b.y);
  let floor = rows[0]!.y;
  for (const b of rows) { assert.ok(b.y - floor <= 64); floor = Math.max(floor, b.y + b.height); }
});

import { bounds, loopScopes, scopeBounds } from "../lib/loop-scope.ts";

test("per-creature region follows current through both Ends and excludes done, the area and the shared effect", () => {
  const d = example();
  const loop = d.cards.find((c) => c.each)!;
  const done = structuredClone(d.cards.find((c) => c.operation === "End")!);
  done.id = "after-loop";
  done.rows[0].id = "completed";
  d.cards.push(done);
  d.wires.push({ id: "done", source: loop.id, sourceHandle: loop.rows[2].id, target: done.id, targetHandle: done.rows[0].id });
  const v = rulesView(d, loop.id);
  const scopes = loopScopes(v.cards, v.wires);
  assert.equal(scopes.length, 1);
  assert.equal(scopes[0].label, "For each creature");
  const inside = (id: string) => scopes[0].members.has(id);
  assert.deepEqual(v.cards.filter((c) => inside(c.id)).map((c) => c.operation).sort(),
    ["Apply effect", "Condition", "End", "End", "Filter", "Request save"]);
  assert.ok(!inside(done.id));
  const { boxes, links } = fixture(v.cards, v.wires);
  const placed = arrange(boxes, links, scopes);
  assert.equal(route(placed, links).size, links.length);
  const region = bounds(placed.filter((b) => inside(b.id)));
  for (const b of placed.filter((b) => !inside(b.id))) {
    assert.ok(b.x + b.width <= region.x || b.x >= region.x + region.width ||
      b.y + b.height <= region.y || b.y >= region.y + region.height);
  }
});

test("dragging Apply effect keeps target aligned and distinct from when and effect", () => {
  // Measured trap ports. Leave room above Apply effect to exercise the point
  // where Request save starts to obstruct a horizontal approach.
  const apply = { id: "apply", x: 888, y: 1099, width: 292, height: 316 };
  const boxes = [
    { id: "filter", x: 0, y: 807, width: 292, height: 234 },
    { id: "effect", x: 0, y: 309, width: 292, height: 190 },
    { id: "save", x: 444, y: 850, width: 292, height: 316 },
    apply,
  ];
  function wire(id: string, source: string, target: string, from: number, to: number) {
    return { id, source, target, from: { x: 297.5, y: from }, to: { x: -5.5, y: to } };
  }
  const links = [
    wire("creature", "filter", "save", 210, 166),
    wire("saveEffect", "effect", "save", 166, 194),
    wire("when", "save", "apply", 292, 166),
    wire("target", "filter", "apply", 210, 194),
    wire("definition", "effect", "apply", 166, 222),
  ];
  let previous = Infinity;
  for (let dy = 100; dy >= -180; dy--) {
    apply.y = 1099 + dy;
    const paths = route(boxes, links);
    assert.equal(paths.size, links.length);
    for (const path of paths.values()) {
      for (let i = 1; i < path.length; i++) {
        assert.ok(!boxes.some((box) => hits(path[i - 1], path[i], box)));
      }
    }
    for (const w of links.filter((w) => w.target === "apply")) {
      const path = paths.get(w.id)!;
      assert.equal(path.at(-1)!.y, apply.y + w.to.y);
      assert.equal(path.at(-2)!.y, apply.y + w.to.y);
    }
    const target = paths.get("target")!;
    const lane = target[2].y;
    assert.ok(paths.get("definition")![2].y - lane >= 16);
    if (Number.isFinite(previous)) assert.ok(Math.abs(previous - lane) <= 1);
    previous = lane;
    if (apply.y + 194 >= 1166 + 28) {
      assert.equal(target.length, 4);
      assert.equal(lane, apply.y + 194);
    }
  }
});

test("loop padding includes internal bends on every side and ignores incoming wires", () => {
  const scope = { id: "loop", label: "For each creature", members: new Set(["a", "b"]) };
  const boxes = ["a", "b"].map((id, i) => ({ id, x: i * 200, y: 0, width: 100, height: 100 }));
  const from = { x: 100, y: 50 }, to = { x: 0, y: 50 };
  const links = [{ id: "internal", source: "a", target: "b", from, to },
    { id: "external", source: "loop", target: "a", from, to }];
  const paths = new Map([
    ["internal", [from, { x: 150, y: 50 }, { x: 150, y: -60 }, { x: 360, y: -60 },
      { x: 360, y: 160 }, { x: -60, y: 160 }, { x: -60, y: 130 }, { x: 180, y: 130 },
      { x: 180, y: 50 }, { x: 200, y: 50 }]],
    ["external", [{ x: -1000, y: 50 }, to]],
  ]);
  const frame = scopeBounds(scope, boxes, links, paths)!;
  assert.equal(frame.x, -104);
  assert.equal(frame.y, -136);
  assert.equal(frame.x + frame.width, 404);
  assert.equal(frame.y + frame.height, 204);
});

test("what follows a Collect is outside the For each", () => {
  const [loop, all, end] = [step("For each", 0, 0), step("Collect", 0, 0), step("End", 0, 0)], cards = [loop, all, end];
  const wires = [{ id: "a", source: loop.id, sourceHandle: loop.rows[1].id, target: all.id, targetHandle: all.rows[0].id }, { id: "b", source: all.id, sourceHandle: all.rows[1].id, target: end.id, targetHandle: end.rows[0].id }];
  assert.deepEqual([...loopScopes(cards, wires)[0].members], [all.id]);
});

test("a new node goes beside the chosen one, or near what's on the screen, and never on top of another", () => {
  const box = (id: string, x: number, y: number, height = 300): Box => ({ id, x, y, width: 292, height });
  const covers = (p: { x: number; y: number }, b: Box) => p.x < b.x + b.width && b.x < p.x + 292 && p.y < b.y + b.height && b.y < p.y + 400;
  const boxes = [box("a", 0, 0), box("b", 364, 0), box("far", 5000, 4000)], screen = { x: -100, y: -100, width: 1500, height: 1200 };
  assert.deepEqual(besideThese(boxes, "b", screen), { x: 728, y: 0 });
  assert.deepEqual(besideThese(boxes, "a", screen), { x: 364, y: 340 }); // its right is taken, so under what took it
  assert.deepEqual(besideThese(boxes, "far", screen), { x: 5364, y: 4000 });
  // Nothing chosen: by what's in the middle of the screen, not by whatever is furthest right.
  assert.deepEqual(besideThese(boxes, undefined, screen), { x: 728, y: 0 });
  // The first of all goes where it can be seen.
  assert.deepEqual(besideThese([], undefined, screen), { x: 504, y: 300 });
  // A tall one isn't squeezed in where only a short one fits.
  const above = [box("top", 0, -900), box("low", 0, 0), box("side", 364, 0, 900)];
  assert.ok(!above.some((b) => { const p = besideThese(above, "low", screen, 660); return p.x < b.x + b.width && b.x < p.x + 292 && p.y < b.y + b.height && b.y < p.y + 660; }));
  // One after another, each beside the last: they wrap at the edge of the screen, and none covers another.
  const all = [...boxes];
  let chosen = "b";
  for (let i = 0; i < 6; i++) {
    const p = besideThese(all, chosen, screen);
    assert.ok(all.every((b) => !covers(p, b)), JSON.stringify(p));
    assert.ok(all.filter((b) => b.id !== "far").some((b) => Math.hypot(b.x - p.x, b.y - p.y) < 450), JSON.stringify(p));
    all.push(box((chosen = "n" + i), p.x, p.y, 400));
  }
  assert.ok(all.filter((b) => b.id.startsWith("n")).every((b) => b.x < 1500));
});
