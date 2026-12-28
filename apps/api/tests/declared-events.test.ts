/** Events that are only declared: published by one entity and handled by others, with no rule for them yet. */
import assert from "node:assert/strict";
import test from "node:test";
import { change, diagram, entity, event, handler, handles, number, plain, start, wired } from "./drawing.ts";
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
    const again = (await s.t.call(`/systems/${s.sys.id}`, s.gm, {})).body, rows = (d: any) => d.cards.map((c: any) => [c.id, c.rows.map((r: any) => [r.id, r.name, r.type, r.event, r.comes])]);
    assert.deepEqual(rows(again.diagram), rows(diagram(cards)));
    const t = await table(s, { players: { Ada: { x: 0, y: 0 } }, creatures: { Gil: { x: 9, y: 0 } } });
    const offered = ((await t.sight("Ada")) as any).sight.declares;
    assert.deepEqual(offered.map((d: any) => d.words), ["Creature.rested"]);
    assert.ok((await t.declare("Ada", offered[0].event, {})).status < 300);
    assert.match(JSON.stringify(await t.log()), /"to":7/);
    for (const how of ["start", "end"]) assert.ok((await t.call(`${t.r}/sight/encounter/${how}`, s.gm, {})).status < 300);
  } finally { await s.t.app.close(); }
});
