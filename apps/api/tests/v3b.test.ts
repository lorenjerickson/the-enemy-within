import { test } from "node:test";
import assert from "node:assert/strict";
import { TURN_OF_THE_CENTURY } from "@wanderlust/domain";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`V3b ${where}: a designer adds a damage type, writes a rule on it, proves it, tries it, and can't remove it`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      const me = (await t.call("/me", loren)).body;
      await t.call(`/admin/users/${me.id}/roles/designer`, loren, { method: "PUT" });
      const sw = (await t.call("/systems", loren, { method: "POST", json: { name: "Saltwater", from: TURN_OF_THE_CENTURY } })).body;
      const damage = sw.lists.find((l: { id: string }) => l.id === "damageType");
      assert.equal(damage.values.length, 13);
      assert.deepEqual(sw.lists.find((l: { id: string }) => l.id === "durationUnit").platform, ["minute", "hour", "day"]);
      let rev = (await t.call(`/systems/${sw.id}/attributes`, loren, { method: "PUT", json: { attributes: [...sw.attributes.map((a: { name: string }) => a.name), "resolve"], revision: sw.revision } })).body.revision;

      const added = await t.call(`/systems/${sw.id}/lists/damageType`, loren, { method: "PUT", json: { values: [...damage.values.map((v: { value: string }) => v.value), "brine"], revision: rev } });
      assert.equal(added.status, 200, JSON.stringify(added.body));
      rev = added.body.revision;
      const locked = await t.call(`/systems/${sw.id}/lists/durationUnit`, loren, { method: "PUT", json: { values: ["turn"], revision: rev } });
      assert.deepEqual([locked.status, locked.body.message], [400, "You can't change durations yet."]);

      const start = (await t.call(`/systems/${sw.id}/write?when=DamageDealt&who=target`, loren)).body;
      assert.ok(start.scope.fields.find((f: { name: string }) => f.name === "damageType").choices.includes("brine"));
      const rule = await t.call(`/systems/${sw.id}/rules`, loren, { method: "POST", json: { revision: rev, sentence: {
        name: "Brine stings", when: "DamageDealt", who: "target", if: { left: { event: "damageType" }, is: "is", right: { choice: "brine" } },
        change: { value: "resolve", way: "lose", amount: { number: 1 } } } } });
      assert.equal(rule.status, 201, JSON.stringify(rule.body));
      assert.equal(rule.body.words[1], "if the damage type is brine,");
      const example = (name: string, type: string, is: number) => ({ name, rule: rule.body.id, given: [{ character: "Ada", values: { resolve: 4 } }],
        when: { event: "DamageDealt", with: { target: "Ada", amount: 3, damageType: type } }, then: [{ value: "resolve", of: "Ada", is }] });
      let view = (await t.call(`/systems/${sw.id}/rules/${rule.body.id}/examples`, loren, { method: "POST", json: { example: example("Brine stings", "brine", 3), revision: rule.body.system.revision } })).body;
      view = (await t.call(`/systems/${sw.id}/rules/${rule.body.id}/examples`, loren, { method: "POST", json: { example: example("Fire doesn't", "fire", 4), revision: view.system.revision } })).body;
      assert.deepEqual(view.examples.map((e: { result: { passes: boolean } }) => e.result.passes), [true, true]);

      const tried = await t.call(`/systems/${sw.id}/sandbox/happen`, loren, { method: "POST", json: {
        given: [{ character: "Wren" }, { character: "Ada", values: { resolve: 4 } }], event: "DamageDealt", with: { source: "Wren", target: "Ada", amount: 3, damageType: "brine" } } });
      assert.equal(tried.status, 201, JSON.stringify(tried.body));
      assert.ok(tried.body.log.some((l: { words: string; ruleName?: string }) => /Resolve 4 → 3/i.test(l.words) && l.ruleName === "Brine stings"), JSON.stringify(tried.body.log));

      const sys = (await t.call(`/systems/${sw.id}`, loren)).body;
      const values = sys.lists.find((l: { id: string }) => l.id === "damageType").values;
      assert.deepEqual(values.find((v: { value: string }) => v.value === "brine").users, ["the rule Brine stings", `the example "Brine stings"`]);
      const gone = await t.call(`/systems/${sw.id}/lists/damageType`, loren, { method: "PUT", json: { values: values.map((v: { value: string }) => v.value).filter((v: string) => v !== "brine"), revision: sys.revision } });
      assert.deepEqual([gone.status, gone.body.message], [400, `Brine is used by the rule Brine stings and the example "Brine stings", so it can't be removed or renamed. To free it, change them to another damage type.`]);
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
