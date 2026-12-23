import { test } from "node:test";
import assert from "node:assert/strict";
import { NEW_CREATURE } from "@wanderlust/contracts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`U3 ${where}: a world's and a campaign's counts are what their lists hold, removals and campaign additions included`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      await t.call("/me", loren);
      const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
      const at = `/worlds/${w}`;
      const item = (name: string, scope = at) => t.call(`${scope}/items`, loren, { method: "POST", json: { fields: { name, type: "utility", description: "", image: null, value: 0, rarity: "mundane", quality: "common" } } });
      await item("Rope");
      const lantern = (await item("Lantern")).body;
      await t.call(`${at}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Skeleton" } } });
      await t.call(`${at}/locations`, loren, { method: "POST", json: { fields: { name: "The crypt", description: "", parent: null } } });
      const empty = (await t.call(`/worlds/${(await t.call("/worlds", loren, { method: "POST", json: { name: "Empty" } })).body.id}/counts`, loren)).body;
      assert.deepEqual(empty, { atlas: 0, bestiary: 0, items: 0, effects: 0, rules: 0, discoveries: 0, objectives: 0, characters: 0, professions: 0, media: 0, campaigns: 0 });

      const world = await t.call(`${at}/counts`, loren);
      assert.equal(world.status, 200, JSON.stringify(world.body));
      assert.deepEqual([world.body.items, world.body.bestiary, world.body.atlas, world.body.campaigns], [2, 1, 1, 0]);
      await t.call(`${at}/items/${lantern.id}`, loren, { method: "DELETE", ifMatch: lantern.revision });
      assert.equal((await t.call(`${at}/counts`, loren)).body.items, 1, "a removed item isn't counted");

      await t.call(`${at}/versions`, loren, { method: "POST", json: {} });
      const c = (await t.call(`${at}/campaigns`, loren, { method: "POST", json: { name: "Shadows" } })).body.id as string;
      await item("Torch", `${at}/campaigns/${c}`);
      const campaign = (await t.call(`${at}/campaigns/${c}/counts`, loren)).body;
      assert.deepEqual([campaign.items, campaign.bestiary, campaign.runs, campaign.media], [2, 1, 0, undefined], "the world's and its own; no Media in a campaign");
      assert.equal((await t.call(`${at}/counts`, loren)).body.campaigns, 1);
      assert.equal((await t.call(`${at}/counts`, await t.token("email|someone", "someone@example.test"))).status, 403, "only the world's GM");
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
