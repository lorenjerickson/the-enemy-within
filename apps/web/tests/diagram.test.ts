import { actionDetail, effectText } from "../lib/diagram-actions";
import { evaluateCondition, evaluateFilter, conditionConnection } from "../lib/conditions";
import { editableDiagram, propertyChoices, propertySource } from "../lib/properties";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Diagram } from "@wanderlust/contracts";
import { addRule, portUnder, blocksOf, handledAbove, handleEvent, stopHandling, effectUse, poisonChain, upgradePoison, row, canUpgradeFilter, upgradeFilter, example, subscriptions, prune, compatible, rulesView, entity, step, cardPresentation, setPublish, shapes, bind, setParts, partsOf, renameEvent, renameCard, eventUsers } from "../lib/diagram.ts";
import { findable } from "../lib/find.ts";
import { listRules } from "../lib/rule-list.ts";

test("independent handlers keep their publisher and payload across a save and a move", () => {
  const d = Diagram.parse(JSON.parse(JSON.stringify(example())));
  const [e, p, t] = d.cards;
  e.position.x += 420;
  const handlers = t.rows.filter((r) => r.group === "Handles");
  assert.deepEqual(
    handlers.map((h) => h.ref),
    [e.id, p.id],
  );
  assert.deepEqual(
    subscriptions(d).map((w) => [w.source, w.sourceHandle, w.target, w.targetHandle]),
    [e, p].map((c, i) => [c.id, c.rows.find((r) => r.group === "Publishes")!.id, t.id, handlers[i].id]),
  );
  const context = d.cards.find((c) => c.rule === handlers[0].id)!;
  assert.deepEqual(
    context.rows.map((r) => r.name),
    ["event", "publisher", "self", "participants", "triggered"],
  );
  assert.ok(d.wires.some((w) => w.source === context.id && w.sourceHandle === context.rows[3].id));
  d.cards.splice(1, 1);
  prune(d);
  assert.equal(t.rows.filter((r) => r.group === "Handles").length, 1);
  assert.ok(!d.cards.some((c) => c.rule === handlers[1].id));
  assert.ok(d.cards.includes(context));
});
test("a save cannot consume a collection", () => {
  assert.equal(compatible("Creature[]", "Creature"), false);
  assert.equal(compatible("Creature[]", "Any[]"), true);
});

test("each trap focuses only its own gas flow, with the steps still to connect, without changing the draft", () => {
  const a = example(), b = example();
  const pending = step("End", 0, 0);
  const doc = Diagram.parse({
    version: 1,
    conditions: [...a.conditions!, ...b.conditions!], effects: [...a.effects ?? [], ...b.effects!],
    cards: [entity("Character", 0, 0), ...a.cards, ...b.cards, pending],
    wires: [...a.wires, ...b.wires],
  });
  const before = structuredClone(doc);
  for (const d of [a, b]) {
    const [encounter, plate, trap] = d.cards;
    const ctx = d.cards.find((c) => c.rule)!;
    const view = rulesView(doc, ctx.id);
    assert.deepEqual(rulesView(doc, trap.id), view);
    assert.deepEqual(rulesView(doc, d.cards.find((c) => c.action === "save")!.id), view);
    // A step not connected yet can be connected in the rule that's open.
    assert.equal(view.cards.at(-1)!.id, pending.id);
    const ids = view.cards.slice(0, -1).map((c) => c.id);
    assert.equal(ids.length, 12);
    assert.ok(ids.every((id) => d.cards.some((c) => c.id === id)));
    assert.deepEqual(ids.slice(0, 2), [encounter.id, trap.id]);
    const port = (id: string, handle: string) => {
      const c = view.cards.find((c) => c.id === id)!;
      return c.name + "." + c.rows.find((r) => r.id === handle)!.name;
    };
    assert.deepEqual(view.wires.map((w) => port(w.source, w.sourceHandle) + " → " + port(w.target, w.targetHandle)), [
      "Encounter.Round started → Trap.Resolve gas exposure",
      "Trap.Resolve gas exposure → Resolve gas exposure.event",
      "Resolve gas exposure.participants → For each.collection",
      "Resolve gas exposure.self → Read cloud.trap",
      "For each.current → Creature in Area.creature",
      "For each.current → Inside cloud?.item",
      "Read cloud.area → Creature in Area.area",
      "Creature in Area.result → Inside cloud?.condition",
      "Inside cloud?.passed → Request save.creature",
      "Poisoned.effect → Request save.effect",
      "Request save.pass → Resisted.when",
      "Request save.fail → Apply effect.when",
      "Inside cloud?.passed → Apply effect.target",
      "Poisoned.effect → Apply effect.effect",
      "Apply effect.applied → Effect applied.when",
    ]);
    const used = new Set(view.wires.flatMap((w) => [w.sourceHandle, w.targetHandle]));
    assert.ok(view.cards.filter((c) => c.kind === "entity").every((c) => c.rows.length && c.rows.every((r) => used.has(r.id))), "an entity shows only what this rule uses");
    assert.ok(view.cards.filter((c) => c.kind === "step").every((c) => c.rows.length === doc.cards.find((o) => o.id === c.id)!.rows.length), "a step shows every port");
    const activate = d.cards.find((c) => c.name === "Activate trap")!;
    const focused = rulesView(doc, activate.id);
    assert.deepEqual(focused.cards.map((c) => c.id), [plate.id, trap.id, activate.id, d.cards.find((c) => c.action === "write")!.id, pending.id]);
    assert.equal(focused.wires.length, 4);
    assert.deepEqual(rulesView(doc, plate.id), focused);
    assert.deepEqual(rulesView(doc, trap.id, true).cards, doc.cards);
  }
  assert.deepEqual(Diagram.parse(JSON.parse(JSON.stringify(doc))), before);
});

