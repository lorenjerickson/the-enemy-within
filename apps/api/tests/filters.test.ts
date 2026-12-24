import { test } from "node:test";
import assert from "node:assert/strict";
import { TURN_OF_THE_CENTURY } from "@wanderlust/domain";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

const at = (root: string, ...path: string[]) => ({ is: "path", root, path });
for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`Filters ${where}: made, tried, changed, placed and removed, each in one revision`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test"), other = await t.token("email|other", "other@example.test");
      const me = (await t.call("/me", loren)).body;
      await t.call(`/admin/users/${me.id}/roles/designer`, loren, { method: "PUT" });
      const sw = (await t.call("/systems", loren, { method: "POST", json: { name: "Saltwater", from: TURN_OF_THE_CENTURY } })).body;
      const read = async () => (await t.call(`/systems/${sw.id}`, loren)).body;
      const post = (path: string, json: object, who = loren, method = "POST") => t.call(`/systems/${sw.id}${path}`, who, { method, json });
      const find = (sys: { filters: { id: string; name: string; examples: { result: { passes: boolean } }[] }[] }) => sys.filters.find((f) => f.id === "fallenEnemies");
      assert.equal(sw.filters.length, 5);
      const facts = { "creatures()": 1, "creature.allegiance": "party", "creatures()[0].allegiance": "hostile", "creatures()[0].health.current": 0 };
      const filter = { name: "Fallen enemies", inputs: [{ id: "creature", name: "creature", type: "creature" }], list: { is: "call", fn: "enemies", args: [at("creature")] }, item: "it", first: false,
        test: { is: "check", fn: "isDown", args: [at("it")] }, examples: [{ name: "One down", facts, keep: ["creatures()[0]"] }] };
      const tried = await post("/filters/try", { filter, facts: {}, keep: [] });
      assert.equal(tried.body.need?.key, "creatures()", JSON.stringify(tried.body));
      assert.deepEqual(await read(), sw);
      const made = await post("/filters", { filter, revision: sw.revision });
      assert.ok(made.status < 300, JSON.stringify(made.body));
      assert.equal(find(made.body)!.examples[0].result.passes, true);
      assert.deepEqual(await read(), made.body);
      assert.equal((await post("/filters", { filter: { ...filter, name: "Late" }, revision: sw.revision })).status, 409);
      assert.ok((await post("/filters", { filter: { ...filter, name: "Not mine" }, revision: made.body.revision }, other)).status >= 400);
      const renamed = await post("/filters/fallenEnemies", { filter: { ...filter, name: "The fallen" }, revision: made.body.revision }, loren, "PUT");
      assert.equal(find(renamed.body)!.name, "The fallen");
      const card = { id: "u", name: "Old", kind: "step", operation: "Filter list", filter: "fallenEnemies", position: { x: 0, y: 0 }, rows: [{ id: "u0", group: "Inputs", name: "creature", type: "Creature" }, { id: "u1", group: "Outputs", name: "matches", type: "Creature[]" }] };
      const draw = (cards: object[], revision: number) => post("/diagram", { revision, diagram: { version: 1, cards, wires: [] } }, loren, "PUT");
      const drawn = await draw([card], renamed.body.revision);
      assert.equal(drawn.body.diagram?.cards[0].name, "The fallen", JSON.stringify(drawn.body).slice(0, 300));
      const refused = await post("/filters/fallenEnemies/remove", { revision: drawn.body.revision });
      assert.match(refused.body.message, /The fallen is used by the saved diagram/);
      const cleared = await draw([], drawn.body.revision), gone = await post("/filters/fallenEnemies/remove", { revision: cleared.body.revision });
      assert.ok(gone.status < 300, JSON.stringify(gone.body));
      assert.equal(find(await read()), undefined);
      assert.match((await post("/filters/enemies/remove", { revision: gone.body.revision })).body.message, /Enemies is used by/);
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
