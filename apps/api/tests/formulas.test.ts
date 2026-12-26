/** Formulae: what something comes to, drawn once, placed on a rule as one block, and run by the engine. The rule rolls; a formula never does. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { type Drawn, diagram, entity, event, field, handler, handles, inp, listOf, mapOf, n, out, plain, publish, read, start, step, throwing, tile, values, wired } from "./drawing.ts";

const DICE = "Dice formula", dice = (id: string, name: string) => plain(id, name, DICE);
const from = (x: string, port?: string) => ({ from: x, ...(port ? { port } : {}) });

/** What of someone's modifiers affect this, as amounts. "Affects" is the test system's own enum. */
const modifiers = (who: string, list: string, affects: string) => [n("ms", "read", [from("inputs", who)], { path: ["modifiers"] }), n("m", "each", [from("ms")], { item: "m" }),
  n("ma", "read", [from("m")], { path: ["affects"] }), n("en", "enum", [], { list }), n("se", "select", [from("en")], { pick: affects }), n("eq", "equals", [from("ma"), from("se")]), n("ours", "filter", [from("m"), from("eq")]),
  n("o", "each", [from("ours")], { item: "o" }), n("oa", "read", [from("o")], { path: ["amount"] }), n("more", "collect", [from("o"), from("oa")])];

