/**
 * C1a's API: a world's own characters. Made in the world on a creature from its Bestiary (with a rank), listed,
 * changed and removed there; a campaign on the world reads one through its world version, as it does a creature.
 * In memory and on PostgreSQL.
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
  test(`${where}: a world makes its own character, and a campaign on it reads it through its version`, async () => {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    try {
      const loren = await t0.token("email|loren", "loren@example.test");
      await t0.call("/me", loren);
      const w = `/worlds/${(await t0.call("/worlds", loren, { method: "POST", json: { name: "The Lumen Coast" } })).body.id}`;
      const human = (await t0.call(`${w}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Human", type: "humanoid", health: "2d8" } } })).body;
      await t0.call(`${w}/professions`, loren, { method: "POST", json: { fields: { name: "Harbor Watch", description: "" }, firstRank: "Harbormaster" } });
      const master = ((await t0.call(`${w}/ranks`, loren)).body as Rank[])[0]!;

      const made = await t0.call(`${w}/characters`, loren, { method: "POST", json: { fields: { name: "Harbourmaster Quill", creature: human.id, rank: master.id, own: { health: "3d8" } } } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const quill = made.body as Character;
      assert.deepEqual([quill.origin, quill.sheet.name, quill.sheet.health, quill.creatureName, quill.rank], ["world", "Harbourmaster Quill", "3d8", "Human", { name: "Harbormaster", profession: "Harbor Watch" }]);

      const listed = (await t0.call(`${w}/characters`, loren)).body as Character[];
      assert.deepEqual(listed.map((c) => c.fields.name), ["Harbourmaster Quill"]);

      const changed = await t0.call(`${w}/characters/${quill.id}`, loren, { method: "PATCH", ifMatch: quill.revision, json: { fields: { name: "Harbormaster Quill" } } });
      assert.equal(changed.status, 200, JSON.stringify(changed.body));

      // A campaign reads the world's character through its pinned world version.
      await t0.call(`${w}/versions`, loren, { method: "POST", json: {} });
      const c = `${w}/campaigns/${(await t0.call(`${w}/campaigns`, loren, { method: "POST", json: { name: "The Drowned Bell" } })).body.id}`;
      const inCampaign = (await t0.call(`${c}/characters`, loren)).body as Character[];
      assert.deepEqual(inCampaign.map((x) => [x.fields.name, x.origin]), [["Harbormaster Quill", "world"]]);

      // Not on a creature of the world: refused, saying why.
      const bad = await t0.call(`${w}/characters`, loren, { method: "POST", json: { fields: { name: "Nobody", creature: master.id, rank: null, own: {} } } });
      assert.deepEqual([bad.status, bad.body.message], [400, "There's no such creature here."]);

      const gone = await t0.call(`${w}/characters/${quill.id}`, loren, { method: "DELETE", ifMatch: changed.body.revision });
      assert.equal(gone.status, 204);
      assert.deepEqual((await t0.call(`${w}/characters`, loren)).body, []);
    } finally {
      await t0.app.close();
      await s.drop();
    }
  });
}
