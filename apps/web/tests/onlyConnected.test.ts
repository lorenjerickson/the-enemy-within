import assert from "node:assert/strict";
import { test } from "node:test";
import { entity, enumCard, example, rulesView, type Card } from "../lib/diagram.ts";
import { everyFacet, wiresShown } from "../lib/facets.ts";
import { kindLines, linesFrom, typeLines } from "../lib/field-types.ts";
import { gatherAround, route } from "../lib/layout.ts";
import { connectedTo, follow, track } from "../lib/only-connected.ts";
import { restoreView } from "../lib/studio-view.ts";

const ids = (cards: Card[]) => cards.map((c) => c.id);

test("on a rule: the chosen step, what a wire goes straight to or from, and only those wires", () => {
  const d = example(), before = structuredClone(d), view = rulesView(d, d.cards.find((c) => c.rule)!.id);
  for (const c of view.cards) {
    const shown = connectedTo(c.id, ids(view.cards), view.wires)!;
    const near = new Set(view.wires.flatMap((w) => (w.source === c.id ? [w.target] : w.target === c.id ? [w.source] : [])));
    assert.deepEqual(new Set(shown.ids), new Set([c.id, ...near]));
    assert.ok(shown.wires.every((w) => w.source === c.id || w.target === c.id));
    // Brought together for the screen only.
    const at = new Map(view.cards.map((x) => [x.id, { ...x.position, id: x.id, width: 292, height: 200 }]));
    const links = shown.wires.map((w) => ({ ...w, from: { x: 292, y: 60 }, to: { x: 0, y: 60 } }));
    const placed = gatherAround(c.id, shown.ids.map((id) => at.get(id)!), links, { width: 900, height: 700 });
    assert.deepEqual(new Set(placed.map((b) => b.id)), new Set(shown.ids));
    assert.equal(route(placed, links).size, links.length);
  }
  assert.deepEqual(d, before);
});

test("on another system's domain: a field's type, what it's a kind of and an enum all count, two steps away doesn't", () => {
  const ship = entity("Ship", 0, 0), engine = entity("Engine", 900, 0), vessel = entity("Vessel", 0, 900), port = entity("Port", 5000, 5000), size = enumCard("Size", 0, 2000);
  const field = (name: string, to: Card) => ({ id: name + to.id, group: "Fields" as const, name, type: to.name, fieldType: { kind: "entity" as const, id: to.id } });
  ship.rows.push(field("engine", engine));
  ship.rows.push({ id: "s", group: "Fields", name: "size", type: "Size", fieldType: { kind: "enum", id: size.id } });
  ship.kindOf = vessel.id;
  engine.rows.push(field("made in", port));
  const cards = [ship, engine, vessel, port, size], wires = [...kindLines(cards), ...typeLines(cards)];
  assert.deepEqual(new Set(connectedTo(ship.id, ids(cards), wires)!.ids), new Set([ship.id, engine.id, vessel.id, size.id]));
  assert.deepEqual(new Set(connectedTo(port.id, ids(cards), wires)!.ids), new Set([port.id, engine.id]));
  assert.equal(connectedTo("gone", ids(cards), wires), undefined);
});

test("it goes along with what's chosen; something just added shows beside it instead", () => {
  let t = follow(track, "d", ["a", "b", "c"], "a");
  assert.equal(t.at, "a");
  assert.equal(follow(t, "d", ["a", "b", "c"], "a"), t);
  t = follow(t, "d", ["a", "b", "c"], "b");
  assert.equal(t.at, "b");
  t = follow(t, "d", ["a", "b", "c", "new"], "new");
  assert.deepEqual([t.at, t.added], ["b", ["new"]]);
  assert.deepEqual(connectedTo(t.at, t.ids, [{ source: "a", target: "b" }], t.added)!.ids, ["a", "b", "new"]);
  t = follow(t, "d", t.ids, undefined); // a wire is chosen
  assert.equal(t.at, "b");
  t = follow(t, "d", t.ids, "c");
  assert.deepEqual([t.at, t.added], ["c", []]);
  // Another canvas: nothing on it is new.
  t = follow(t, "rule", ["x", "y"], "y");
  assert.deepEqual([t.at, t.added], ["y", []]);
});

test("nothing chosen is kept on a reload, with where the canvas was", () => {
  const d = example(), viewport = { x: 1, y: 2, zoom: 0.5 };
  const view = (rules: boolean | "all") => restoreView(JSON.stringify({ revision: 1, rules, selected: "", tab: 0, viewport }), d, 1);
  assert.deepEqual(view(false), { rules: false, selected: "", tab: 0, viewport });
  assert.deepEqual(view("all"), { rules: "all", selected: "", tab: 0, viewport });
  assert.ok(view(true).selected);
});

test("fifteen around one: none overlap, every wire has a way, and they take the canvas's shape", () => {
  const box = (id: string, height: number) => ({ id, x: 0, y: 0, width: 292, height });
  const boxes = [box("hub", 1100), ...Array.from({ length: 15 }, (_, i) => box("n" + i, 380 + (i % 3) * 90))];
  const links = boxes.slice(1).map((b, i) => (i < 4 ? { id: b.id, source: b.id, target: "hub", from: { x: 292, y: 100 }, to: { x: 0, y: 20 } } : { id: b.id, source: "hub", target: b.id, from: { x: 292, y: 100 + i * 60 }, to: { x: 0, y: 20 } }));
  const shape = (canvas: { width: number; height: number }) => {
    const placed = gatherAround("hub", boxes, links, canvas), hub = placed.find((b) => b.id === "hub")!;
    for (const a of placed) for (const b of placed) assert.ok(a === b || a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
    assert.equal(route(placed, links).size, links.length);
    for (const b of placed) if (b !== hub) assert.equal(b.x < hub.x, Number(b.id.slice(1)) < 4);
    const xs = placed.flatMap((b) => [b.x, b.x + b.width]), ys = placed.flatMap((b) => [b.y, b.y + b.height]);
    return (Math.max(...xs) - Math.min(...xs)) / (Math.max(...ys) - Math.min(...ys));
  };
  assert.ok(shape({ width: 1880, height: 1250 }) > shape({ width: 700, height: 1000 }));
});

test("what connects to the chosen one is there as surely as what it connects to, whatever is hidden on the rest", () => {
  const crew = entity("Crew", 0, 0), ship = entity("Ship", 900, 0), dock = entity("Dock", 1800, 0), sea = entity("Sea", 2700, 0);
  crew.rows.push({ id: "aboard", group: "Fields", name: "aboard", type: "Ship", fieldType: { kind: "entity", id: ship.id } });
  sea.rows.push({ id: "ships", group: "Fields", name: "ships", type: "List of Ship", fieldType: { kind: "list", of: { kind: "entity", id: ship.id } } });
  ship.rows.push({ id: "berth", group: "Relationships", name: "berth", type: "Dock", ref: dock.id });
  const cards = [crew, ship, dock, sea], every = cards.flatMap((c) => c.rows.flatMap((r) => linesFrom(r).map((target) => ({ source: c.id, sourceHandle: r.id, target }))));
  assert.deepEqual(new Set(connectedTo(ship.id, ids(cards), every)!.ids), new Set(ids(cards)));
  assert.equal(connectedTo(ship.id, ids(cards), every)!.wires.length, 3);
  assert.deepEqual(new Set(connectedTo(ship.id, ids(cards), wiresShown(cards, every, everyFacet, ship.id))!.ids), new Set([ship.id, dock.id]), "the lines left once parts are hidden don't say it");
});
