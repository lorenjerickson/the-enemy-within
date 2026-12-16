/**
 * F5b's API: objectives in a world, a campaign and a run; whom it's for (the party, or a campaign's characters), its
 * deadline, the discoveries that complete it, its reward and penalty; changed only where it was made; a run's own
 * are events.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Objective } from "@wanderlust/contracts";
import { Outbox } from "../src/mail/mailer.ts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`F5b ${where}: find the duke's ring, for the party in the world, for Wren in a campaign; a run's own`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      await t.call("/me", loren);
      const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
      const at = `/worlds/${w}`;
      const clue = (await t.call(`${at}/discoveries`, loren, { method: "POST", json: { fields: { name: "The ring's hiding place" } } })).body;
      const thanks = (await t.call(`${at}/discoveries`, loren, { method: "POST", json: { fields: { name: "The duke's thanks" } } })).body;
      const curse = (await t.call(`${at}/scripts`, loren, { method: "POST", json: { fields: { name: "The curse spreads", description: "", source: "game.curse = true" } } })).body;

      const make = (scope: string, fields: Record<string, unknown>) => t.call(`${scope}/objectives`, loren, { method: "POST", json: { fields } });
      const made = await make(at, {
        name: "Find the duke's ring", text: "The duke wants his ring back.", gmText: "It's in the crypt.",
        deadline: { amount: 3, unit: "days" }, completedBy: [clue.id],
        reward: { text: "50 gold", discovery: thanks.id, script: null }, penalty: { text: "The curse spreads", discovery: null, script: curse.id },
      });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const o = made.body as Objective;
      assert.deepEqual(
        [o.origin, o.fields.party, o.fields.deadline, o.fields.completes, o.names[clue.id], o.names[thanks.id], o.names[curse.id], o.fields.gmText],
        ["world", true, { amount: 3, unit: "days" }, "any", "The ring's hiding place", "The duke's thanks", "The curse spreads", "It's in the crypt."],
      );
      assert.equal((await make(at, { name: "find the duke's ring" })).status, 400, "the name's taken");
      const nobody = await make(at, { name: "Alone", party: false, characters: [] });
      assert.deepEqual([nobody.status, nobody.body.message], [400, "A world has no characters: a world's objective is the whole party's."]);
      assert.equal((await make(at, { name: "Wrong", completedBy: [curse.id] })).status, 400, "a script isn't a discovery");
      const changed = await t.call(`${at}/objectives/${o.id}`, loren, { method: "PATCH", ifMatch: o.revision, json: { fields: { completes: "all", deadline: null } } });
      assert.deepEqual([changed.status, changed.body.fields.completes, changed.body.fields.deadline, changed.body.fields.reward.discovery], [200, "all", null, thanks.id], JSON.stringify(changed.body));
      const onIt = await t.call(`${at}/discoveries`, loren, { method: "POST", json: { fields: { name: "The duke lied", on: [{ kind: "objective", id: o.id }] } } });
      assert.deepEqual([onIt.status, onIt.body.on[0]?.name], [201, "Find the duke's ring"], "a discovery can be attached to an objective");
      const { NEW_CREATURE } = await import("@wanderlust/contracts");
      const scout = (await t.call(`${at}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Scout" } } })).body;
      await t.call(`${at}/versions`, loren, { method: "POST", json: {} });

      const c = (await t.call(`${at}/campaigns`, loren, { method: "POST", json: { name: "Shadows" } })).body.id as string;
      const ca = `${at}/campaigns/${c}`;
      const wren = (await t.call(`${ca}/characters`, loren, { method: "POST", json: { fields: { name: "Wren", creature: scout.id, rank: null } } })).body;
      assert.ok(wren.id, JSON.stringify(wren));
      const inherited = (await t.call(`${ca}/objectives/${o.id}`, loren)).body as Objective;
      const refused = await t.call(`${ca}/objectives/${o.id}`, loren, { method: "PATCH", ifMatch: inherited.revision, json: { fields: { text: "Changed" } } });
      assert.deepEqual([refused.status, refused.body.message], [400, "That objective is the world's: a campaign can't change it, but it can write its own."]);
      const hers = await make(ca, { name: "Wren's debt", party: false, characters: [wren.id], text: "Pay back the fence." });
      assert.deepEqual([hers.status, hers.body.origin, hers.body.fields.characters, hers.body.names[wren.id]], [201, "campaign", [wren.id], "Wren"], JSON.stringify(hers.body));
      await t.call(`${ca}/versions`, loren, { method: "POST", json: {} });

      const run = (await t.call(`${ca}/runs`, loren, { method: "POST", json: { name: "Night one" } })).body.id as string;
      const ra = `${ca}/runs/${run}`;
      assert.deepEqual(((await t.call(`${ra}/objectives`, loren)).body as Objective[]).map((x) => x.fields.name).sort(), ["Find the duke's ring", "Wren's debt"]);
      const own = await make(ra, { name: "Escape the crypt", deadline: { amount: 2, unit: "hours" } });
      assert.deepEqual([own.status, own.body.origin], [201, "run"], JSON.stringify(own.body));
      const renamed = await t.call(`${ra}/objectives/${own.body.id}`, loren, { method: "PATCH", ifMatch: own.body.revision, json: { fields: { name: "Flee the crypt" } } });
      assert.deepEqual([renamed.status, renamed.body.fields.name, renamed.body.fields.deadline], [200, "Flee the crypt", { amount: 2, unit: "hours" }], JSON.stringify(renamed.body));
      assert.equal((await t.call(`${ra}/objectives/${o.id}`, loren, { method: "PATCH", ifMatch: 0, json: { fields: { text: "x" } } })).status, 400, "a run can't change the world's");
      assert.equal((await t.call(`${ra}/objectives/${own.body.id}`, loren, { method: "DELETE" })).status, 204);
      const log = (await t.call(ra, loren)).body.log as { what: { type: string; how?: string; name?: string } }[];
      assert.deepEqual(log.filter((e) => e.what.type === "objective").map((e) => `${e.what.how} ${e.what.name}`), ["removed Flee the crypt", "changed Flee the crypt", "made Escape the crypt"]);

      assert.equal((await t.call(`${at}/objectives/${o.id}`, loren, { method: "DELETE", ifMatch: changed.body.revision })).status, 204);
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
