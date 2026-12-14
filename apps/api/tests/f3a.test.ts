/**
 * F3a's API: a campaign's characters over their creatures: own values laid over the creature's and given back; a
 * later change to the creature read through; ranks held up the chain; what it can do, with where from. In memory and
 * on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEW_CREATURE, type Character, type Rank } from "@wanderlust/contracts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

type Stores = () => Promise<{ repos?: Parameters<typeof setUp>[2]; drop: () => Promise<void> }>;
const inMemory: Stores = async () => ({ drop: async () => {} });
const onPostgres: Stores = async () => {
  const db = await freshDatabase();
  return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() };
};

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  test(`${where}: a character reads through its creature, holds its own values and ranks, and says what it can do`, async () => {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    try {
      const loren = await t0.token("email|loren", "loren@example.test");
      await t0.call("/me", loren);
      const w = `/worlds/${(await t0.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id}`;
      const rat = (await t0.call(`${w}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Cave rat", type: "beast", health: "1d4" } } })).body;
      const law = (await t0.call(`${w}/professions`, loren, { method: "POST", json: { fields: { name: "Law Enforcement", description: "" }, firstRank: "Beat Cop" } })).body;
      const cop = ((await t0.call(`${w}/ranks`, loren)).body as Rank[])[0]!;
      const det = (await t0.call(`${w}/ranks`, loren, { method: "POST", json: { fields: { name: "Detective", description: "", profession: law.id, follows: [cop.id], modifiers: [{ target: "attribute:intellect", value: "+1" }], startsWith: [], actions: [] } } })).body;
      await t0.call(`${w}/versions`, loren, { method: "POST", json: {} });
      const c = `${w}/campaigns/${(await t0.call(`${w}/campaigns`, loren, { method: "POST", json: { name: "Undercity" } })).body.id}`;

      const made = await t0.call(`${c}/characters`, loren, { method: "POST", json: { fields: { name: "Old Whiskers", creature: rat.id, rank: det.id, own: { health: "2d4" } } } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const whiskers = made.body as Character;
      assert.deepEqual([whiskers.sheet.name, whiskers.sheet.health, whiskers.creatureName, whiskers.rank], ["Old Whiskers", "2d4", "Cave rat", { name: "Detective", profession: "Law Enforcement" }]);
      assert.match(whiskers.card, /^Detective \(Law Enforcement\)\. Cave rat: Beast/);
      assert.deepEqual(whiskers.abilities.attributes.find((a) => a.name === "Intellect"), { name: "Intellect", value: "11", from: ["+1 from Detective (Law Enforcement)"] });

      // The creature changed in the campaign reaches what the character hasn't made its own.
      const ratHere = (await t0.call(`${c}/creatures/${rat.id}`, loren)).body;
      await t0.call(`${c}/creatures/${rat.id}`, loren, { method: "PATCH", ifMatch: ratHere.revision, json: { fields: { height: 0.4, health: "1d6" } } });
      const now = (await t0.call(`${c}/characters/${whiskers.id}`, loren)).body as Character;
      assert.deepEqual([now.sheet.height, now.sheet.health], [0.4, "2d4"]);

      const back = await t0.call(`${c}/characters/${whiskers.id}`, loren, { method: "PATCH", ifMatch: now.revision, json: { fields: { own: { health: null } } } });
      assert.equal(back.status, 200, JSON.stringify(back.body));
      assert.deepEqual([back.body.sheet.health, back.body.fields.own], ["1d6", {}]);

      const bad = await t0.call(`${c}/characters`, loren, { method: "POST", json: { fields: { name: "Nobody", creature: det.id, rank: null, own: { health: "lots" } } } });
      assert.deepEqual([bad.status, bad.body.message], [400, `There's no such creature here. The health "lots" isn't dice (like 2d8+4).`]);
    } finally {
      await t0.app.close();
      await s.drop();
    }
  });
}
