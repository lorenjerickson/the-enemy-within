/** Drawn rules, run by the engine on test things: reading, dice, sums, changes, loops and gates, in a system drawn from nothing. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { at, change, diagram, entity, event, field, handler, handles, inp, link, n, number, out, plain, publish, read, roll, says, start, step, sum, wired, type Drawn, type Row } from "./drawing.ts";

const metals: Drawn = { id: "metals", name: "Damage Type", kind: "enum", ...at, rows: ["slashing", "piercing"].map((v) => ({ id: "v:" + v, group: "Values", name: v, type: "" })) };
const used: [string, string][] = [["who", "Creature"], ["action", "Action"], ["target", "Creature"]], about: [string, string][] = [["who", "Creature"]];
const fight = (cards: Drawn[], ...own: Row[]) => [metals,
  entity("damage", "Damage", [plain("d1", "count"), plain("d2", "sides"), field("d3", "type", "Damage Type", { kind: "enum", id: "metals" })]),
  entity("action", "Action", [field("a1", "damage", "Damage", { kind: "entity", id: "damage" }), event("used", "action used", says(used))]),
  entity("health", "Health", [plain("h1", "current")]),
  entity("creature", "Creature", [link("c1", "health", "health", "Health"), plain("c2", "down", "Boolean"), event("hurt", "health changed", says(about)), event("fell", "went down", says(about)), handles("r1", "Deal damage", "action", "used"), handles("r2", "Going down", "creature", "hurt"), ...own]), ...cards];
const deal = [handler("on", "r1", used),
  read("what", "Action", ["damage", "Damage", { root: "action", owner: "action", field: "a1" }]),
  read("dice", "Damage", ["count", "Integer", { root: "damage", owner: "damage", field: "d1" }], ["sides", "Integer", { root: "damage", owner: "damage", field: "d2" }]),
  roll("roll"), read("life", "Creature", ["current", "Integer", { root: "creature", via: "c1", owner: "health", field: "h1" }]),
  sum("left", "-"), change("hit", { owner: "health", field: "h1", type: "Integer", way: "lose", value: 0 }), publish("tell", "creature", "hurt", about)];
const dealWires = ["on.action > what.source", "what.damage > dice.source", "dice.count > roll.count", "dice.sides > roll.sides", "on.triggered > hit.when", "roll.total > hit.value", "hit.changed > tell.when", "on.target > tell.who"];
/** The creature's health is an entity of its own, so it's read first and then changed. */
const whole = read("whose", "Creature", ["health", "Health", { root: "creature", owner: "creature", field: "c1" }]);

test("an action's own dice lower its target's health, and reaching 0 runs the next drawn rule", async () => {
  const s = await start();
  try {
    await s.draw(diagram(fight([])));
    const none = await s.make("condition", "Has no health left", [{ id: "who", name: "who", type: "creature" }], [n("hp", "read", [{ from: "inputs", port: "who" }], { path: ["health", "current"] }), n("low", "compare", [{ from: "hp" }, { value: 0 }], { op: "<=" }), n("result", "result", [{ from: "low" }])]);
    const down = [handler("after", "r2", about), step("none", "Condition", [inp("none.who", "who", "Creature"), out("none.result", "result", "Boolean")], { condition: none.id }), change("fall", { owner: "creature", field: "c2", type: "Boolean", way: "becomes", value: true }), publish("say", "creature", "fell", about)];
    const downWires = ["after.who > none.who", "after.triggered > fall.when", "after.who > fall.target", "none.result > fall.if", "fall.changed > say.when", "after.who > say.who"];
    const cards = fight([...deal.filter((c) => !["life", "left"].includes(c.id)), whole, ...down]);
    await s.draw(diagram(cards, wired(...dealWires, "on.target > whose.source", "whose.health > hit.target", ...downWires)));
    assert.deepEqual(s.problems(), [null, null]);

    const slash = { damage: { count: 1, sides: 8, type: "slashing" } }, stab = { damage: { count: 2, sides: 4, type: "piercing" } };
    const foe = { name: "Foe", down: false, health: { name: "Foe's health", current: 10 } };
    const one = await s.send({ type: "used", who: {}, action: slash, target: foe }, [7]);
    assert.deepEqual(one.types, ["action used", "DiceRolled", "ValueChanged", "health changed"], "still up, so nothing more");
    assert.deepEqual([one.events[1].formula, one.events[1].terms[0].faces, foe.health.current, foe.down], ["1d8", [7], 3, false]);
    const two = await s.send({ type: "used", who: {}, action: stab, target: foe }, [3, 1]);
    assert.deepEqual(two.types, ["action used", "DiceRolled", "ValueChanged", "health changed", "ValueChanged", "went down"]);
    assert.deepEqual([two.events[1].formula, two.events[1].terms[0].faces, two.events[1].total, foe.health.current, foe.down], ["2d4", [3, 1], 4, -1, true]);
    assert.deepEqual([two.words[1], two.words[2]], ["Rolled 2d4: 3 + 1 = 4.", "Foe's health: Current 3 → -1."]);
  } finally { await s.t.app.close(); }
});

