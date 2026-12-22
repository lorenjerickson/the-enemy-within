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
  test(`V1 ${where}: a system designer starts a system, adds an attribute and sees it on the sample character`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      const me = (await t.call("/me", loren)).body;
      assert.equal((await t.call("/systems/mine", loren)).status, 403, "not a designer yet");

      const ash = await t.token("email|ash", "ash@example.test");
      const invited = await t.call("/invitations", loren, { method: "POST", json: { name: "Ash", email: "ash@example.test", roles: ["gm"] } });
      assert.equal(invited.status, 201, JSON.stringify(invited.body));
      const ashMe = await t.call("/me", ash);
      assert.equal(ashMe.status, 200, JSON.stringify(ashMe.body));
      const ashId = ashMe.body.id;
      assert.equal((await t.call(`/admin/users/${me.id}/roles/designer`, ash, { method: "PUT" })).status, 422, "a GM can't make a system designer");
      assert.equal((await t.call(`/admin/users/${me.id}/roles/designer`, loren, { method: "PUT" })).status, 200, "an admin can");
      assert.equal((await t.call("/invitations", loren, { method: "POST", json: { name: "Bo", email: "bo@example.test", roles: ["designer"] } })).status, 400, "the role isn't given by invitation");

      const points = (await t.call("/systems/starting-points", loren)).body;
      assert.deepEqual(points.map((p: { id: string; mine: boolean }) => [p.id, p.mine]), [[TURN_OF_THE_CENTURY, false]]);

      const made = await t.call("/systems", loren, { method: "POST", json: { name: "Saltwater", from: TURN_OF_THE_CENTURY } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const sw = made.body;
      assert.deepEqual([sw.name, sw.startedFrom, sw.counts.rules], ["Saltwater", { id: TURN_OF_THE_CENTURY, name: "Turn of the Century" }, 54]);
      assert.equal(sw.sample.attributes.length, 7);
      const blank = (await t.call("/systems", loren, { method: "POST", json: { name: "Blank" } })).body;
      assert.deepEqual([blank.attributes, blank.counts.rules, blank.startedFrom], [[], 0, null], "from nothing");
      assert.equal((await t.call("/systems", loren, { method: "POST", json: { name: "X", from: "no-such" } })).status, 400);

      const names = sw.attributes.map((a: { name: string }) => a.name);
      const added = await t.call(`/systems/${sw.id}/attributes`, loren, { method: "PUT", json: { attributes: [...names, "nerve"], revision: sw.revision } });
      assert.equal(added.status, 200, JSON.stringify(added.body));
      assert.deepEqual(added.body.sample.attributes.at(-1), { name: "nerve", value: 10 }, "the sample character shows it");
      const stale = await t.call(`/systems/${sw.id}/attributes`, loren, { method: "PUT", json: { attributes: names, revision: sw.revision } });
      assert.equal(stale.status, 409, "an old revision is refused");
      const inUse = await t.call(`/systems/${sw.id}/attributes`, loren, { method: "PUT", json: { attributes: names.filter((n: string) => n !== "might").concat("nerve"), revision: added.body.revision } });
      assert.equal(inUse.status, 400);
      assert.match(inUse.body.message, /^Might is used by the skill athletics/);

      const mine = (await t.call("/systems/mine", loren)).body;
      assert.deepEqual(mine.map((m: { name: string; attributes: number }) => [m.name, m.attributes]), [["Blank", 0], ["Saltwater", 8]]);
      assert.equal((await t.call("/systems/starting-points", loren)).body.length, 3, "my own systems are starting points too");
      const copy = (await t.call("/systems", loren, { method: "POST", json: { name: "Saltwater 2", from: sw.id } })).body;
      assert.deepEqual([copy.startedFrom.name, copy.sample.attributes.length], ["Saltwater", 8]);

      await t.call(`/admin/users/${ashId}/roles/designer`, loren, { method: "PUT" });
      assert.equal((await t.call(`/systems/${sw.id}`, ash)).status, 404, "another designer can't see mine");
      assert.equal((await t.call("/systems/mine", ash)).body.length, 0);
      assert.equal((await t.call("/systems", ash, { method: "POST", json: { name: "Theft", from: sw.id } })).status, 400, "nor start from it");
      const renamed = await t.call(`/systems/${sw.id}`, loren, { method: "PATCH", json: { name: "Saltwater Tales", revision: added.body.revision } });
      assert.equal(renamed.body.name, "Saltwater Tales");
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
