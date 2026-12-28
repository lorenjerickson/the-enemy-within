import assert from "node:assert/strict";
import { test } from "node:test";
import { entity, enumCard, grant, handleEvent, row, subscriptions, type Card } from "../lib/diagram.ts";
import { everyFacet, type Facet, facetsOf, toggled, wiresShown } from "../lib/facets.ts";
import { kindLines, typeLines } from "../lib/field-types.ts";
import { find, findable } from "../lib/find.ts";
import { makeRoom, pack, PACKED, type Box } from "../lib/layout.ts";

type Doc = Parameters<typeof handleEvent>[0];
const wiresOf = (d: Doc) => [...kindLines(d.cards), ...typeLines(d.cards), ...subscriptions(d), ...d.cards.flatMap((c) => c.rows.filter((r) => (r.group === "Relationships" || r.group === "Grants") && r.ref).map((r) => ({ id: r.id, source: c.id, target: r.ref!, sourceHandle: r.id })))];
const only = (...shown: Facet[]) => everyFacet.filter((f) => !shown.includes(f));
const field = (name: string, to: Card, kind: "entity" | "enum" = "entity") => ({ ...row("Fields", name, to.name), fieldType: { kind, id: to.id } });

/** A harbor, and a kitchen: nothing in common but what a domain can have. */
function harbor(): Doc {
  const [vessel, ship, dock, crane] = ["Vessel", "Ship", "Dock", "Crane"].map((n, i) => entity(n, i * 900, i * 70)) as [Card, Card, Card, Card], size = enumCard("Size", 0, 2000);
  ship.kindOf = vessel.id; ship.rows.push(field("size", size, "enum") as never, { ...row("Relationships", "berth", "Dock"), ref: dock.id });
  const in_ = row("Publishes", "ship.docked", "ship:Ship"); ship.rows.push(in_);
  const d = { version: 1, cards: [vessel, ship, dock, crane, size], wires: [] } as unknown as Doc;
  assert.equal(handleEvent(d, ship, in_, dock), undefined); assert.equal(grant(d, dock, crane), undefined);
  return d;
}
function kitchen(): Doc {
  const [pot, stove] = [entity("Pot", 40, 40), entity("Stove", 3000, 40)], boils = row("Publishes", "boils over", "pot:Pot");
  pot.rows.push(field("on", stove) as never, boils);
  const d = { version: 1, cards: [pot, stove], wires: [] } as unknown as Doc;
  assert.equal(handleEvent(d, pot, boils, stove), undefined);
  return d;
}
const words = (d: Doc, hidden: Facet[]) => wiresShown(d.cards, wiresOf(d), hidden).map((w) => { const c = d.cards.find((x) => x.id === w.source)!; return w.sourceHandle === "kind" ? "a kind of" : c.rows.find((r) => r.id === w.sourceHandle)!.name; });

test("each part of the nodes takes its own wires with it, in two systems with nothing in common; what a thing is a kind of always shows", () => {
  const h = harbor(), k = kitchen(), before = structuredClone([h, k]);
  assert.deepEqual(words(h, []), ["a kind of", "size", "ship.docked", "berth", "Crane"]);
  assert.deepEqual(words(h, [...everyFacet]), ["a kind of"]);
  for (const [f, w] of [["Fields", ["size"]], ["Relationships", ["berth"]], ["Grants", ["Crane"]], ["Publishes", ["ship.docked"]], ["Handles", ["ship.docked"]], ["Values", []], ["Map", []], ["Starts", []]] as const) assert.deepEqual(words(h, only(f)), ["a kind of", ...w], f);
  assert.deepEqual([words(k, only("Handles")), words(k, only("Fields")), words(k, [...everyFacet])], [["boils over"], ["on"], []]);
  assert.deepEqual([h, k], before, "nothing of the diagram changes");
});

test("the chosen one's wires all show, from it and to what it handles, whatever is hidden on the rest", () => {
  const h = harbor(), all = wiresOf(h), of = (id?: string) => wiresShown(h.cards, all, everyFacet, id).map((w) => `${h.cards.find((c) => c.id === w.source)!.name} > ${h.cards.find((c) => c.id === w.target)!.name}`), id = (n: string) => h.cards.find((c) => c.name === n)!.id;
  assert.deepEqual([of(), of(id("Ship")), of(id("Dock")), of(id("Vessel"))], [["Ship > Vessel"], ["Ship > Vessel", "Ship > Size", "Ship > Dock", "Ship > Dock"], ["Ship > Vessel", "Ship > Dock", "Dock > Crane"], ["Ship > Vessel"]]);
});