const bells = (...cards: Drawn[]) => [entity("bell", "Bell", [plain("b1", "rings"), plain("b2", "cracked", "Boolean")]),
  entity("tower", "Tower", [field("t1", "bells", "List of Bell", { kind: "list", of: { kind: "entity", id: "bell" } }), event("hour", "hour struck", "tower:Tower, hour:Integer"), event("rang", "bell rang", "bell:Bell, times:Integer"), event("quiet", "all quiet", "tower:Tower"), handles("r", "Ring out", "tower", "hour")]), ...cards];
const hour = handler("on", "r", [["tower", "Tower"], ["hour", "Integer"]]);
const each = step("each", "For each", [inp("each.collection", "collection", "Any[]"), out("each.current", "current", "Bell"), out("each.done", "done", "Signal")], { each: true });
const list = read("list", "Tower", ["bells", "Bell[]", { root: "tower", owner: "tower", field: "t1" }]);
const gate = step("gate", "Filter", [inp("gate.item", "item", "Bell"), inp("gate.condition", "condition", "Boolean"), out("gate.passed", "passed", "Bell")], { filterBy: "item" });
const add = change("add", { owner: "bell", field: "b1", type: "Integer", way: "gain", value: 0 });
const rang = publish("rang", "tower", "rang", [["bell", "Bell"], ["times", "Integer"]]), quiet = publish("calm", "tower", "quiet", [["tower", "Tower"]]);

test("For each runs its steps for every item, a gate skips some, a sum and a die feed them, and done comes last", async () => {
  const s = await start();
  try {
    await s.draw(diagram(bells()));
    const whole = await s.make("condition", "Is whole", [{ id: "bell", name: "bell", type: "bell" }], [n("c", "read", [{ from: "inputs", port: "bell" }], { path: ["cracked"] }), n("not", "none", [{ from: "c" }]), n("result", "result", [{ from: "not" }])]);
    const test_ = step("whole", "Condition", [inp("whole.bell", "bell", "Bell"), out("whole.result", "result", "Boolean")], { condition: whole.id });
    const cards = bells(hour, list, each, test_, gate, number("six", 6), number("two", 2), roll("die"), sum("times", "*"), sum("per", "/"), number("one", 1), add, rang, quiet);
    const wires = ["on.tower > list.source", "list.bells > each.collection", "each.current > whole.bell", "each.current > gate.item", "whole.result > gate.condition",
      "on.hour > times.first", "two.value > times.second", "one.value > die.count", "six.value > die.sides", "times.value > per.first", "die.total > per.second",
      "on.triggered > add.when", "gate.passed > add.target", "per.value > add.value", "add.changed > rang.when", "gate.passed > rang.bell", "per.value > rang.times", "each.done > calm.when", "on.tower > calm.tower"];
    await s.draw(diagram(cards, wired(...wires)));
    assert.deepEqual(s.problems(), [null]);
    const [a, b, c] = [{ rings: 1, cracked: false }, { rings: 1, cracked: true }, { rings: 5, cracked: false }];
    const r = await s.send({ type: "hour", tower: { bells: [a, b, c] }, hour: 7 }, [4]);
    assert.deepEqual(r.types, ["hour struck", "DiceRolled", "ValueChanged", "bell rang", "ValueChanged", "bell rang", "all quiet"], "one die, thrown once: nothing it needs changes from bell to bell");
    assert.deepEqual([a.rings, b.rings, c.rings], [4, 1, 8], "7 × 2 ÷ 4, rounded down");
    assert.deepEqual((await s.send({ type: "hour", tower: {}, hour: 7 })).types, ["hour struck", "all quiet"]);
    assert.deepEqual((await s.send({ type: "hour", tower: { bells: [b] }, hour: 7 })).types, ["hour struck", "all quiet"], "no die is thrown that nothing needs");

    // Dice that depend on the item are thrown for each one.
    const own = read("own", "Bell", ["rings", "Integer", { root: "bell", owner: "bell", field: "b1" }]);
    await s.draw(diagram([...cards, own], wired(...wires.filter((w) => !w.startsWith("one.")), "each.current > own.source", "own.rings > die.count").filter((w) => w.source !== "one")));
    const [x, y] = [{ rings: 1, cracked: false }, { rings: 2, cracked: false }];
    const many = await s.send({ type: "hour", tower: { bells: [x, y] }, hour: 7 }, [2, 3, 4]);
    assert.deepEqual(many.events.filter((e) => e.type === "DiceRolled").map((e) => e.terms[0].faces), [[2], [3, 4]]);
  } finally { await s.t.app.close(); }
});

