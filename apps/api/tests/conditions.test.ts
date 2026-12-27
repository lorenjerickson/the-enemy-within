import { test } from "node:test";
import assert from "node:assert/strict";
import { TURN_OF_THE_CENTURY } from "@wanderlust/domain";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

type Condition = { id: string; name: string; inputs: { id: string; name: string; type: string }[]; graph: { nodes: { kind: string; x: number; y: number }[] }; usedBy: string[]; examples: { example: object; result: { passes: boolean } }[] };
/** creature.health.current < value, or with nothing reaching Result. */
const lessThan = (value: number, unfinished = false) => ({ nodes: [
  { id: "inputs", kind: "inputs", x: 0, y: 0, in: [] }, { id: "hp", kind: "read", x: 300, y: 20, path: ["health", "current"], in: [{ from: "inputs", port: "creature" }] },
  { id: "limit", kind: "constant", value, x: 300, y: 200, in: [] }, { id: "low", kind: "compare", op: "<", x: 700, y: 20, in: [{ from: "hp" }, { from: "limit" }] }, { id: "result", kind: "result", x: 1100, y: 0, in: [unfinished ? { from: "hp" } : { from: "low" }] }] });
for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`Conditions ${where}: made, tried, changed, placed and removed, each in one revision`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test"), other = await t.token("email|other", "other@example.test");
      const me = (await t.call("/me", loren)).body;
      await t.call(`/admin/users/${me.id}/roles/designer`, loren, { method: "PUT" });
      const sw = (await t.call("/systems", loren, { method: "POST", json: { name: "Saltwater", from: TURN_OF_THE_CENTURY } })).body;
      const url = `/systems/${sw.id}`, read = async () => (await t.call(url, loren)).body;
      const find = (sys: { conditions: Condition[] }, id: string) => sys.conditions.find((c) => c.id === id)!;
      const post = (path: string, json: object, who = loren, method = "POST") => t.call(url + path, who, { method, json });
      assert.equal(sw.conditions.length, 10);

      const condition = { name: "Is bloodied", inputs: [{ id: "creature", name: "creature", type: "creature" }], examples: [{ name: "Nearly", facts: { "creature.health.current": 3 }, expect: true }],
        graph: lessThan(5) };
      const tried = await post("/conditions/try", { condition, facts: {}, expect: true });
      assert.equal(tried.body.need.key, "creature.health.current", JSON.stringify(tried.body));
      assert.deepEqual(await read(), sw, "trying keeps nothing");

      const made = await post("/conditions", { condition, revision: sw.revision });
      assert.ok(made.status < 300, JSON.stringify(made.body));
      assert.equal(find(made.body, "isBloodied").examples[0].result.passes, true);
      assert.equal(made.body.revision, sw.revision + 1);
      assert.deepEqual(await read(), made.body);
      assert.deepEqual(find(made.body, "isBloodied").graph.nodes.map((n) => [n.kind, n.x, n.y]), [["inputs", 0, 0], ["read", 300, 20], ["constant", 300, 200], ["compare", 700, 20], ["result", 1100, 0]]);
      const stuck = await post("/conditions", { condition: { ...condition, name: "Unfinished", graph: lessThan(5, true) }, revision: made.body.revision });
      assert.equal(stuck.status, 400);
      assert.match(stuck.body.message, /Every path must end in yes or no/);
      assert.equal((await post("/conditions", { condition: { ...condition, name: "Late" }, revision: sw.revision })).status, 409);
      assert.ok((await post("/conditions", { condition: { ...condition, name: "Not mine" }, revision: made.body.revision }, other)).status >= 400);

      const stricter = { ...condition, name: "Badly hurt", graph: lessThan(2) };
      const changed = await post("/conditions/isBloodied", { condition: stricter, revision: made.body.revision }, loren, "PUT");
      assert.equal(changed.status, 200, JSON.stringify(changed.body));
      assert.deepEqual([find(changed.body, "isBloodied").name, find(changed.body, "isBloodied").examples[0].result.passes], ["Badly hurt", false]);

      // Placed on the canvas it's in use, and shows its name now; its inputs must be the condition's own.
      const card = (type: string) => ({ id: "u", name: "Old name", kind: "step", operation: "Condition", condition: "isBloodied", position: { x: 0, y: 0 },
        rows: [{ id: "u0", group: "Inputs", name: "creature", type }, { id: "u1", group: "Outputs", name: "result", type: "Boolean" }] });
      const draw = (type: string, revision: number) => post("/diagram", { revision, diagram: { version: 1, cards: [card(type)], wires: [] } }, loren, "PUT");
      assert.equal((await draw("Area", changed.body.revision)).status, 400);
      const drawn = await draw("Creature", changed.body.revision);
      assert.equal(drawn.status, 200, JSON.stringify(drawn.body));
      assert.equal(drawn.body.diagram.cards[0].name, "Badly hurt");
      const refused = await post("/conditions/isBloodied/remove", { revision: drawn.body.revision });
      assert.equal(refused.status, 400);
      assert.match(refused.body.message, /Badly hurt is used by the saved diagram/);
      assert.deepEqual(await read(), drawn.body);

      const cleared = await post("/diagram", { revision: drawn.body.revision, diagram: { version: 1, cards: [], wires: [] } }, loren, "PUT");
      const gone = await post("/conditions/isBloodied/remove", { revision: cleared.body.revision });
      assert.ok(gone.status < 300, JSON.stringify(gone.body));
      assert.equal(find(await read(), "isBloodied"), undefined);
      assert.match((await post("/conditions/isHidden/remove", { revision: gone.body.revision })).body.message, /Is hidden is used by the rules/);
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
