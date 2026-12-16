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

/** F5e1: the GM reveals by hand in a run: what it gives whom, the objective it assigns and completes (and its reward), taking it back. */
for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`F5e1 ${where}: Wren finds the ring; the errand is assigned and done at once; the thanks follow; Mogo forgets`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      await t.call("/me", loren);
      const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
      const at = `/worlds/${w}`;
      const { NEW_CREATURE } = await import("@wanderlust/contracts");
      const scout = (await t.call(`${at}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Scout" } } })).body;
      const ring = (await t.call(`${at}/items`, loren, { method: "POST", json: { fields: { name: "Golden ring", type: "utility", description: "", image: null, value: 50, rarity: "uncommon", quality: "fine" } } })).body;
      const thanks = (await t.call(`${at}/discoveries`, loren, { method: "POST", json: { fields: { name: "The duke's thanks" } } })).body;
      const errand = (await t.call(`${at}/objectives`, loren, { method: "POST", json: { fields: { name: "Return the ring", reward: { text: "", discovery: thanks.id, script: null } } } })).body;
      const hold = (await t.call(`${at}/objectives`, loren, { method: "POST", json: { fields: { name: "Hold the line" } } })).body;
      const clue = (await t.call(`${at}/discoveries`, loren, { method: "POST", json: { fields: { name: "A ring on its finger", grants: [
        { kind: "item", item: ring.id, quantity: 1, to: "revealer" },
        { kind: "assertion", subject: null, statement: "The duke wants it back.", holder: "", veracity: "truth", to: "learners" },
        { kind: "objective", objective: errand.id, to: "learners" },
      ] } } })).body;
      const e2 = (await t.call(`${at}/objectives/${errand.id}`, loren)).body;
      assert.equal((await t.call(`${at}/objectives/${errand.id}`, loren, { method: "PATCH", ifMatch: e2.revision, json: { fields: { completedBy: [clue.id] } } })).status, 200);
      await t.call(`${at}/versions`, loren, { method: "POST", json: {} });
      const c = (await t.call(`${at}/campaigns`, loren, { method: "POST", json: { name: "Shadows" } })).body.id as string;
      const ca = `${at}/campaigns/${c}`;
      const wren = (await t.call(`${ca}/characters`, loren, { method: "POST", json: { fields: { name: "Wren", creature: scout.id, rank: null } } })).body;
      const mogo = (await t.call(`${ca}/characters`, loren, { method: "POST", json: { fields: { name: "Mogo", creature: scout.id, rank: null } } })).body;
      await t.call(`${ca}/versions`, loren, { method: "POST", json: {} });
      const ra = `${ca}/runs/${(await t.call(`${ca}/runs`, loren, { method: "POST", json: { name: "Night one" } })).body.id}`;

      const wrong = await t.call(`${ra}/discoveries/${clue.id}/reveals`, loren, { method: "POST", json: { to: [mogo.id], revealer: wren.id, how: "table" } });
      assert.deepEqual([wrong.status, wrong.body.message], [400, "The one who revealed it is one of those it's revealed to."]);
      const r = await t.call(`${ra}/discoveries/${clue.id}/reveals`, loren, { method: "POST", json: { to: [wren.id, mogo.id], revealer: wren.id, how: "table" } });
      assert.equal(r.status, 201, JSON.stringify(r.body));
      assert.deepEqual(r.body.given.map((g: { grant: { kind: string }; to: { name: string }[] }) => [g.grant.kind, g.to.map((x) => x.name)]),
        [["item", ["Wren"]], ["assertion", ["Wren", "Mogo"]], ["objective", ["Wren", "Mogo"]]]);
      assert.equal(r.body.names[ring.id], "Golden ring");
      assert.deepEqual((await t.call(`${ra}/objectives/${errand.id}/state`, loren)).body, { state: "succeeded", to: [{ id: wren.id, name: "Wren" }, { id: mogo.id, name: "Mogo" }] });
      const learned = (id: string) => t.call(`${ra}/characters/${id}/learned`, loren).then((x) => x.body.map((v: { discovery: { name: string } }) => v.discovery.name));
      assert.deepEqual(await learned(wren.id), ["A ring on its finger", "The duke's thanks"]);

      const back = await t.call(`${ra}/reveals/${r.body.id}/retract`, loren, { method: "POST", json: { from: [mogo.id] } });
      assert.equal(back.status, 201, JSON.stringify(back.body));
      assert.deepEqual(await learned(mogo.id), ["The duke's thanks"]);
      assert.deepEqual(back.body.given[1].to.map((x: { name: string }) => x.name), ["Wren"]);

      assert.equal((await t.call(`${ra}/objectives/${hold.id}/settle`, loren, { method: "POST", json: { outcome: "failed" } })).status, 400, "settling needs it assigned");
      assert.equal((await t.call(`${ra}/objectives/${hold.id}/assign`, loren, { method: "POST", json: { to: null } })).status, 201);
      const failed = await t.call(`${ra}/objectives/${hold.id}/settle`, loren, { method: "POST", json: { outcome: "failed" } });
      assert.deepEqual([failed.status, failed.body], [201, { state: "failed", to: null }]);
      const log = (await t.call(`${ra}`, loren)).body;
      assert.ok(JSON.stringify(log).includes("reveal"), "the run's log has the reveals");
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}

/** F5e2: the GM rolls a check for a run character; the band its total falls in is revealed to them (or nothing); one roll each. */
for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`F5e2 ${where}: Wren meets the skeleton and rolls Perception: bones, a ring, or nothing; never twice`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      await t.call("/me", loren);
      const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
      const at = `/worlds/${w}`;
      const { NEW_CREATURE } = await import("@wanderlust/contracts");
      const scout = (await t.call(`${at}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Scout", attributes: { ...NEW_CREATURE.attributes, wisdom: 14 } } } })).body;
      const skeleton = (await t.call(`${at}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Skeleton" } } })).body;
      const band = (name: string, from: number, to: number | null) => t.call(`${at}/discoveries`, loren, { method: "POST", json: { fields: { name, on: [{ kind: "creature", id: skeleton.id }],
        paths: [{ kind: "encounter", who: { kind: "creature", id: skeleton.id }, check: { roll: "skill:perception", from, to } }] } } }).then((r) => r.body);
      const bones = await band("Just bones", 1, 10);
      const ring = await band("A ring on its finger", 11, 17);
      await t.call(`${at}/versions`, loren, { method: "POST", json: {} });
      const c = (await t.call(`${at}/campaigns`, loren, { method: "POST", json: { name: "Shadows" } })).body.id as string;
      const ca = `${at}/campaigns/${c}`;
      const wren = (await t.call(`${ca}/characters`, loren, { method: "POST", json: { fields: { name: "Wren", creature: scout.id, rank: null } } })).body;
      await t.call(`${ca}/versions`, loren, { method: "POST", json: {} });
      const ra = `${ca}/runs/${(await t.call(`${ca}/runs`, loren, { method: "POST", json: { name: "Night one" } })).body.id}`;

      const checks = (await t.call(`${ra}/discoveries/${ring.id}/checks`, loren)).body;
      assert.deepEqual(checks.map((x: { at: { name: string }; roll: string; bands: { discovery: { name: string } }[] }) => [x.at.name, x.roll, x.bands.map((b) => b.discovery.name)]),
        [["Skeleton", "skill:perception", ["Just bones", "A ring on its finger"]]]);
      const rolled = await t.call(`${ra}/checks/roll`, loren, { method: "POST", json: { at: skeleton.id, roll: "skill:perception", character: wren.id } });
      assert.equal(rolled.status, 201, JSON.stringify(rolled.body));
      const r = rolled.body;
      assert.equal(r.modifier, 2, `wisdom 14 gives Perception +2: ${JSON.stringify(r)}`);
      assert.equal(r.total, r.d20 + 2);
      const expected = r.total <= 10 ? "Just bones" : r.total <= 17 ? "A ring on its finger" : null;
      assert.equal(r.revealed?.name ?? null, expected);
      const learned = (await t.call(`${ra}/characters/${wren.id}/learned`, loren)).body.map((v: { discovery: { name: string } }) => v.discovery.name);
      assert.deepEqual(learned, expected ? [expected] : []);
      const again = await t.call(`${ra}/checks/roll`, loren, { method: "POST", json: { at: skeleton.id, roll: "skill:perception", character: wren.id } });
      assert.deepEqual([again.status, again.body.message], [400, "Wren has rolled this check already: each character rolls a check once."]);
      assert.equal((await t.call(`${ra}/discoveries/${bones.id}/checks`, loren)).body[0].rolled[0].total, r.total);
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
