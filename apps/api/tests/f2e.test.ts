/**
 * F2e's API: professions as chains of ranks, in a world and in a campaign, with every reference checked and read in
 * the scope; removing a rank keeps the chain. In memory and on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Item, Profession, Rank } from "@wanderlust/contracts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

type Stores = () => Promise<{ repos?: Parameters<typeof setUp>[2]; drop: () => Promise<void> }>;
const inMemory: Stores = async () => ({ drop: async () => {} });
const onPostgres: Stores = async () => {
  const db = await freshDatabase();
  return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() };
};

const item = (name: string) => ({ name, type: "weapon", description: "", image: null, value: 1, rarity: "mundane", quality: "common", damage: "1d4", slots: [] });
const rank = (name: string, profession: string, follows: string[], startsWith: string[] = []) =>
  ({ name, description: "", profession, follows, modifiers: [{ target: "attribute:intellect", value: "+1" }], startsWith, actions: [] });

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  async function world() {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    const t = { ...t0, app: { close: async () => { await t0.app.close(); await s.drop(); } } };
    const loren = await t.token("email|loren", "loren@example.test");
    await t.call("/me", loren);
    const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
    return { ...t, loren, w, at: `/worlds/${w}` };
  }

  test(`${where}: a profession starts with its first rank; next ranks read as cards; loops, bad modifiers and removing a profession with ranks are refused; removing a rank keeps the chain`, async () => {
    const t = await world();
    try {
      const made = await t.call(`${t.at}/professions`, t.loren, { method: "POST", json: { fields: { name: "Law Enforcement", description: "" }, firstRank: "Beat Cop" } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const law = made.body as Profession;
      const cop = ((await t.call(`${t.at}/ranks`, t.loren)).body as Rank[])[0]!;
      assert.deepEqual([cop.fields.name, cop.fields.profession, cop.fields.follows, cop.card], ["Beat Cop", law.id, [], "Gives nothing yet."]);
      const badge = (await t.call(`${t.at}/items`, t.loren, { method: "POST", json: { fields: item("Badge") } })).body as Item;
      const det = (await t.call(`${t.at}/ranks`, t.loren, { method: "POST", json: { fields: rank("Detective", law.id, [cop.id], [badge.id]) } })).body as Rank;
      assert.equal(det.card, "+1 Intellect. Starts with: Badge.");
      assert.equal(((await t.call(`${t.at}/professions/${law.id}`, t.loren)).body as Profession).card, "Ranks: Beat Cop, Detective.");

      const loop = await t.call(`${t.at}/ranks/${cop.id}`, t.loren, { method: "PATCH", ifMatch: cop.revision, json: { fields: { follows: [det.id] } } });
      assert.deepEqual([loop.status, loop.body.message], [400, "A rank can't follow itself or a rank that comes after it."]);
      const bad = await t.call(`${t.at}/ranks/${det.id}`, t.loren, { method: "PATCH", ifMatch: det.revision, json: { fields: { modifiers: [{ target: "attribute:might", value: "lots" }] } } });
      assert.deepEqual([bad.status, bad.body.message], [400, `The modifier "lots" isn't a number or dice (like +1 or 1d4).`]);
      const busy = await t.call(`${t.at}/professions/${law.id}`, t.loren, { method: "DELETE", ifMatch: law.revision });
      assert.deepEqual([busy.status, busy.body.message], [400, "Law Enforcement still has ranks (Beat Cop, Detective): move or remove them first."]);

      assert.equal((await t.call(`${t.at}/ranks/${cop.id}`, t.loren, { method: "DELETE", ifMatch: cop.revision })).status, 204);
      const after = (await t.call(`${t.at}/ranks/${det.id}`, t.loren)).body as Rank;
      assert.deepEqual(after.fields.follows, []);
      assert.equal(((await t.call(`${t.at}/professions/${law.id}`, t.loren)).body as Profession).card, "Ranks: Detective.");
    } finally {
      await t.app.close();
    }
  });

  test(`${where}: a campaign's own rank follows a world rank and starts with a campaign item; moving a world rank there reverts`, async () => {
    const t = await world();
    try {
      const law = (await t.call(`${t.at}/professions`, t.loren, { method: "POST", json: { fields: { name: "Law Enforcement", description: "" }, firstRank: "Beat Cop" } })).body as Profession;
      const cop = ((await t.call(`${t.at}/ranks`, t.loren)).body as Rank[])[0]!;
      const det = (await t.call(`${t.at}/ranks`, t.loren, { method: "POST", json: { fields: rank("Detective", law.id, [cop.id]) } })).body as Rank;
      await t.call(`${t.at}/versions`, t.loren, { method: "POST", json: {} });
      const c = (await t.call(`${t.at}/campaigns`, t.loren, { method: "POST", json: { name: "C" } })).body.id as string;
      const at = `${t.at}/campaigns/${c}`;

      const whistle = (await t.call(`${at}/items`, t.loren, { method: "POST", json: { fields: item("Whistle") } })).body as Item;
      const made = await t.call(`${at}/ranks`, t.loren, { method: "POST", json: { fields: rank("Sergeant", law.id, [cop.id], [whistle.id]) } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const sgt = made.body as Rank;
      assert.deepEqual([sgt.origin, sgt.card], ["campaign", "+1 Intellect. Starts with: Whistle."]);
      assert.deepEqual(((await t.call(`${t.at}/ranks`, t.loren)).body as Rank[]).map((r) => r.fields.name).sort(), ["Beat Cop", "Detective"]);
      const worldSgt = await t.call(`${t.at}/ranks`, t.loren, { method: "POST", json: { fields: rank("Sergeant", law.id, [cop.id], [whistle.id]) } });
      assert.deepEqual([worldSgt.status, worldSgt.body.message], [400, "There's no such item here for it to start with."]);

      const here = (await t.call(`${at}/ranks/${det.id}`, t.loren)).body as Rank;
      const moved = await t.call(`${at}/ranks/${det.id}`, t.loren, { method: "PATCH", ifMatch: here.revision, json: { fields: { follows: [sgt.id] } } });
      assert.equal(moved.status, 200, JSON.stringify(moved.body));
      assert.deepEqual([moved.status, moved.body.fields.follows, moved.body.origin], [200, [sgt.id], "changed-here"]);
      assert.equal(((await t.call(`${at}/professions/${law.id}`, t.loren)).body as Profession).card, "Ranks: Beat Cop, Sergeant, Detective.");
      const back = await t.call(`${at}/ranks/${det.id}/overlay`, t.loren, { method: "DELETE", ifMatch: moved.body.revision });
      assert.equal(back.status, 200, JSON.stringify(back.body));
      assert.deepEqual([back.body.fields.follows, back.body.origin], [[cop.id], "world"]);
    } finally {
      await t.app.close();
    }
  });
}
