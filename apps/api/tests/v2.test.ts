import { test } from "node:test";
import assert from "node:assert/strict";
import { TURN_OF_THE_CENTURY } from "@wanderlust/domain";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

const harm = {
  name: "Harm past Nerve", when: "DamageDealt", who: "target",
  if: { left: { event: "amount" }, is: "more", right: { character: "nerve" } },
  change: { value: "resolve", way: "lose", amount: { number: 1 } },
  told: "You lose 1 Resolve: the harm was more than your Nerve.",
};
const example = (name: string, amount: number, resolve: number) => ({
  name, given: [{ character: "Ada", values: { resolve: 4, nerve: 2 } }],
  when: { event: "DamageDealt", with: { target: "Ada", amount } }, then: [{ value: "resolve", of: "Ada", is: resolve }],
});

for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`V2 ${where}: a designer writes a rule from an event, proves it with examples and tries it in the sandbox`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      const me = (await t.call("/me", loren)).body;
      await t.call(`/admin/users/${me.id}/roles/designer`, loren, { method: "PUT" });
      const sw = (await t.call("/systems", loren, { method: "POST", json: { name: "Saltwater", from: TURN_OF_THE_CENTURY } })).body;
      const names = sw.attributes.map((a: { name: string }) => a.name);
      let rev = (await t.call(`/systems/${sw.id}/attributes`, loren, { method: "PUT", json: { attributes: [...names, "nerve", "resolve"], revision: sw.revision } })).body.revision;

      const start = await t.call(`/systems/${sw.id}/write?when=DamageDealt&who=target`, loren);
      assert.equal(start.status, 200, JSON.stringify(start.body));
      assert.ok(start.body.scope.fields.some((f: { name: string; number: boolean }) => f.name === "amount" && f.number));
      assert.ok(start.body.scope.holds.includes("nerve"));

      const bad = await t.call(`/systems/${sw.id}/rules`, loren, { method: "POST", json: { sentence: { ...harm, change: { ...harm.change, value: "luck" } }, revision: rev } });
      assert.equal(bad.status, 400);
      assert.equal(bad.body.message, "A character holds no number called luck.");

      const made = await t.call(`/systems/${sw.id}/rules`, loren, { method: "POST", json: { sentence: harm, revision: rev } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      assert.deepEqual(made.body.words.slice(0, 3), ["When damage is dealt (about the target),", "if the amount is more than their nerve,", "they lose 1 resolve"]);
      assert.deepEqual(made.body.examples, []);
      rev = made.body.system.revision;
      const rule = made.body.id;

      let view = (await t.call(`/systems/${sw.id}/rules/${rule}/examples`, loren, { method: "POST", json: { example: example("Harm 3 past Nerve 2", 3, 3), revision: rev } })).body;
      view = (await t.call(`/systems/${sw.id}/rules/${rule}/examples`, loren, { method: "POST", json: { example: example("Harm 2 equals Nerve 2", 2, 3), revision: view.system.revision } })).body;
      assert.deepEqual(view.examples.map((e: { result: { passes: boolean } }) => e.result.passes), [true, false]);
      assert.deepEqual(view.examples[1].result.got, ["Ada's Resolve is 4"]);

      // The rule changed to "at least": the examples run again on saving it.
      const fixed = await t.call(`/systems/${sw.id}/rules/${rule}`, loren, { method: "PUT", json: { sentence: { ...harm, if: { ...harm.if, is: "atLeast" } }, revision: view.system.revision } });
      assert.equal(fixed.status, 200, JSON.stringify(fixed.body));
      assert.deepEqual(fixed.body.examples.map((e: { result: { passes: boolean } }) => e.result.passes), [true, true]);
      const stale = await t.call(`/systems/${sw.id}/rules/${rule}`, loren, { method: "PUT", json: { sentence: harm, revision: view.system.revision } });
      assert.equal(stale.status, 409);
      const sys = (await t.call(`/systems/${sw.id}`, loren)).body;
      assert.deepEqual(sys.written.map((w: { name: string; examples: number; passing: number }) => [w.name, w.examples, w.passing]), [["Harm past Nerve", 2, 2]]);

      const happened = await t.call(`/systems/${sw.id}/sandbox/happen`, loren, { method: "POST", json: { given: [{ character: "Ada", values: { resolve: 4, nerve: 2 } }, { character: "Wren" }], event: "DamageDealt", with: { target: "Ada", amount: 3 } } });
      assert.equal(happened.status, 201, JSON.stringify(happened.body));
      assert.deepEqual(happened.body.things[0].values.resolve, 3);
      assert.ok(happened.body.log.some((l: { told?: { words: string } }) => l.told?.words === harm.told));

      const ash = await t.token("email|ash", "ash@example.test");
      await t.call("/invitations", loren, { method: "POST", json: { name: "Ash", email: "ash@example.test", roles: ["gm"] } });
      const ashId = (await t.call("/me", ash)).body.id;
      await t.call(`/admin/users/${ashId}/roles/designer`, loren, { method: "PUT" });
      assert.equal((await t.call(`/systems/${sw.id}/rules/${rule}`, ash)).status, 404, "only the owner");
      assert.equal((await t.call(`/systems/${sw.id}/sandbox/happen`, ash, { method: "POST", json: { given: [{ character: "A" }], event: "DamageDealt", with: {} } })).status, 404);
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