test("a blank rule workspace exposes entities for initial wiring", () => {
  const cards = [entity("Creature", 0, 0), step("End", 0, 0)];
  assert.deepEqual(rulesView({ version: 1, cards, wires: [] }, cards[0].id).cards, cards);
});

test("operation titles and layout survive customization and rule focus", () => {
  for (const op of Object.keys(shapes)) {
    const base = step(op, 0, 0);
    const custom = { ...base, name: "Custom detail" };
    assert.deepEqual(cardPresentation(custom), { ...cardPresentation(base), title: { "Change value": "Change Value", "Ask to move": "Move Token", "Publish event": "Publish Event", "Give command": "Give Command", Calculate: "Add", "Join lists": "Combine lists" }[op] ?? op, detail: custom.name });
    assert.equal(cardPresentation(base).detail, "");
  }
  const doc = example();
  const view = rulesView(doc, doc.cards[2].id);
  for (const card of view.cards) {
    const original = doc.cards.find((c) => c.id === card.id)!;
    assert.deepEqual(cardPresentation(card), cardPresentation(original));
    assert.equal(cardPresentation(card).title, card.operation ?? card.name);
  }
  const read = view.cards.find((c) => c.name === "Read cloud")!;
  assert.deepEqual(cardPresentation(read), {
    title: "Read property",
    detail: "Read cloud",
    slots: cardPresentation(step("Read property", 0, 0)).slots,
  });
});


test("a new property read has no placeholder output and follows its exact handler", () => {
  const a = example(), b = example();
  const read = step("Read property", 0, 0);
  const doc = Diagram.parse({ version: 1, conditions: [...a.conditions!, ...b.conditions!], effects: [...a.effects ?? [], ...b.effects!], cards: [...a.cards, ...b.cards, read], wires: [...a.wires, ...b.wires] });
  const ctx = b.cards.find((c) => c.rule)!;
  assert.equal(read.rows.length, 1);
  assert.deepEqual(propertyChoices(doc, read), []);
  doc.wires.push({ id: "input", source: ctx.id, sourceHandle: ctx.rows[2].id, target: read.id, targetHandle: read.rows[0].id });
  prune(doc);
  assert.equal(propertySource(doc, read).root?.id, b.cards[2].id);
  const options = propertyChoices(doc, read);
  assert.deepEqual(options.map((o) => [o.label, o.type]), [
    ["Trap.active", "Boolean"], ["Trap.roundsRemaining", "Number"],
    ["Trap.cloud", "Gas cloud"], ["Trap.cloud → Gas cloud.area", "Area"],
  ]);
  assert.equal(options[3].path.owner, b.cards[3].id);
  assert.equal(options[3].path.via, b.cards[2].rows[2].id);
  doc.wires.at(-1)!.sourceHandle = ctx.rows[1].id;
  assert.equal(propertySource(doc, read).root?.id, b.cards[0].id);
  doc.wires.at(-1)!.sourceHandle = ctx.rows[3].id;
  assert.equal(propertySource(doc, read).root, undefined);
});