test("only what some node has a place for is offered; all and none are what the toggles come to", () => {
  assert.deepEqual([facetsOf(harbor().cards), facetsOf(kitchen().cards).includes("Values"), facetsOf([])], [everyFacet, false, []]);
  const offered = facetsOf(kitchen().cards);
  assert.deepEqual(toggled(["Fields"], "Fields", offered), []);
  assert.deepEqual(toggled(["Values", "Fields"], "Fields", offered), [], "one it doesn't offer hides nothing");
  assert.deepEqual(offered.reduce<Facet[]>((hidden, f) => toggled(hidden, f, offered), []), everyFacet);
  assert.deepEqual(toggled([...everyFacet], "Grants", offered), only("Grants"));
});

test("packed: nothing overlaps, it's shaped to the screen, what's linked is close, and there's little room left over", () => {
  for (const [count, height] of [[40, () => 46], [34, (i: number) => 60 + ((i * 97) % 11) * 45], [1, () => 50], [2, () => 400]] as const) for (const canvas of [{ width: 1900, height: 1250 }, { width: 620, height: 700 }]) {
    const boxes: Box[] = Array.from({ length: count }, (_, i) => ({ id: "n" + i, x: i * 5000, y: 0, width: 208, height: height(i) }));
    const links = boxes.slice(1).map((b, i) => ({ id: "w" + i, source: b.id, target: "n" + Math.floor(i / 3), from: { x: 208, y: 20 }, to: { x: 0, y: 20 } }));
    const placed = pack(boxes, links, canvas), a = (b: Box, c: Box) => b.x < c.x + c.width && c.x < b.x + b.width && b.y < c.y + c.height && c.y < b.y + b.height;
    assert.deepEqual(placed.map((b) => b.id), boxes.map((b) => b.id));
    assert.ok(!placed.some((b, i) => placed.some((c, j) => i < j && a(b, c))));
    if (count < 30) continue;
    const w = Math.max(...placed.map((b) => b.x + b.width)), h = Math.max(...placed.map((b) => b.y + b.height)), room = placed.reduce((s, b) => s + (b.width + PACKED.across) * (b.height + PACKED.down), 0);
    assert.ok(room / ((w + PACKED.across) * (h + PACKED.down)) > 0.8, "full");
    assert.ok(w / h > (canvas.width / canvas.height) / 1.6 && w / h < (canvas.width / canvas.height) * 1.6, `${w} by ${h}`);
    const near = (bs: Box[]) => links.reduce((s, l) => { const p = bs.find((b) => b.id === l.source)!, q = bs.find((b) => b.id === l.target)!; return s + Math.abs(p.x - q.x) + Math.abs(p.y - q.y); }, 0);
    const mixed = placed.map((b, i) => ({ ...b, id: placed[(i * 7) % count]!.id }));
    assert.ok(near(placed) < near(mixed) * 0.6, "linked things are close");
  }
});

test("a node that opens up moves down only what's under it, and they go back when it closes", () => {
  const spots = new Map([["a", { x: 0, y: 0 }], ["b", { x: 0, y: 90 }], ["c", { x: 0, y: 180 }], ["d", { x: 280, y: 90 }]]);
  assert.deepEqual(makeRoom(spots, () => 50), spots);
  assert.deepEqual(["a", "b", "c", "d"].map((id) => makeRoom(spots, (x) => (x === "a" ? 200 : 50)).get(id)!.y), [0, 240, 330, 90]);
});

test("what's found says which part of its node it's in", () => {
  const all = findable(harbor(), { conditions: [], filters: [], formulas: [], vocabulary: {} } as never), facet = (q: string) => find(all, q)[0]!.facet;
  assert.deepEqual([facet("ship.docked"), facet("berth"), facet("Crane"), facet("size")], ["Publishes", "Relationships", undefined, undefined]);
});
