/**
 * F2c's API: an item's gear and its own copies of effects and actions. A copy of a library effect keeps only what a copy
 * may change; fields that don't fit the type are dropped; bad dice refused, saying which. In memory and on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Effect, Item } from "@wanderlust/contracts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

type Stores = () => Promise<{ repos?: Parameters<typeof setUp>[2]; drop: () => Promise<void> }>;
const inMemory: Stores = async () => ({ drop: async () => {} });
const onPostgres: Stores = async () => {
  const db = await freshDatabase();
  return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() };
};

const basics = { name: "Ember sword", type: "weapon", description: "", image: null, value: 50, rarity: "uncommon", quality: "fine" };

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  async function world() {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    const t = { ...t0, app: { close: async () => { await t0.app.close(); await s.drop(); } } };
    const loren = await t.token("email|loren", "loren@example.test");
    await t.call("/me", loren);
    const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
    const effects = (await t.call(`/worlds/${w}/effects`, loren)).body as Effect[]; // the starter library
    return { ...t, loren, w, prone: effects.find((e) => e.fields.name === "Prone")! };
  }

  test(`${where}: a weapon with a tuned effect and an action reads back as its card, and keeps only what a copy may change`, async () => {
    const t = await world();
    try {
      const prone = t.prone.fields;
      const effect = { ...prone, name: "Knocked flat", saveAttr: "might", saveDc: 14, duration: { n: 2, unit: "rounds" } };
      const slash = { name: "Sweep", description: "", kind: "action", seconds: 2, roll: "normal", attack: "", damage: "1d6", damageType: "slashing", boosts: [], rollGrants: [],
        durationAmount: 1, durationUnit: "minute", rangeFt: 0, areaShape: "", areaFt: 0, saveDc: 99, saveAttr: "agility", saveHalf: true, areaLasts: false, areaAt: "",
        areaFires: "", targetWho: "enemy", targetCount: "one", targetN: 1, targets: "others", effects: [{ name: "Prone", on: "target" }] };
      const fields = {
        ...basics, damage: "1d8", attack: "+1", rangeFt: 5, hands: 1, slots: ["main hand"], durability: 90, defense: "1d4", capacity: 3,
        effects: [{ from: "Prone", effect, whenUnequipped: "ends" }],
        actions: [{ from: "", action: slash, effects: [{ from: "Prone", effect: prone }] }],
      };
      const made = await t.call(`/worlds/${t.w}/items`, t.loren, { method: "POST", json: { fields } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const i = made.body as Item;
      assert.equal(i.card, "Deals 1d8 damage (+1 to hit) within reach. While equipped: Knocked flat. Actions: Sweep.");
      assert.deepEqual([i.fields.defense, i.fields.capacity], ["", null], "armour's and a container's fields don't fit a weapon");
      const kept = i.fields.effects![0]!.effect;
      assert.deepEqual([kept.name, kept.saveAttr, kept.duration], ["Knocked flat", prone.saveAttr, { n: 2, unit: (prone.duration as { unit: string }).unit }], "a copy can change how long, never which save or the unit");

      const changed = await t.call(`/worlds/${t.w}/items/${i.id}`, t.loren, { method: "PATCH", json: { fields: { damage: "2d6" } }, ifMatch: i.revision });
      assert.equal(changed.status, 200, JSON.stringify(changed.body));
      assert.match(changed.body.card, /^Deals 2d6 damage/);
      assert.equal(changed.body.fields.effects[0].effect.name, "Knocked flat", "untouched copies stay");
    } finally { await t.app.close(); }
  });

  test(`${where}: bad dice and copies of effects that aren't there are refused, saying which`, async () => {
    const t = await world();
    try {
      const bad = await t.call(`/worlds/${t.w}/items`, t.loren, { method: "POST", json: { fields: { ...basics, damage: "lots", attack: "much" } } });
      assert.equal(bad.status, 400);
      assert.match(bad.body.message, /The damage "lots" isn't dice/);
      assert.match(bad.body.message, /The to-hit "much" isn't a number or dice/);
      const ghost = await t.call(`/worlds/${t.w}/items`, t.loren, { method: "POST", json: { fields: { ...basics, effects: [{ from: "Ghostly", effect: { ...t.prone.fields, name: "Ghostly" }, whenUnequipped: "runs" }] } } });
      assert.equal(ghost.status, 400);
      assert.match(ghost.body.message, /there's no effect called "Ghostly" here/);
      const plain = await t.call(`/worlds/${t.w}/items`, t.loren, { method: "POST", json: { fields: basics } });
      assert.equal(plain.status, 201);
      assert.deepEqual([plain.body.fields.durability, plain.body.card], [100, ""]);
    } finally { await t.app.close(); }
  });
}