// Reconstruct the two-output read used by previously saved trap diagrams.
function oldPoison() {
  const d = example();
  const save = d.cards.find((c) => c.action === "save")!, apply = d.cards.find((c) => c.action === "apply")!;
  const read = d.cards.find((c) => c.operation === "Read property")!;
  const dc = row("Outputs", "saveDC", "Number");
  read.rows.push(dc);
  d.cards[3].rows.push(row("Fields", "saveDC", "Number"));
  Object.assign(save.rows[1], { name: "difficulty", type: "Number" });
  Object.assign(d.wires.find((w) => w.targetHandle === save.rows[1].id)!, { source: read.id, sourceHandle: dc.id });
  delete d.effects;
  delete save.action;
  delete apply.action;
  save.name = "Fortitude";
  apply.name = "Apply poison";
  apply.rows.splice(2, 1);
  d.cards = d.cards.filter((c) => !c.effectId && c.name !== "Effect applied" && !c.mutation);
  prune(d);
  return editableDiagram(d);
}

test("legacy example paths survive save and rename with wire and output IDs intact", () => {
  const old = oldPoison();
  const original = old.cards.find((c) => c.operation === "Read property")!;
  for (const r of original.rows) delete r.property;
  const doc = Diagram.parse(JSON.parse(JSON.stringify(editableDiagram(old))));
  const read = doc.cards.find((c) => c.id === original.id)!;
  const [,, trap, cloud] = doc.cards;
  assert.deepEqual(read.rows.map((r) => r.id), original.rows.map((r) => r.id));
  assert.deepEqual(read.rows.slice(1).map((r) => r.property), cloud.rows.map((r) => ({
    root: trap.id, via: trap.rows[2].id, owner: cloud.id, field: r.id,
  })));
  cloud.rows[1].name = "difficulty";
  prune(doc);
  assert.equal(read.rows[2].name, "difficulty");
  assert.deepEqual(doc.wires, old.wires);
  cloud.rows[1].type = "Text";
  prune(doc);
  assert.equal(read.rows[2].type, "Text");
  assert.deepEqual(doc.wires, old.wires.filter((w) => w.sourceHandle !== original.rows[2].id));
});

test("deselect, disconnect, retarget and same-name source replacement leave no dangling bindings", () => {
  for (const action of ["deselect", "disconnect", "relationship", "source"]) {
    const a = oldPoison(), b = example();
    const doc = Diagram.parse({ version: 1, conditions: [...a.conditions!, ...b.conditions!], effects: [...a.effects ?? [], ...b.effects!], cards: [...a.cards, ...b.cards], wires: [...a.wires, ...b.wires] });
    const read = doc.cards.find((c) => c.operation === "Read property")!;
    const input = doc.wires.find((w) => w.target === read.id)!;
    const dc = read.rows[2].id;
    if (action === "deselect") read.rows.splice(1, 1);
    if (action === "disconnect") doc.wires = doc.wires.filter((w) => w !== input);
    if (action === "relationship") doc.cards[2].rows[2].ref = b.cards[3].id;
    if (action === "source") {
      const ctx = b.cards.find((c) => c.rule)!;
      input.source = ctx.id;
      input.sourceHandle = ctx.rows[2].id;
    }
    prune(doc);
    assert.deepEqual(read.rows.slice(1).map((r) => r.id), action === "deselect" ? [dc] : []);
    assert.deepEqual(doc.wires.filter((w) => w.source === read.id).map((w) => w.sourceHandle), action === "deselect" ? [dc] : []);
    assert.deepEqual(doc.wires.slice(-b.wires.length), b.wires);
  }
});

test("a Boolean gates the same creature, skips a false item and continues with the next", () => {
  const doc = example();
  const def = doc.conditions![0];
  const area = { shape: "circle" as const, origin: { x: 0, y: 0 }, dir: 0, size: 1 };
  const items = [{ x: 1, y: 0 }, { x: 8, y: 0 }, { x: 0, y: 0 }];
  def.name = "Outside";
  const passes = items.map((item) => evaluateFilter(item, evaluateCondition(def, item, area)));
  assert.deepEqual(passes.map((p) => p.action), ["forward", "next", "forward"]);
  assert.equal(passes[0].item, items[0]);
  assert.equal(passes[2].item, items[2]);
  assert.ok(!("item" in passes[1]));
  def.test.negate = true;
  assert.equal(evaluateCondition(def, items[1], area), true);
});

