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
  test(`V4a ${where}: a system declares how it measures; a copy carries its source's; its token's space is its own`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      const me = (await t.call("/me", loren)).body;
      await t.call(`/admin/users/${me.id}/roles/designer`, loren, { method: "PUT" });

      const copy = (await t.call("/systems", loren, { method: "POST", json: { name: "Mine", from: TURN_OF_THE_CENTURY } })).body;
      assert.equal(copy.measurement.measures, "imperial");
      assert.equal(copy.measurement.tokenSpace, 5);

      const sw = await t.call("/systems", loren, { method: "POST", json: { name: "Saltwater", measures: "metric" } });
      assert.equal(sw.status, 201, JSON.stringify(sw.body));
      assert.deepEqual(sw.body.measurement.distances.map((d: { name: string }) => d.name), ["decimeters", "meters", "kilometers"]);
      assert.deepEqual(sw.body.measurement.weights.map((w: { name: string }) => w.name), ["grams", "kilograms", "metric tons"]);
      assert.equal(sw.body.measurement.tokenSpace, null);

      const tooBig = await t.call(`/systems/${sw.body.id}/token-space`, loren, { method: "PUT", json: { value: 40, revision: sw.body.revision } });
      assert.deepEqual([tooBig.status, tooBig.body.message], [400, "A character token's space is at most 30 m."]);
      const set = await t.call(`/systems/${sw.body.id}/token-space`, loren, { method: "PUT", json: { value: 1.5, revision: sw.body.revision } });
      assert.equal(set.body.measurement.tokenSpace, 1.5);
      const imperial = await t.call(`/systems/${sw.body.id}/measurement`, loren, { method: "PUT", json: { measures: "imperial", revision: set.body.revision } });
      assert.deepEqual([imperial.body.measurement.measures, Math.round(imperial.body.measurement.tokenSpace * 10) / 10, imperial.body.measurement.unit], ["imperial", 4.9, "ft"]);
    } finally { await t.app.close(); await s.drop(); }
  });
}
