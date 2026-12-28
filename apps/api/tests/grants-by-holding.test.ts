/** What an entity's own fields hold gives it its actions, with nothing to say so: not what's inside that. */
import assert from "node:assert/strict";
import test from "node:test";
import { diagram, entity, event, grants, handles, listOf, mapOf, plain, start, values } from "./drawing.ts";
import { table } from "./table.ts";

const action = (id: string, name: string) => entity(id, name, [plain(id + "s", "seconds"), event(id + "e", id + "ing", `what:${name}, by:Creature`, "second", id + "s")], { values: { [id + "s"]: 1 } });
/** A creature that moves, with each of these held its own way. `ticked`: fields marked before, when it had to be said. */
const model = (holds: object, ticked: string[] = []) => {
  const mark = <T extends { id: string }>(r: T): T => (ticked.includes(r.id) ? { ...r, inUse: true } : r);
  return diagram([values("sl", "Slot", "hand", "back"), entity("item", "Item", [plain("iw", "weight")]), entity("bow", "Bow", [grants("gb", "shoot", "Shoot")], { kindOf: "item" }),
    entity("pack", "Pack", [mark(listOf("in", "items", "item", "Item"))], { kindOf: "item", values: { "in/1": "bow" } }),
    entity("creature", "Creature", [mark(mapOf("eq", "equipment", ["sl", "Slot"], ["item", "Item"])), grants("gm", "move", "Move"),
      handles("hm", "Moves", "move", "movee"), handles("hs", "Shoots", "shoot", "shoote")], { stands: "all", values: holds }),
    action("move", "Move"), action("shoot", "Shoot")]);
};
for (const [what, holds, ticked, can] of [
  ["a bow in its equipment", { "eq/slhand": "bow" }, [], ["Move", "Shoot"]],
  ["the same bow in a pack", { "eq/slback": "pack" }, [], ["Move"]],
  ["a bow where it was marked before", { "eq/slhand": "bow" }, ["eq"], ["Move", "Shoot"]],
  ["a bow in a pack, both marked before", { "eq/slback": "pack" }, ["eq", "in"], ["Move", "Shoot"]],
] as [string, object, string[], string[]][]) test(what + ": " + can.join(", "), async () => {
  const s = await start(undefined, undefined, null);
  try {
    await s.draw(model(holds, ticked));
    const t = await table(s, { players: { Ada: { x: 0, y: 0 } } });
    assert.deepEqual((await t.sight("Ada")).sight.declares.map((d: { words: string }) => d.words), can);
  } finally { await s.t.app.close(); }
});