test("editor and save validation enforce explicit typed inputs and reject mixed loop identities", () => {
  const a = example(), b = example(a.conditions);
  const doc = Diagram.parse({ version: 1, conditions: a.conditions, effects: [...a.effects ?? [], ...b.effects!], cards: [...a.cards, ...b.cards], wires: [...a.wires, ...b.wires] });
  const [loop, other] = doc.cards.filter((c) => c.each);
  const filter = doc.cards.find((c) => c.filterBy)!;
  const use = doc.cards.find((c) => c.conditionId)!;
  assert.equal(use.conditionId, b.cards.find((c) => c.conditionId)!.conditionId);
  assert.equal(cardPresentation(use).title, "Condition");
  assert.equal(cardPresentation(use).detail, "Creature in Area");
  assert.deepEqual(use.rows.map((r) => r.type), ["Creature", "Area", "Boolean"]);
  assert.deepEqual(filter.rows.map((r) => r.type), ["Creature", "Boolean", "Creature"]);
  assert.ok(conditionConnection(use, use.rows[2], filter, filter.rows[1]));
  assert.ok(conditionConnection(loop, loop.rows[1], filter, filter.rows[0]));
  for (const type of ["Any", "Predicate<Creature>", "Creature[]"]) {
    assert.ok(!conditionConnection(use, { ...use.rows[2], type }, filter, filter.rows[1]));
  }
  const item = doc.wires.find((w) => w.targetHandle === filter.rows[0].id)!;
  assert.equal(Diagram.safeParse({ ...doc, conditions: [] }).success, false);
  assert.equal(Diagram.safeParse({ ...doc, wires: [...doc.wires, { ...item, id: "duplicate" }] }).success, false);
  assert.equal(Diagram.safeParse({ ...doc, wires: doc.wires.filter((w) => w !== item) }).success, true);
  Object.assign(item, { source: other.id, sourceHandle: other.rows[1].id });
  assert.equal(Diagram.safeParse(doc).success, false);
  Object.assign(item, { source: loop.id, sourceHandle: loop.rows[1].id });
  doc.cards.find((c) => c.rule)!.rows.find((r) => r.name === "participants")!.type = "Item[]";
  assert.equal(Diagram.safeParse(doc).success, false);
  prune(doc);
  assert.equal(loop.rows[1].type, "Item");
  assert.ok(!doc.wires.some((w) => w.source === loop.id));
  assert.ok(Diagram.safeParse(doc).success);
});

test("legacy Filters and comparisons round trip without changing port IDs or adding definitions", () => {
  const filter = { ...entity("Inside cloud?", 0, 0), kind: "step", operation: "Filter",
    rows: [{ id: "old-area", name: "area", type: "Area", group: "Inputs" }] };
  const comparison = { ...entity("Compare", 0, 0), kind: "step", operation: "Condition" };
  const doc = { version: 1, cards: [filter, comparison], wires: [] };
  assert.deepEqual(Diagram.parse(doc), doc);
});

function oldTrap(predicate: boolean) {
  const d = oldPoison();
  const loop = d.cards.find((c) => c.each)!;
  const filter = d.cards.find((c) => c.filterBy)!;
  const use = d.cards.find((c) => c.conditionId)!;
  delete loop.each;
  loop.rows[1].type = "Any";
  const list = d.wires.find((w) => w.target === loop.id)!;
  const collection = d.wires.find((w) => w.targetHandle === filter.rows[0].id)!;
  const area = d.wires.find((w) => w.targetHandle === use.rows[1].id)!;
  d.wires = d.wires.filter((w) => w.targetHandle !== use.rows[0].id);
  for (const w of d.wires.filter((w) => w.source === filter.id)) {
    Object.assign(w, { source: loop.id, sourceHandle: loop.rows[1].id });
  }
  Object.assign(list, { target: filter.id, targetHandle: filter.rows[0].id });
  Object.assign(collection, { source: filter.id, sourceHandle: filter.rows[2].id, target: loop.id, targetHandle: loop.rows[0].id });
  Object.assign(filter.rows[0], { name: "list", type: predicate ? "Creature[]" : "Any[]" });
  Object.assign(filter.rows[2], { name: "matches", type: predicate ? "Creature[]" : "Any[]" });
  if (predicate) {
    filter.filterBy = "condition";
    filter.rows[1].type = "Predicate<Creature>";
    use.rows.shift();
    Object.assign(use.rows[1], { name: "test", type: "Predicate<Creature>" });
  } else {
    delete filter.filterBy;
    delete d.conditions;
    Object.assign(filter.rows[1], { name: "area", type: "Area" });
    Object.assign(area, { target: filter.id, targetHandle: filter.rows[1].id });
    d.cards = d.cards.filter((c) => c !== use);
    d.wires = d.wires.filter((w) => w.source !== use.id);
  }
  return Diagram.parse(d);
}

