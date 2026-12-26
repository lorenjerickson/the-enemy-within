/**
 * Going down, all the way through: a rule drawn on the canvas is saved with its system, a world is played on that
 * system, and what's drawn is what happens. In memory and on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEW_CREATURE } from "@wanderlust/contracts";
import { TURN_OF_THE_CENTURY } from "@wanderlust/domain";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

const port = (id: string, group: string, name: string, type = "", more = {}) => ({ id, group, name, type, ...more });
/** Health changed, a condition on it, and what it publishes. */
const drawing = (condition: string, checked = true) => ({
  version: 1,
  cards: [
    { id: "creature", name: "Character", kind: "entity", position: { x: 0, y: 0 }, rows: [
      port("changed", "Publishes", "health changed", "subject:character, before:int, current:int, temporary:int, cause:text"), port("down", "Publishes", "went down", "subject:character"),
      port("handles", "Handles", "Going down", "", { ref: "creature", event: "changed" }),
    ] },
    { id: "when", name: "Going down", kind: "step", operation: "Handler", rule: "handles", position: { x: 400, y: 0 }, rows: [
      port("event", "Inputs", "event", "Event"), port("publisher", "Outputs", "publisher", "Character"), port("self", "Outputs", "self", "Character"),
      port("subject", "Outputs", "subject", "Creature"), port("before", "Outputs", "before", "Integer"), port("triggered", "Outputs", "triggered", "Signal"),
    ] },
    { id: "test", name: "Just went down", kind: "step", operation: "Condition", condition, position: { x: 800, y: 0 }, rows: [
      port("who", "Inputs", "creature", "Creature"), port("was", "Inputs", "before", "Integer"), port("result", "Outputs", "result", "Boolean"),
    ] },
    { id: "publish", name: "went down", kind: "step", operation: "Publish event", publish: { entity: "creature", event: "down" }, position: { x: 1200, y: 0 }, rows: [
      port("then", "Inputs", "when", "Signal"), port("if", "Inputs", "if", "Boolean"), port("whom", "Inputs", "subject", "Creature"), port("published", "Outputs", "published", "Signal"),
    ] },
  ].filter((c) => checked || c.id !== "test"),
  wires: ([["creature", "handles", "when", "event"], ["when", "triggered", "publish", "then"], ["when", "subject", "publish", "whom"],
    ...(checked ? [["when", "subject", "test", "who"], ["when", "before", "test", "was"], ["test", "result", "publish", "if"]] : [])])
    .map(([source, sourceHandle, target, targetHandle], i) => ({ id: "w" + i, source, sourceHandle, target, targetHandle })),
});

for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`${where}: a drawn rule is what a world on that system plays by`, async () => {
    const s = await stores(), t = await setUp([], undefined, s.repos);
    try {
      const gm = await t.token("email|gm", "loren@example.test");
      const me = (await t.call("/me", gm)).body;
      const post = async (path: string, json: unknown, method = "POST") => { const r = await t.call(path, gm, { method, json }); assert.ok(r.status < 300, `${path}: ${JSON.stringify(r.body)}`); return r.body; };
      await post(`/admin/users/${me.id}/roles/designer`, undefined, "PUT");
      let sys = await post("/systems", { name: "Test system", from: TURN_OF_THE_CENTURY });
      assert.ok(sys.rules.some((r: any) => r.name === "Going down" && r.when[0].event === "health changed"));

      // "Just went down": down now, and more than 0 before.
      sys = await post(`/systems/${sys.id}/conditions`, { revision: sys.revision, condition: { name: "Just went down", examples: [],
        inputs: [{ id: "creature", name: "creature", type: "creature" }, { id: "before", name: "before", type: "int" }],
        graph: { nodes: [
          { id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "down", kind: "call", fn: "isDown", x: 300, y: 0, in: [{ from: "inputs", port: "creature" }] },
          { id: "was", kind: "compare", op: ">", x: 300, y: 200, in: [{ from: "inputs", port: "before" }, { value: 0 }] },
          { id: "both", kind: "all", x: 600, y: 0, in: [{ from: "down" }, { from: "was" }] }, { id: "result", kind: "result", x: 900, y: 0, in: [{ from: "both" }] },
        ] } } });
      const condition = sys.conditions.find((c: any) => c.name === "Just went down").id;
      const draw = async (diagram: unknown) => { sys = await post(`/systems/${sys.id}/diagram`, { diagram, revision: sys.revision }, "PUT"); };

      // Half drawn, it's kept as a draft that says what it needs, and the system's own rule stays.
      const half = drawing(condition); half.wires = half.wires.filter((w) => w.targetHandle !== "whom");
      await draw(half);
      assert.deepEqual(sys.drawn, [{ card: "when", problem: { card: "publish", words: "went down needs subject." } }]);
      assert.equal(sys.rules.filter((r: any) => r.name === "Going down").length, 1);
      await draw(drawing(condition));
      assert.deepEqual(sys.drawn, [{ card: "when", problem: null }]);
      assert.equal(sys.rules.filter((r: any) => r.name === "Going down").length, 0, "the drawing is the only one now");

      assert.ok((await t.call("/systems", gm)).body.some((x: any) => x.id === sys.id), "offered for a new world");
      const w = `/worlds/${(await post("/worlds", { name: "Test world", systemId: sys.id })).id}`;
      assert.equal((await t.call(`${w}/home`, gm)).body.system.name, "Test system");
      const person = await post(`${w}/creatures`, { fields: { ...NEW_CREATURE, name: "Townsperson", type: "humanoid", health: "5d1" } });
      await post(`${w}/versions`, {});
      const c = `${w}/campaigns/${(await post(`${w}/campaigns`, { name: "Test campaign" })).id}`;
      const ben = await post(`${c}/characters`, { fields: { name: "Ben", creature: person.id, rank: null, own: {} } });
      await post(`${c}/versions`, {});
      const r = `${c}/runs/${(await post(`${c}/runs`, { name: "Test run" })).id}`;
      await post(`${r}/characters/${ben.id}/health/roll`, {});
      const health = (how: string, amount?: number) => post(`${r}/characters/${ben.id}/health`, { how, ...(amount === undefined ? {} : { amount }) });
      const said = async () => (await t.call(r, gm)).body.log.filter((e: any) => e.what.type === "rule").map((e: any) => e.what.words);

      await health("damage", 5);
      assert.deepEqual(await said(), ["Ben went down."]);
      await health("temporary", 3);
      assert.deepEqual(await said(), ["Ben went down."], "temporary health doesn't say it again");
      await health("restore");
      await health("damage", 2);
      assert.deepEqual(await said(), ["Ben went down."], "hurt, not down");

      // Take the condition off the drawing: now every change to health says it. The drawing is what runs.
      await draw(drawing(condition, false));
      await health("heal", 1);
      assert.deepEqual(await said(), ["Ben went down.", "Ben went down."]);
    } finally { await t.app.close(); await s.drop(); }
  });
}
