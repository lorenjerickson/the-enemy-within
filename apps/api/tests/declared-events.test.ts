/** Events that are only declared: published by one entity and handled by others, with no rule for them yet. */
import assert from "node:assert/strict";
import test from "node:test";
import { apart, change, diagram, type Drawn, entity, event, handler, handles, number, plain, publish, read, start, where, wired } from "./drawing.ts";
import { table } from "./table.ts";

test("a system with events declared and handled, and no rule for them, is saved, loaded and played; its rules run as they did", async () => {
  const s = await start(undefined, undefined, null);
  try {
    const cards = [
      entity("creature", "Creature", [plain("hp", "health"), event("ad", "creature.actiondeclared", "creature:Creature, lever:Lever"), event("tm", "creature.tokenMoved", "self:Creature, newPosition:Position"), event("iu", "creature.item.equipped", "creature:Creature, item:Item"),
        event("rest", "creature.rested", "who:Creature", "declared"), handles("hr", "Rest", "creature", "rest"), handles("h1", "encounter.started", "enc", "es"), handles("h2", "tick.started", "tick", "ts")], { stands: "creatures", values: { hp: 5 } }),
      entity("char", "Character", [], { stands: "characters", kindOf: "creature" }), entity("lever", "Lever"), entity("item", "Item"),
      entity("action", "Action", [event("ac", "action.completed", "creature:Creature, action:Action")]), entity("area", "Area", [event("ae", "area.creatureEntered", "area:Area, creature:Creature")]),
      entity("trap", "Trap", [handles("h3", "encounter.started", "enc", "es"), handles("h4", "area.creatureEntered", "area", "ae")], { kindOf: "area" }),
      entity("enc", "Encounter", [event("es", "encounter.started", "encounter:Encounter")]), entity("round", "Round"), entity("tick", "Tick", [event("ts", "tick.started", "second:Number, encounter:Encounter, round:Round")]),
      handler("on", "hr", [["who", "Creature"]]), number("two", 2), change("up", { owner: "creature", field: "hp", type: "Number", way: "gain", value: 2 }),
    ];
    await s.draw(diagram(cards, wired("on.triggered > up.when", "on.who > up.target", "two.value > up.value")));
    assert.deepEqual(s.problems(), [null], "one rule, which runs; nothing said of the events without one");
    const again = (await s.t.call(`/systems/${s.sys.id}`, s.gm, {})).body, rows = (d: any) => d.cards.filter((c: any) => cards.some((x: any) => x.id === c.id)).map((c: any) => [c.id, c.rows.filter((r: any) => !r.app).map((r: any) => [r.id, r.name, r.type, r.event, r.comes])]);
    assert.deepEqual(rows(again.diagram), rows(diagram(cards)));
    const t = await table(s, { players: { Ada: { x: 0, y: 0 } }, creatures: { Gil: { x: 9, y: 0 } } });
    const offered = ((await t.sight("Ada")) as any).sight.declares;
    assert.deepEqual(offered.map((d: any) => d.words), ["Creature.rested"]);
    assert.ok((await t.declare("Ada", offered[0].event, {})).status < 300);
    assert.match(JSON.stringify(await t.log()), /"to":7/);
    for (const how of ["start", "end"]) assert.ok((await t.call(`${t.r}/sight/encounter/${how}`, s.gm, {})).status < 300);
  } finally { await s.t.app.close(); }
});

test("an event that carries a value named self: another entity's rule reads that one and its own self apart, and the publisher's own rule is about the publisher", async () => {
  const s = await start(undefined, undefined, null);
  try {
    // Both of a handler's: `mine` is whoever handles it, `self` what the event carries under that name.
    const moved = (id: string, rule: string, mine: string): Drawn => { const h = handler(id, rule, [["newPosition", "Position"]]), [ev, publisher, self, ...rest] = h.rows; return { ...h, rows: [ev!, publisher!, { ...self!, id: id + ".mine", type: mine }, { ...self!, type: "Folk" }, ...rest] }; };
    const num = (id: string, owner: string, name: string) => read(id, owner[0]!.toUpperCase() + owner.slice(1), [name, "Number", { root: owner, owner, field: `${owner}-${name}` }]), gain = (id: string, owner: string, name: string) => change(id, { owner, field: `${owner}-${name}`, type: "Number", way: "gain", value: 0 });
    await s.draw(diagram([
      entity("folk", "Folk", [plain("folk-weight", "weight"), plain("folk-watched", "watched"), plain("folk-steps", "steps"), event("go", "folk.asked", "who:Folk", "declared"), event("tm", "folk.tokenMoved", "self:Folk, newPosition:Position"), handles("h0", "Go", "folk", "go"), handles("h1", "Count", "folk", "tm")],
        { stands: "characters", values: { "folk-weight": 7, "folk-watched": 0, "folk-steps": 0 } }),
      entity("beast", "Beast", [plain("beast-eyes", "eyes"), plain("beast-felt", "felt"), plain("beast-far", "far"), handles("h2", "Notice", "folk", "tm")], { stands: "creatures", values: { "beast-eyes": 2, "beast-felt": 0, "beast-far": 0 } }),
      handler("g", "h0", [["who", "Folk"]]), where("at"), publish("tell", "folk", "tm", [["self", "Folk"], ["newPosition", "Position"]]),
      moved("n", "h2", "Beast"), num("w", "folk", "weight"), num("e", "beast", "eyes"), where("bat"), apart("gap"), gain("felt", "beast", "felt"), gain("watched", "folk", "watched"), gain("far", "beast", "far"),
      moved("c", "h1", "Folk"), number("one", 1), number("ten", 10), gain("own", "folk", "steps"), gain("carried", "folk", "steps"),
    ], wired("g.triggered > tell.when", "g.who > tell.self", "g.who > at.thing", "at.position > tell.newPosition",
      "n.triggered > felt.when", "n.mine > felt.target", "n.self > w.source", "w.weight > felt.value", "n.triggered > watched.when", "n.self > watched.target", "n.mine > e.source", "e.eyes > watched.value",
      "n.triggered > far.when", "n.mine > far.target", "n.mine > bat.thing", "n.newPosition > gap.from", "bat.position > gap.to", "gap.feet > far.value",
      "c.triggered > own.when", "c.mine > own.target", "one.value > own.value", "c.triggered > carried.when", "c.self > carried.target", "ten.value > carried.value")));
    assert.deepEqual(s.problems(), [null, null, null]);
    const t = await table(s, { players: { Ada: { x: 0, y: 0 }, Ben: { x: 0, y: 20 } }, creatures: { Gil: { x: 30, y: 0 } } });
    assert.ok((await t.declare("Ada", ((await t.sight("Ada")) as any).sight.declares[0].event, {})).status < 300);
    const seen = ((await t.log()) as any[]).filter((e) => e.type === "value").map((e) => `${e.name} ${e.what} ${e.from} to ${e.to}`).sort();
    // Gil felt Ada's weight and is thirty feet from where Ada went; Ada was watched with Gil's eyes. Ada's own rule ran for Ada alone, not Ben.
    assert.deepEqual(seen, ["Ada Steps 0 to 1", "Ada Steps 1 to 11", "Ada Watched 0 to 2", "Gil Far 0 to 30", "Gil Felt 0 to 7"]);
  } finally { await s.t.app.close(); }
});