test("upgrading either previous trap preserves all wire IDs and leaves a second example untouched", () => {
  for (const predicate of [false, true]) {
    const a = oldTrap(predicate), b = example();
    const doc = Diagram.parse({ version: 1, conditions: [...a.conditions ?? [], ...b.conditions!], effects: b.effects,
      cards: [...a.cards, ...b.cards], wires: [...a.wires, ...b.wires] });
    const filter = doc.cards.find((c) => c.operation === "Filter")!;
    assert.ok(canUpgradeFilter(doc, filter));
    upgradeFilter(doc, filter);
    prune(doc);
    assert.equal(filter.filterBy, "item");
    assert.equal(canUpgradeFilter(doc, filter), false);
    assert.ok(Diagram.safeParse(doc).success);
    assert.deepEqual(doc.cards.filter((c) => b.cards.some((v) => v.id === c.id)), b.cards);
    assert.deepEqual(doc.wires.filter((w) => b.wires.some((v) => v.id === w.id)), b.wires);
    assert.ok(a.wires.every((w) => doc.wires.some((v) => v.id === w.id)));
    assert.deepEqual(doc.wires.filter((w) => w.source === filter.id).map((w) =>
      doc.cards.find((c) => c.id === w.target)!.operation), ["Request save", "Apply effect"]);
    const loop = doc.cards.find((c) => c.each)!;
    assert.deepEqual(doc.wires.filter((w) => w.source === loop.id).map((w) =>
      doc.cards.find((c) => c.id === w.target)!.operation).sort(), ["Condition", "Filter"]);
    assert.equal(rulesView(doc, filter.id).wires.length, 13);
  }
});

test("a shared legacy test is not silently rebound", () => {
  const doc = oldTrap(true);
  const use = doc.cards.find((c) => c.conditionId)!;
  const filter = doc.cards.find((c) => c.filterBy)!;
  doc.wires.push({ ...doc.wires.find((w) => w.source === use.id)!, id: "shared" });
  const original = structuredClone(doc);
  assert.equal(canUpgradeFilter(doc, filter), false);
  upgradeFilter(doc, filter);
  assert.deepEqual(doc, original);
});

test("one Effect drives both steps, keeps initial settings separate and exposes incomplete drafts", () => {
  const doc = example();
  const def = doc.effects![0];
  const source = doc.cards.find((c) => c.effectId)!;
  const save = doc.cards.find((c) => c.action === "save")!;
  const apply = doc.cards.find((c) => c.action === "apply")!;
  assert.equal(def.applySaveAttr, "fortitude");
  assert.equal(def.applySaveDc, null);
  assert.equal(def.duration, null);
  assert.deepEqual(def.modifiers, []);
  assert.match(effectText(def), /Incomplete/);
  assert.ok(!doc.cards.some((c) => c.rows.some((r) => r.name === "difficulty" || r.name === "saveDC")));
  assert.deepEqual(doc.wires.filter((w) => w.source === source.id).map((w) => w.target), [save.id, apply.id]);
  def.applySaveDc = 0;
  def.duration = { n: 2, unit: "rounds" };
  def.modifiers = [{ kind: "boost", target: "attack", value: "-2" }];
  for (const card of [save, apply]) {
    assert.match(actionDetail(doc, card), /Poisoned.*fortitude DC 0.*2 rounds.*attack -2/);
    assert.doesNotMatch(actionDetail(doc, card), /Incomplete/);
  }
  assert.deepEqual(Diagram.parse(JSON.parse(JSON.stringify(doc))), doc);
  assert.equal(Diagram.safeParse({ ...doc, effects: [{ ...def, applySaveDc: 41 }] }).success, false);
  assert.equal(Diagram.safeParse({ ...doc, effects: [{ ...def, modifiers: [{ kind: "boost", target: "unknown", value: "3" }] }] }).success, false);
  assert.equal(Diagram.safeParse({ ...doc, effects: [] }).success, false);
  const second = effectUse(def, 0, 0);
  doc.cards.push(second);
  const wire = doc.wires.find((w) => w.target === apply.id && w.source === source.id)!;
  wire.source = second.id;
  wire.sourceHandle = second.rows[0].id;
  assert.equal(Diagram.safeParse(doc).success, false);
  wire.source = source.id;
  wire.sourceHandle = source.rows[0].id;
  doc.wires.find((w) => w.target === apply.id && w.source === save.id)!.sourceHandle = save.rows[2].id;
  assert.equal(Diagram.safeParse(doc).success, false);
});

