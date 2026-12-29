import assert from "node:assert/strict";
import { test } from "node:test";
import { example, ruleShown, rulesView } from "../lib/diagram.ts";
import { restoreView, readView, sectionKey, toggleAll, toggleSection, writeView } from "../lib/studio-view.ts";

const doc = example();
const handler = doc.cards.find((c) => c.rule)!;
const entity = doc.cards.find((c) => c.kind === "entity")!;
const viewport = { x: -630.5, y: 32, zoom: 1.2 };
const view = { rules: true, selected: handler.id, tab: 1, viewport };
const stored = (changes: object = {}) => JSON.stringify({ revision: 7, ...view, ...changes });

test("restore the exact handler or step among duplicate names and preserve the mode", () => {
  const second = example();
  const combined = { ...doc, cards: [...doc.cards, ...second.cards], wires: [...doc.wires, ...second.wires] };
  for (const card of second.cards.filter((c) => c.rule || c.operation === "Apply effect")) {
    const result = restoreView(stored({ selected: card.id }), combined, 7);
    assert.deepEqual(result, { ...view, selected: card.id });
    assert.ok(!rulesView(combined, result.selected).cards.some((c) => c.id === handler.id));
  }
  const all = { ...view, rules: "all", tab: 2 };
  assert.deepEqual(restoreView(stored(all), doc, 7), all);
  const domain = { ...view, rules: false, selected: entity.id, tab: 0 };
  assert.deepEqual(restoreView(stored(domain), doc, 7), domain);
});

test("stale selection and hidden or deleted cards cannot restore an unrelated viewport", () => {
  const fallback = { rules: true, selected: handler.id, tab: 1 };
  assert.deepEqual(restoreView(stored({ selected: "deleted" }), doc, 7), fallback);
  const hidden = doc.cards.find((c) => c.name === "Gas cloud")!;
  assert.deepEqual(restoreView(stored({ selected: hidden.id }), doc, 7), fallback);
  assert.deepEqual(restoreView(stored({ rules: false }), doc, 7),
    { rules: false, selected: entity.id, tab: 1 });
  assert.deepEqual(restoreView(stored(), { ...doc, cards: [], wires: [] }, 7),
    { rules: false, selected: "", tab: 1 });
});

test("ignore broken preferences and discard stale or invalid cameras", () => {
  for (const raw of [null, "bad", "null", "[]", stored({ rules: "unknown" })]) {
    assert.deepEqual(restoreView(raw, doc, 7), { rules: false, selected: entity.id, tab: 0 });
  }
  assert.equal(restoreView(stored({ tab: 42 }), doc, 7).tab, 0);
  assert.deepEqual(restoreView(stored(), doc, 8), { rules: true, selected: handler.id, tab: 1 });
  for (const camera of [{ zoom: 0 }, { zoom: 3 }, { x: "0" }, { y: Infinity }]) {
    assert.equal(restoreView(stored({ viewport: { ...viewport, ...camera } }), doc, 7).viewport, undefined);
  }
});

test("store only view fields per system and tolerate unavailable storage", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  const data = new Map<string, string>();
  try {
    Object.defineProperty(globalThis, "sessionStorage", { configurable: true, value: {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
    } });
    const extra = { ...view, doc, viewport: { ...viewport, cards: doc.cards } };
    writeView("one", 7, extra);
    assert.equal(readView("two"), null);
    assert.deepEqual(JSON.parse(readView("one")!), { revision: 7, ...view });
    Object.defineProperty(globalThis, "sessionStorage", { get() { throw Error("disabled"); } });
    assert.equal(readView("one"), null);
    assert.doesNotThrow(() => writeView("one", 7, view));
  } finally {
    if (original) Object.defineProperty(globalThis, "sessionStorage", original);
    else Reflect.deleteProperty(globalThis, "sessionStorage");
  }
});

test("section visibility is independent by entity and group and restores without touching the diagram", () => {
  const before = JSON.stringify(doc);
  const other = doc.cards.find((c) => c.kind === "entity" && c !== entity)!;
  const events = sectionKey(entity.id, "Publishes");
  const links = sectionKey(entity.id, "Relationships");
  const peer = sectionKey(other.id, "Publishes");
  const keys = [events, links, peer].reduce<string[]>(toggleSection, []);
  assert.deepEqual(toggleSection(keys, events), [links, peer]);
  const collapsed = [...keys, events, "Fields:deleted", sectionKey(handler.id, "Fields"), null];
  const restored = restoreView(stored({ collapsed }), doc, 7);
  assert.deepEqual(restored.collapsed, keys);
  assert.deepEqual(restored.viewport, viewport);
  assert.deepEqual(restoreView(stored({ collapsed: "bad" }), doc, 7), view);
  assert.equal(JSON.stringify(doc), before);
});

test("one control closes every part of an entity, or opens them all once they're all closed; another entity's stay as they are", () => {
  const other = sectionKey("b", "Fields"), closed = toggleAll([other, sectionKey("a", "Fields")], "a");
  assert.deepEqual([closed.includes(other), ["Fields", "Commands", "Starts"].every((g) => closed.includes(sectionKey("a", g)))], [true, true]);
  assert.deepEqual(toggleAll(closed, "a"), [other]);
  assert.deepEqual(toggleAll(toggleSection(closed, sectionKey("a", "Fields")), "a").sort(), [...closed].sort(), "with one open, it closes them");
});

test("the rule canvas stays on its rule when what's chosen on it is removed, connected or not, and over a reload", () => {
  const second = example(), loose = { ...structuredClone(second.cards.find((c) => c.kind === "step" && !c.rule)!), id: "loose" };
  const both = { ...doc, cards: [...doc.cards, ...second.cards, loose], wires: [...doc.wires, ...second.wires] }, rule = second.cards.find((c) => c.rule)!.id, step = second.cards.find((c) => c.operation === "Apply effect")!.id;
  const on = (d: typeof both, id: string) => rulesView(d, id).cards.filter((c) => c.rule).map((c) => c.id), without = (id: string) => ({ ...both, cards: both.cards.filter((c) => c.id !== id), wires: both.wires.filter((w) => w.source !== id && w.target !== id) });
  for (const id of ["loose", step]) {
    const at = ruleShown(both, ruleShown(both, step, step), id);
    assert.deepEqual([at, ruleShown(without(id), at, id), on(without(id), ruleShown(without(id), at, id))], [rule, rule, [rule]]);
  }
  assert.equal(ruleShown(both, rule, handler.id), handler.id, "choosing something on another rule goes there");
  const kept = { ...view, rule };
  assert.deepEqual(restoreView(stored({ rule, selected: "loose" }), both, 7), { ...kept, selected: "loose" });
  assert.deepEqual(restoreView(stored({ rule, selected: "loose" }), without("loose"), 7), { ...kept, selected: rule });
});