test("a filter's matches are gone through, a first match that isn't there does nothing, and a block that can't run keeps the rule a draft", async () => {
  const s = await start();
  try {
    await s.draw(diagram(bells()));
    const nodes = (close: string) => [n("l", "read", [{ from: "inputs", port: "tower" }], { path: ["bells"] }), n("e", "each", [{ from: "l" }]), n("c", "read", [{ from: "e" }], { path: ["cracked"] }), n("f", close, [{ from: "e" }, { from: "c" }]), n("result", "result", [{ from: "f" }])];
    const inputs = [{ id: "tower", name: "tower", type: "tower" }];
    const all = await s.make("filter", "Cracked bells", inputs, nodes("filter")), first = await s.make("filter", "A cracked bell", inputs, nodes("first"));
    const filter = (f: any) => step("found", "Filter list", [inp("found.tower", "tower", "Tower"), out("found.out", f.output.name, f.output.type)], { filter: f.id });
    const ring = ["on.tower > found.tower", "on.triggered > rang.when", "on.hour > rang.times"];
    const tower = { bells: [{ rings: 1, cracked: true }, { rings: 2, cracked: false }, { rings: 3, cracked: true }] };

    await s.draw(diagram(bells(hour, filter(all), each, rang), wired(...ring, "found.out > each.collection", "each.current > rang.bell")));
    assert.deepEqual(s.problems(), [null]);
    assert.deepEqual((await s.send({ type: "hour", tower, hour: 1 })).events.slice(1).map((e) => e.bell.rings), [1, 3]);
    await s.draw(diagram(bells(hour, filter(first), rang), wired(...ring, "found.out > rang.bell")));
    assert.deepEqual((await s.send({ type: "hour", tower, hour: 1 })).events.slice(1).map((e) => e.bell.rings), [1]);
    assert.deepEqual((await s.send({ type: "hour", tower: { bells: [] }, hour: 1 })).types, ["hour struck"]);

    const draft = async (cards: Drawn[], ...ws: string[]) => { await s.draw(diagram(bells(hour, ...cards), wired(...ws))); return s.problems()[0]; };
    assert.equal(await draft([step("ask", "Ask player", [inp("ask.player", "player", "Player"), out("ask.yes", "yes", "Signal")])], "on.triggered > ask.player"), "Ask player can't run in a rule yet.");
    assert.equal(await draft([step("add", "Change value", add.rows, { action: "write" })], "on.triggered > add.when"), "Choose the field it changes.");
    assert.equal(await draft([roll("die"), add, list, each], "on.triggered > add.when", "on.tower > list.source", "list.bells > each.collection", "each.current > add.target", "die.total > add.value"), "Roll dice needs count.");
    assert.equal(await draft([sum("a", "+"), sum("b", "+"), number("one", 1), rang, filter(first)], ...ring.filter((w) => !w.startsWith("on.hour")), "found.out > rang.bell", "a.value > b.first", "one.value > b.second", "b.value > a.first", "one.value > a.second", "a.value > rang.times"), "This goes round in a circle.");
  } finally { await s.t.app.close(); }
});

test("a drawn rule goes by which of several entities something is", async () => {
  const s = await start();
  try {
    const cards = (...more: Drawn[]) => [entity("bell", "Bell", [plain("b1", "rings")]), entity("coin", "Coin", [plain("k1", "worth")]),
      entity("parcel", "Parcel", [field("p1", "inside", "One of Bell, Coin", { kind: "oneOf", of: ["bell", "coin"] }), event("open", "opened", "parcel:Parcel"), event("loud", "rang out", "parcel:Parcel"), handles("r", "Rings when opened", "parcel", "open")]), ...more];
    await s.draw(diagram(cards()));
    const c = await s.make("condition", "Holds a ringing bell", [{ id: "parcel", name: "parcel", type: "parcel" }], [n("in", "read", [{ from: "inputs", port: "parcel" }], { path: ["inside"] }), n("isa", "isa", [{ from: "in" }], { pick: "bell" }),
      n("rings", "read", [{ from: "isa" }], { path: ["rings"] }), n("some", "compare", [{ from: "rings" }, { value: 0 }], { op: ">" }), n("both", "all", [{ from: "isa", port: "is" }, { from: "some" }]), n("result", "result", [{ from: "both" }])]);
    await s.draw(diagram(cards(handler("on", "r", [["parcel", "Parcel"]]), step("test", "Condition", [inp("test.parcel", "parcel", "Parcel"), out("test.result", "result", "Boolean")], { condition: c.id }), publish("say", "parcel", "loud", [["parcel", "Parcel"]])),
      wired("on.triggered > say.when", "on.parcel > say.parcel", "on.parcel > test.parcel", "test.result > say.if")));
    assert.deepEqual(s.problems(), [null]);
    const opened = async (inside: object) => (await s.send({ type: "open", parcel: { inside } })).types;
    assert.deepEqual([await opened({ $is: "bell", rings: 2 }), await opened({ $is: "bell", rings: 0 }), await opened({ $is: "coin", worth: 5 })], [["opened", "rang out"], ["opened"], ["opened"]]);
  } finally { await s.t.app.close(); }
});