test("Mutation writes a typed field on the exact Trap, with trigger and completion but no Effect", () => {
  const doc = example();
  const write = doc.cards.find((c) => c.action === "write")!;
  const trap = doc.cards[2];
  const activate = doc.cards.find((c) => c.name === "Activate trap")!;
  const view = rulesView(doc, activate.id);
  assert.ok(view.cards.every((c) => !c.effectId));
  assert.equal(cardPresentation(write).title, "Change Value");
  assert.equal(actionDetail(doc, write), "Trap.active becomes true");
  assert.deepEqual(write.rows.map((r) => r.name), ["target", "when", "if", "value", "changed"]);
  const inputs = doc.wires.filter((w) => w.target === write.id);
  assert.deepEqual(inputs.map((w) => activate.rows.find((r) => r.id === w.sourceHandle)?.name), ["self", "triggered"]);
  const direct = { ...doc, effects: [], cards: doc.cards.filter((c) => view.cards.some((n) => n.id === c.id)), wires: inputs };
  assert.ok(Diagram.safeParse(direct).success);
  const bad = structuredClone(doc);
  Object.assign(bad.cards.find((c) => c.action === "write")!.mutation!, { value: 1 });
  assert.equal(Diagram.safeParse(bad).success, false);
  write.mutation = { owner: trap.id, field: trap.rows[1].id, type: "Number", way: "lose", value: 1 };
  assert.ok(Diagram.safeParse(doc).success);
  write.mutation.field = trap.rows[2].id;
  assert.equal(Diagram.safeParse(doc).success, false);
  prune(doc);
  assert.equal(write.mutation, undefined);
});

test("saved poison upgrades preserve the old domain field, other consumers and existing completion paths", () => {
  for (const custom of [true, false]) {
    const doc = oldPoison();
    const save = doc.cards.find((c) => c.operation === "Request save")!;
    const apply = doc.cards.find((c) => c.operation === "Apply effect")!;
    const read = doc.cards.find((c) => c.operation === "Read property")!;
    const oldCloud = structuredClone(doc.cards[3]);
    if (custom) {
      const end = step("End", 0, 0), compare = step("Ask player", 0, 0);
      compare.rows[0].type = "Number";
      doc.cards.push(end, compare);
      doc.wires.push({ id: "custom", source: apply.id, sourceHandle: apply.rows[2].id, target: end.id, targetHandle: end.rows[0].id },
        { id: "shared", source: read.id, sourceHandle: read.rows[2].id, target: compare.id, targetHandle: compare.rows[0].id });
    }
    const before = doc.wires.map((w) => w.id);
    assert.ok(poisonChain(doc, save));
    upgradePoison(doc, apply);
    prune(doc);
    assert.equal(poisonChain(doc, save), undefined);
    assert.deepEqual(doc.cards[3], oldCloud);
    assert.equal(read.rows.length, custom ? 3 : 2);
    assert.equal(doc.cards.some((c) => c.name === "Effect applied"), !custom);
    assert.equal(doc.wires.filter((w) => w.source === apply.id).length, 1);
    assert.ok(before.every((id) => doc.wires.some((w) => w.id === id)));
    assert.ok(Diagram.safeParse(doc).success);
  }
});

test("steps joined to each other before the rule stay with the rule that's open", () => {
  const doc = example(), rule = doc.cards.find((c) => c.rule)!;
  const read = step("Constant", 0, 0), publish = step("Publish event", 0, 0);
  doc.cards.push(read, publish);
  doc.wires.push({ id: "loose", source: read.id, sourceHandle: read.rows.find((r) => r.group === "Outputs")!.id, target: publish.id, targetHandle: publish.rows[0].id });
  const view = rulesView(doc, rule.id);
  assert.ok(view.focused && [read, publish].every((c) => view.cards.some((v) => v.id === c.id)));
});

