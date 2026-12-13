/**
 * F2d's API: creatures, in a world and in a campaign, with every reference checked and read in the scope; and items in
 * a campaign copying the campaign's own effects (Loren, 2026-12-13). In memory and on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEW_CREATURE, type Creature, type Effect, type Item } from "@wanderlust/contracts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

type Stores = () => Promise<{ repos?: Parameters<typeof setUp>[2]; drop: () => Promise<void> }>;
const inMemory: Stores = async () => ({ drop: async () => {} });
const onPostgres: Stores = async () => {
  const db = await freshDatabase();
  return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() };
};

const item = (name: string, slots: string[]) => ({ name, type: "weapon", description: "", image: null, value: 1, rarity: "mundane", quality: "common", damage: "1d4", slots });
const bite = { name: "Bite", description: "", kind: "action", seconds: 2, roll: "normal", attack: "", damage: "1d4", damageType: "piercing", boosts: [], rollGrants: [],
  durationAmount: 1, durationUnit: "minute", rangeFt: 5, areaShape: "", areaFt: 0, saveDc: 99, saveAttr: "agility", saveHalf: true, areaLasts: false, areaAt: "",
  areaFires: "", targetWho: "enemy", targetCount: "one", targetN: 1, targets: "others", effects: [{ name: "Prone", on: "target" }] };

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  async function world() {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    const t = { ...t0, app: { close: async () => { await t0.app.close(); await s.drop(); } } };
    const loren = await t.token("email|loren", "loren@example.test");
    await t.call("/me", loren);
    const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
    const effects = (await t.call(`/worlds/${w}/effects`, loren)).body as Effect[]; // the starter library
    return { ...t, loren, w, prone: effects.find((e) => e.fields.name === "Prone")!.fields };
  }

  test(`${where}: a creature reads back as its card; bad health, a misfit item and a picture that isn't one are refused, saying which`, async () => {
    const t = await world();
    try {
      const dagger = (await t.call(`/worlds/${t.w}/items`, t.loren, { method: "POST", json: { fields: item("Dagger", ["main hand", "off hand"]) } })).body as Item;
      const rat = { ...NEW_CREATURE, name: "Rat", type: "beast", height: 0.3, health: "1d4", equipment: { "main hand": dagger.id, head: null },
        effects: [{ from: "Prone", effect: { ...t.prone, name: "Low to the ground" } }],
        actions: [{ from: "", action: bite, effects: [{ from: "Prone", effect: t.prone }] }] };
      const made = await t.call(`/worlds/${t.w}/creatures`, t.loren, { method: "POST", json: { fields: rat } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const c = made.body as Creature;
      assert.equal(c.card, "Beast, 0.3 m. Health 1d4. Walks 5 ft/s, runs 10 ft/s. Always: Low to the ground. Actions: Bite.");
      assert.deepEqual(c.fields.equipment, { "main hand": dagger.id, head: null });

      const bad = await t.call(`/worlds/${t.w}/creatures/${c.id}`, t.loren, { method: "PATCH", ifMatch: c.revision,
        json: { fields: { health: "lots", equipment: { head: dagger.id }, image: dagger.id } } });
      assert.equal(bad.status, 400);
      assert.equal(bad.body.message, `The health "lots" isn't dice (like 2d8+4). The portrait isn't an image in the world's media. Dagger can't go in the head slot (it goes in: main hand, off hand).`);

      const list = (await t.call(`/worlds/${t.w}/creatures`, t.loren)).body as Creature[];
      assert.deepEqual(list.map((x) => x.fields.name), ["Rat"]);
    } finally { await t.app.close(); }
  });

  test(`${where}: a campaign's own creature equips the campaign's item and copies its effect; a world creature changed there reverts`, async () => {
    const t = await world();
    try {
      const dagger = (await t.call(`/worlds/${t.w}/items`, t.loren, { method: "POST", json: { fields: item("Dagger", ["main hand"]) } })).body as Item;
      const rat = (await t.call(`/worlds/${t.w}/creatures`, t.loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Rat", equipment: { "main hand": dagger.id } } } })).body as Creature;
      await t.call(`/worlds/${t.w}/versions`, t.loren, { method: "POST", json: {} });
      const c = (await t.call(`/worlds/${t.w}/campaigns`, t.loren, { method: "POST", json: { name: "C" } })).body.id as string;
      const at = `/worlds/${t.w}/campaigns/${c}`;

      const club = (await t.call(`${at}/items`, t.loren, { method: "POST", json: { fields: item("Campaign club", ["main hand"]) } })).body as Item;
      const stink = await t.call(`${at}/effects`, t.loren, { method: "POST", json: { fields: { ...t.prone, name: "Sewer stink" } } });
      assert.equal(stink.status, 201, JSON.stringify(stink.body));
      const king = await t.call(`${at}/creatures`, t.loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Sewer king",
        equipment: { "main hand": club.id }, effects: [{ from: "Sewer stink", effect: { ...t.prone, name: "Sewer stink" } }] } } });
      assert.equal(king.status, 201, JSON.stringify(king.body));
      assert.deepEqual([king.body.origin, king.body.fields.equipment], ["campaign", { "main hand": club.id }]);
      assert.deepEqual(((await t.call(`/worlds/${t.w}/creatures`, t.loren)).body as Creature[]).map((x) => x.fields.name), ["Rat"], "the world never sees it");
      const inWorld = await t.call(`/worlds/${t.w}/creatures`, t.loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Copycat",
        effects: [{ from: "Sewer stink", effect: { ...t.prone, name: "Sewer stink" } }] } } });
      assert.equal(inWorld.status, 400);
      assert.match(inWorld.body.message, /there's no effect called "Sewer stink" here/);

      const armed = await t.call(`${at}/creatures/${rat.id}`, t.loren, { method: "PATCH", ifMatch: 0, json: { fields: { equipment: { "main hand": club.id } } } });
      assert.equal(armed.status, 200, JSON.stringify(armed.body));
      assert.deepEqual([armed.body.origin, armed.body.fields.equipment], ["changed-here", { "main hand": club.id }]);
      const back = await t.call(`${at}/creatures/${rat.id}/overlay`, t.loren, { method: "DELETE", ifMatch: armed.body.revision });
      assert.equal(back.status, 200, JSON.stringify(back.body));
      assert.deepEqual([back.body.origin, back.body.fields.equipment], ["world", { "main hand": dagger.id }]);

      await t.call(`${at}/items/${club.id}`, t.loren, { method: "DELETE", ifMatch: club.revision });
      const emptied = (await t.call(`${at}/creatures/${king.body.id}`, t.loren)).body as Creature;
      assert.deepEqual(emptied.fields.equipment, { "main hand": null }, "a removed item leaves its slot empty");
    } finally { await t.app.close(); }
  });

  test(`${where}: items in a campaign copy the campaign's own effects, its own items and the world's changed there`, async () => {
    const t = await world();
    try {
      const lamp = (await t.call(`/worlds/${t.w}/items`, t.loren, { method: "POST", json: { fields: item("Lamp", ["off hand"]) } })).body as Item;
      await t.call(`/worlds/${t.w}/versions`, t.loren, { method: "POST", json: {} });
      const c = (await t.call(`/worlds/${t.w}/campaigns`, t.loren, { method: "POST", json: { name: "C" } })).body.id as string;
      const at = `/worlds/${t.w}/campaigns/${c}`;
      await t.call(`${at}/effects`, t.loren, { method: "POST", json: { fields: { ...t.prone, name: "Cursed glow" } } });
      const copy = { from: "Cursed glow", effect: { ...t.prone, name: "Cursed glow" }, whenUnequipped: "ends" };

      const own = await t.call(`${at}/items`, t.loren, { method: "POST", json: { fields: { ...item("Cursed lantern", ["off hand"]), effects: [copy] } } });
      assert.equal(own.status, 201, JSON.stringify(own.body));
      assert.deepEqual([own.body.origin, own.body.card], ["campaign", "Deals 1d4 damage within reach. While equipped: Cursed glow."]);

      const changed = await t.call(`${at}/items/${lamp.id}`, t.loren, { method: "PATCH", ifMatch: 0, json: { fields: { effects: [copy] } } });
      assert.equal(changed.status, 200, JSON.stringify(changed.body));
      assert.deepEqual([changed.body.origin, changed.body.fields.effects[0].effect.name], ["changed-here", "Cursed glow"]);
      const world = (await t.call(`/worlds/${t.w}/items/${lamp.id}`, t.loren)).body as Item;
      assert.deepEqual(world.fields.effects, [], "the world's lamp is untouched");
    } finally { await t.app.close(); }
  });
}