test("attack declared: a rule places two formulae, rolls what each comes to, and says so", async () => {
  const s = await start();
  try {
    const model = [values("slot", "Slot", "chest", "hand", "head"), values("affects", "Affects", "attack", "defense"), entity("item", "Item", [plain("i1", "weight")]), entity("armor", "Armor", [dice("ar1", "protection")], { kindOf: "item" }), entity("action", "Action", [dice("ac1", "formula")]),
      entity("mod", "Modifier", [field("m1", "affects", "Affects", { kind: "enum", id: "affects" }), dice("m2", "amount")]),
      entity("creature", "Creature", [mapOf("c1", "equipment", ["slot", "Slot"], ["item", "Item"]), listOf("c2", "modifiers", "mod", "Modifier"), event("decl", "attack declared", "attacker:Creature, action:Action, target:Creature"),
        event("done", "attack resolved", `attacker:Creature, target:Creature, attack:${DICE}, defense:${DICE}, attackTotal:Integer, defenseTotal:Integer`), handles("r", "Resolve attack", "creature", "decl")])];
    await s.draw(diagram(model));
    const list = s.sys.enums.find((e: any) => e.name === "Affects").id;
    const attack = await s.make("formula", "Attack dice", [{ id: "attacker", name: "attacker", type: "creature" }, { id: "action", name: "action", type: "action" }],
      [n("af", "read", [from("inputs", "action")], { path: ["formula"] }), ...modifiers("attacker", list, "attack"), n("sum", "total", [from("more")]), n("all", "calc", [from("af"), from("sum")], { op: "+" }), n("result", "result", [from("all")])]);
    const defense = await s.make("formula", "Defense dice", [{ id: "target", name: "target", type: "creature" }],
      [n("eqp", "read", [from("inputs", "target")], { path: ["equipment"] }), n("i", "each", [from("eqp")], { item: "i" }), n("isa", "isa", [from("i")], { pick: "armor" }), n("p", "read", [from("isa")], { path: ["protection"] }), n("worn", "collect", [from("i"), from("p")]),
        ...modifiers("target", list, "defense"), n("both", "list", [{ from: "worn", all: true }, { from: "more", all: true }] as never), n("sum", "total", [from("both")]), n("result", "result", [from("sum")])]);
    assert.deepEqual([attack.output, defense.output, attack.usedBy], [{ name: "result", type: DICE }, { name: "result", type: DICE }, []]);
    assert.match(attack.rows[0].text, /^action's formula plus the total of its amount for each of /);
    assert.deepEqual([attack.graph.nodes.length, defense.graph.nodes.length], [15, 19], "each reads back as it was drawn");

    const rule = [handler("on", "r", [["attacker", "Creature"], ["action", "Action"], ["target", "Creature"]]), tile("a", attack), tile("d", defense), throwing("ra"), throwing("rd"),
      publish("tell", "creature", "done", [["attacker", "Creature"], ["target", "Creature"], ["attack", DICE], ["defense", DICE], ["attackTotal", "Integer"], ["defenseTotal", "Integer"]])];
    const wires = ["on.attacker > a.attacker", "on.action > a.action", "on.target > d.target", "a.result > ra.formula", "d.result > rd.formula", "on.triggered > tell.when", "on.attacker > tell.attacker", "on.target > tell.target", "a.result > tell.attack", "d.result > tell.defense", "ra.total > tell.attackTotal", "rd.total > tell.defenseTotal"];
    await s.draw(diagram([...model, ...rule], wired(...wires)));
    assert.deepEqual([s.problems(), rule.length], [[null], 6]);

    const plate = { $is: "armor", weight: 9, protection: "1d7 + 1 + 2" }, helm = { $is: "armor", weight: 2, protection: "1d4" }, rope = { weight: 1 }, action = { formula: "2d6 + 1" };
    const go = async (attacker: object, target: object, thrown: number[]) => {
      const r = await s.send({ type: "decl", attacker, action, target }, thrown), e = r.events.at(-1);
      assert.deepEqual(r.types, ["attack declared", "DiceRolled", "DiceRolled", "attack resolved"], "each is thrown once");
      return [e.attack, e.attackTotal, e.defense, e.defenseTotal];
    };
    const wearing = { equipment: { chest: plate, hand: rope } }, bare = { equipment: {}, modifiers: [] };
    assert.deepEqual(await go(bare, wearing, [3, 4, 5]), ["2d6 + 1", 8, "1d7 + 1 + 2", 8]);
    assert.deepEqual(await go({ ...bare, modifiers: [{ affects: "attack", amount: "1d4" }, { affects: "defense", amount: "50" }] }, { ...wearing, modifiers: [{ affects: "defense", amount: "-2" }] }, [3, 4, 2, 5]), ["2d6 + 1 + 1d4", 10, "1d7 + 1 + 2 - 2", 6]);
    assert.deepEqual(await go({ ...bare, modifiers: [{ affects: "attack", amount: "1" }, { affects: "attack", amount: "2" }] }, { equipment: { chest: plate, head: helm } }, [1, 1, 7, 4]), ["2d6 + 1 + 1 + 2", 6, "1d7 + 1 + 2 + 1d4", 14]);
    assert.deepEqual(await go({}, {}, [6, 6]), ["2d6 + 1", 13, "0", 0], "nothing equipped, nothing modified");

    // What's in use stays, and keeps its shape; a new name follows it.
    const at = (id: string, more = "") => `/systems/${s.sys.id}/formulas/${id}${more}`, call = (path: string, method: string, json: object) => s.t.call(path, s.gm, { method, json: { revision: s.sys.revision, ...json } });
    const gone = await call(at(defense.id, "/remove"), "POST", {});
    assert.match(JSON.stringify(gone.body), /used by/);
    const same = { inputs: defense.inputs.map(({ id, name, type }: any) => ({ id, name, type })), graph: defense.graph, examples: [] };
    const other = await call(at(defense.id), "PUT", { formula: { ...same, name: "Defense dice", graph: { nodes: [n("inputs", "inputs", []), n("k", "calc", [{ value: 1 }, { value: 2 }], { op: "+" }), n("result", "result", [from("k")])] } } });
    assert.match(JSON.stringify(other.body), /what it gives can't change/);
    s.sys = (await call(at(defense.id), "PUT", { formula: { ...same, name: "What protects" } })).body;
    assert.equal(s.sys.diagram.cards.find((c: any) => c.id === "d").name, "What protects");
    assert.deepEqual(s.problems(), [null]);
  } finally { await s.t.app.close(); }
});

test("an unrelated model: a formula gives a number, one uses another, and one can't go round, roll, or give two types", async () => {
  const s = await start();
  try {
    const model = [entity("shelf", "Shelf", [plain("s1", "books")]), entity("library", "Library", [listOf("l1", "shelves", "shelf", "Shelf"), plain("l2", "loans"), event("count", "count taken", "library:Library"), event("told", "stock told", "library:Library, stock:Integer, fullest:Shelf"), handles("r", "Count", "library", "count")])];
    await s.draw(diagram(model));
    const lib = [{ id: "lib", name: "library", type: "library" }];
    const books = await s.make("formula", "All books", lib, [n("sh", "read", [from("inputs", "lib")], { path: ["shelves"] }), n("e", "each", [from("sh")], { item: "e" }), n("b", "read", [from("e")], { path: ["books"] }), n("c", "collect", [from("e"), from("b")]), n("t", "total", [from("c")]), n("result", "result", [from("t")])]);
    const stock = await s.make("formula", "Stock", lib, [n("a", "call", [from("inputs", "lib")], { fn: books.id }), n("l", "read", [from("inputs", "lib")], { path: ["loans"] }), n("m", "calc", [from("a"), from("l")], { op: "-" }), n("result", "result", [from("m")])]);
    const big = await s.make("formula", "First big shelf", lib, [n("sh", "read", [from("inputs", "lib")], { path: ["shelves"] }), n("e", "each", [from("sh")], { item: "e" }), n("b", "read", [from("e")], { path: ["books"] }), n("o", "compare", [from("b"), { value: 10 }] as never, { op: ">" }), n("f", "first", [from("e"), from("o")]), n("result", "result", [from("f")])]);
    assert.deepEqual([books, stock, big].map((f) => f.output.type), ["Integer", "Integer", "Shelf"]);
    assert.deepEqual(s.sys.formulas.find((f: any) => f.id === books.id).usedBy, ["the formula Stock"]);

    const rule: Drawn[] = [handler("on", "r", [["library", "Library"]]), tile("s", stock), tile("b", big), publish("tell", "library", "told", [["library", "Library"], ["stock", "Integer"], ["fullest", "Shelf"]])];
    await s.draw(diagram([...model, ...rule], wired("on.library > s.library", "on.library > b.library", "on.triggered > tell.when", "on.library > tell.library", "s.result > tell.stock", "b.result > tell.fullest")));
    assert.deepEqual(s.problems(), [null]);
    const told = (await s.send({ type: "count", library: { loans: 4, shelves: [{ books: 3 }, { books: 12 }] } })).events.at(-1);
    assert.deepEqual([told.stock, told.fullest], [11, { books: 12 }]);
    assert.deepEqual((await s.send({ type: "count", library: { loans: 4, shelves: [{ books: 3 }] } })).types, ["count taken"], "no match: what needs one doesn't happen");

    const refuse = async (words: RegExp, nodes: object[], id = "") => { const r = await s.t.call(`/systems/${s.sys.id}/formulas${id && "/" + id}`, s.gm, { method: id ? "PUT" : "POST", json: { revision: s.sys.revision, formula: { name: id ? "All books" : "No", examples: [], inputs: lib, graph: { nodes: [n("inputs", "inputs", []), ...nodes] } } } }); assert.match(JSON.stringify(r.body), words); };
    await refuse(/use itself/, [n("a", "call", [from("inputs", "lib")], { fn: stock.id }), n("result", "result", [from("a")])], books.id);
    await refuse(/must give the same/, [n("l", "read", [from("inputs", "lib")], { path: ["loans"] }), n("y", "compare", [from("l"), { value: 1 }] as never, { op: ">" }), n("w", "branch", [from("y"), from("l"), { value: "1d6" }] as never, { cases: [true] }), n("result", "result", [from("w")])]);
    await refuse(/not multiplied/, [n("l", "calc", [{ value: "1d6" }, { value: 2 }] as never, { op: "*" }), n("result", "result", [from("l")])]);
    await refuse(/adds up a list/, [n("sh", "read", [from("inputs", "lib")], { path: ["shelves"] }), n("t", "total", [from("sh")]), n("result", "result", [from("t")])]);
  } finally { await s.t.app.close(); }
});

test("a formula used inside a condition and inside a filter runs with them", async () => {
  const s = await start();
  try {
    const model = [entity("shelf", "Shelf", [plain("s1", "books"), plain("s2", "loans")]), entity("library", "Library", [listOf("l1", "shelves", "shelf", "Shelf"), event("count", "count taken", "library:Library, one:Shelf"), event("told", "stock told", "full:Boolean, busy:Shelf[]"), handles("r", "Count", "library", "count")])];
    await s.draw(diagram(model));
    const one = [{ id: "shelf", name: "shelf", type: "shelf" }];
    const stock = await s.make("formula", "Left on it", one, [n("b", "read", [from("inputs", "shelf")], { path: ["books"] }), n("l", "read", [from("inputs", "shelf")], { path: ["loans"] }), n("m", "calc", [from("b"), from("l")], { op: "-" }), n("result", "result", [from("m")])]);
    const full = await s.make("condition", "Is full", one, [n("a", "call", [from("inputs", "shelf")], { fn: stock.id }), n("o", "compare", [from("a"), { value: 10 }] as never, { op: ">" }), n("result", "result", [from("o")])]);
    const all = await s.make("filter", "Full shelves", [{ id: "lib", name: "library", type: "library" }], [n("sh", "read", [from("inputs", "lib")], { path: ["shelves"] }), n("e", "each", [from("sh")], { item: "e" }), n("a", "call", [from("e")], { fn: stock.id }), n("o", "compare", [from("a"), { value: 10 }] as never, { op: ">" }), n("f", "filter", [from("e"), from("o")]), n("result", "result", [from("f")])]);
    assert.deepEqual(s.sys.formulas[0].usedBy.sort(), ["the condition Is full", "the filter Full shelves"]);
    const block = (id: string, operation: string, f: any, gives: object, more: object) => step(id, operation, [...f.inputs.map((i: any) => inp(`${id}.${i.name}`, i.name, i.canvas)), gives], more);
    await s.draw(diagram([...model, handler("on", "r", [["library", "Library"], ["one", "Shelf"]]), block("c", "Condition", full, out("c.result", "result", "Boolean"), { condition: full.id }), block("f", "Filter list", all, out("f." + all.output.name, all.output.name, all.output.type), { filter: all.id }), publish("tell", "library", "told", [["full", "Boolean"], ["busy", "Shelf[]"]])],
      wired("on.one > c.shelf", "on.library > f.library", "on.triggered > tell.when", "c.result > tell.full", `f.${all.output.name} > tell.busy`)));
    assert.deepEqual(s.problems(), [null]);
    const told = async (books: number) => { const e = (await s.send({ type: "count", one: { books, loans: 3 }, library: { shelves: [{ books: 12, loans: 4 }, { books: 20, loans: 1 }] } })).events.at(-1); return [e.full, e.busy]; };
    assert.deepEqual([await told(13), await told(14)], [[false, [{ books: 20, loans: 1 }]], [true, [{ books: 20, loans: 1 }]]]);
  } finally { await s.t.app.close(); }
});