test("choosing what a step publishes gives it what that event carries, and keeps what still fits", () => {
  const creature = entity("Creature", 0, 0), publish = step("Publish event", 0, 0);
  const down = { id: "down", group: "Publishes" as const, name: "went down", type: "subject:character" };
  const hurt = { id: "hurt", group: "Publishes" as const, name: "health changed", type: "subject:character, before:int" };
  creature.rows.push(down, hurt);
  const doc = { version: 1 as const, cards: [creature, publish], wires: [] };
  const inputs = () => publish.rows.filter((r) => r.group === "Inputs").map((r) => r.name + ":" + r.type);
  setPublish(doc, publish, creature, down);
  assert.deepEqual([publish.publish, publish.name, inputs()], [{ entity: creature.id, event: "down" }, "went down", ["when:Signal", "if:Boolean", "subject:Creature"]]);
  const kept = publish.rows.map((r) => r.id);
  setPublish(doc, publish, creature, hurt);
  assert.deepEqual(inputs(), ["when:Signal", "if:Boolean", "subject:Creature", "before:Number"]);
  assert.ok(kept.every((id) => publish.rows.some((r) => r.id === id)));
});

test("an event's name and what it carries change everywhere it's heard or published, and what's kept stays connected", () => {
  const owner = entity("Creature", 0, 0, [row("Publishes", "Health changed", "creature:Creature, before:Number")]), event = owner.rows[0];
  const doc: Diagram = { version: 1, cards: [owner], wires: [] };
  const handler = bind(doc, owner, event, owner), out = step("Publish event", 0, 0);
  doc.cards.push(out);
  setPublish(doc, out, owner, event);
  const port = (c: typeof owner, name: string) => c.rows.find((r) => r.name === name && r.group !== "Handles")!;
  doc.wires.push({ id: "a", source: handler.id, sourceHandle: port(handler, "creature").id, target: out.id, targetHandle: port(out, "creature").id },
    { id: "b", source: handler.id, sourceHandle: port(handler, "triggered").id, target: out.id, targetHandle: port(out, "when").id });
  setParts(doc, event, [{ name: "who", type: "Creature" }, { name: "before", type: "Number" }, { name: "cause", type: "Text" }].slice(0, 2));
  setParts(doc, event, [...partsOf(event), { name: "cause", type: "Text" }]);
  renameEvent(doc, event, "Got hurt");
  renameCard(doc, owner, "Being");
  prune(doc);
  assert.deepEqual([event.type, out.name, doc.wires.length], ["who:Being, before:Number, cause:Text", "Got hurt", 2 + doc.wires.filter((w) => w.target === handler.id).length]);
  assert.deepEqual(handler.rows.slice(3).map((r) => r.name + ":" + r.type), ["who:Being", "before:Number", "cause:Text", "triggered:Signal"]);
  assert.deepEqual(eventUsers(doc, event.id), [handler.name]);
});
test("an event is dragged to who handles it: two entities can, a kind hears what its parent does, and taking a wire away takes its rule", () => {
  const bell = entity("Bell", 0, 0), lamp = entity("Lamp", 0, 0), door = entity("Door", 0, 0), spot = { ...entity("Spotlight", 0, 0), kindOf: lamp.id };
  const rung = row("Publishes", "rung", "bell:Bell");
  bell.rows.push(rung);
  const d = { version: 1 as const, cards: [bell, lamp, door, spot], wires: [] } as Parameters<typeof handleEvent>[0];
  assert.deepEqual([handleEvent(d, bell, rung, lamp), handleEvent(d, bell, rung, door), handleEvent(d, bell, rung, bell)], [undefined, undefined, undefined]);
  assert.deepEqual(subscriptions(d).map((w) => [w.source, w.sourceHandle, w.target]), [[bell.id, rung.id, bell.id], [bell.id, rung.id, lamp.id], [bell.id, rung.id, door.id]]);
  assert.equal(handleEvent(d, bell, rung, door), "Door already handles “rung”.");
  assert.deepEqual(handledAbove(d, spot).map((x) => [x.from.name, x.r.name]), [["Lamp", "rung"]]);
  // Said, and nothing more: no rule until one is added.
  assert.deepEqual([d.cards.length, eventUsers(d, rung.id)], [4, ["Bell", "Lamp", "Door"]]);
  const of = (c: typeof bell) => c.rows.find((r) => r.group === "Handles")!.id;
  stopHandling(d, of(bell));
  const a = { rule: addRule(d, of(lamp))! }, b = { rule: addRule(d, of(door))! };
  assert.deepEqual([a.rule.name, b.rule.name, a.rule.rule, lamp.rows.filter((r) => r.group === "Handles").length], ["rung", "rung · Door", of(lamp), 1]);
  assert.deepEqual(a.rule.rows.filter((r) => r.name === "self" || r.name === "bell").map((r) => [r.name, r.type]), [["self", "Lamp"], ["bell", "Bell"]]);

  const mine = step("Constant", 0, 0), both = step("Constant", 0, 0), loose = step("Constant", 0, 0);
  d.cards.push(mine, both, loose);
  const wire = (from: typeof bell, to: typeof bell) => d.wires.push({ id: from.id + to.id, source: from.id, target: to.id, sourceHandle: from.rows.at(-1)!.id, targetHandle: to.rows[0].id });
  wire(a.rule, mine); wire(a.rule, both); wire(b.rule, both);
  assert.deepEqual(blocksOf(d, a.rule.rule!), [mine]);
  stopHandling(d, a.rule.rule!);
  assert.deepEqual(subscriptions(d).map((w) => w.target), [door.id]);
  assert.deepEqual([a.rule, mine, both, loose, b.rule].map((c) => d.cards.some((x) => x.id === c.id)), [false, false, true, true, true]);
});
test("a wire let go anywhere on an entity is for the entity: an event, a relationship, an action it grants; and nothing else is", () => {
  const from = { ...entity("Encounter", 0, 0), rows: [row("Fields", "round", "Number"), row("Relationships", "in", "Place"), row("Grants", "Flee", "Flee"), row("Publishes", "encounter.started", "")] }, to = entity("Creature", 0, 0), other = step("Constant", 0, 0);
  const at = (i: number) => from.rows[i].id;
  assert.deepEqual([at(3), at(1), at(2), "new", "grant"].map((p) => portUnder(false, from, p, to)), Array(5).fill("entity"));
  assert.deepEqual([at(0), "kind", null].map((p) => portUnder(false, from, p, to)), [undefined, undefined, undefined]);
  assert.equal(portUnder(false, from, at(3), other), undefined);
  assert.equal(portUnder(false, from, at(3), undefined), undefined);
  assert.equal(portUnder(false, from, at(3), from), "entity", "its own event too");
  assert.deepEqual([at(3), at(1)].map((p) => portUnder(true, from, p, to)), ["new", undefined], "on the rules canvas only an event is");
});
test("events declared and handled with no rule anywhere: every kind of thing they carry, saved and opened again as they were", () => {
  const names = ["Creature", "Lever", "Item", "Action", "Area", "Encounter", "Round", "Tick", "Trap"], d = { version: 1 as const, cards: names.map((n) => entity(n, 0, 0)), wires: [] } as Parameters<typeof handleEvent>[0];
  const of = (n: string) => d.cards.find((c) => c.name === n)!, says = (n: string, name: string, type: string) => { const e = row("Publishes", name, type); of(n).rows.push(e); return e; };
  says("Creature", "creature.actiondeclared", "creature:Creature, lever:Lever"); says("Creature", "creature.tokenMoved", "self:Creature, newPosition:Position"); says("Creature", "creature.item.equipped", "creature:Creature, item:Item");
  says("Tick", "tick.started", "second:Number, encounter:Encounter, round:Round"); says("Action", "action.completed", "creature:Creature, action:Action"); says("Area", "area.creatureEntered", "area:Area, creature:Creature");
  const started = says("Encounter", "encounter.started", "encounter:Encounter");
  for (const n of ["Creature", "Trap"]) assert.equal(handleEvent(d, of("Encounter"), started, of(n)), undefined);
  prune(d);
  const saved = Diagram.parse(JSON.parse(JSON.stringify(d)));
  assert.deepEqual(saved, JSON.parse(JSON.stringify(d)));
  assert.deepEqual([rulesView(saved, "").focused, listRules(saved, { rules: [] }, "").length], [false, 0]);
  renameCard(saved, saved.cards.find((c) => c.name === "Encounter")!, "Fight"); renameEvent(saved, saved.cards.find((c) => c.name === "Fight")!.rows[0], "fight.started");
  assert.equal(saved.cards.find((c) => c.name === "Tick")!.rows[0].type, "second:Number, encounter:Fight, round:Round");
  assert.deepEqual(findable(saved, { conditions: [], filters: [], formulas: [], vocabulary: {} } as never).filter((e) => e.key === started.id).map((e) => e.name), ["fight.started"]);
});
