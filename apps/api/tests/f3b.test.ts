/**
 * F3b's API: a character's gear: its creature's equipment until it has its own; its own checked on save (refused
 * naming the problem); what it wears is what it can do with. In memory and on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEW_CREATURE, type Character } from "@wanderlust/contracts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

type Stores = () => Promise<{ repos?: Parameters<typeof setUp>[2]; drop: () => Promise<void> }>;
const inMemory: Stores = async () => ({ drop: async () => {} });
const onPostgres: Stores = async () => {
  const db = await freshDatabase();
  return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() };
};
const itemOf = (name: string, more: Record<string, unknown>) => ({ fields: { name, type: "tool", description: "", image: null, value: 1, rarity: "mundane", quality: "common", ...more } });

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  test(`${where}: a character's gear is the creature's until it's its own, checked when saved`, async () => {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    try {
      const loren = await t0.token("email|loren", "loren@example.test");
      await t0.call("/me", loren);
      const w = `/worlds/${(await t0.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id}`;
      await t0.call(`${w}/versions`, loren, { method: "POST", json: {} });
      const c = `${w}/campaigns/${(await t0.call(`${w}/campaigns`, loren, { method: "POST", json: { name: "Undercity" } })).body.id}`;
      const add = async (name: string, more: Record<string, unknown>) => { const r = await t0.call(`${c}/items`, loren, { method: "POST", json: itemOf(name, more) }); assert.ok(r.body.id, JSON.stringify(r.body)); return r.body.id as string; };
      const pack = await add("Backpack", { type: "container", capacity: 1, slots: ["back"] });
      const arrows = await add("Arrow", { stackable: true, maxStack: 20 });
      const bow = await add("Longbow", { type: "weapon", damage: "1d8", slots: ["main hand"], hands: 2 });
      const club = await add("Club", { type: "weapon", damage: "1d6", slots: ["main hand", "off hand"], hands: 1 });
      const scout = (await t0.call(`${c}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Scout", equipment: { back: pack, "main hand": null, "off hand": null } } } })).body;
      assert.ok(scout.id, JSON.stringify(scout));

      const made = (await t0.call(`${c}/characters`, loren, { method: "POST", json: { fields: { name: "Wren", creature: scout.id, rank: null } } })).body as Character;
      assert.deepEqual(made.gear, { back: { item: pack, count: 1, contents: [] }, "main hand": null, "off hand": null });

      const gear = { back: { item: pack, count: 1, contents: [{ item: arrows, count: 20, contents: [] }] }, "main hand": { item: bow, count: 1, contents: [] }, "off hand": null };
      const saved = await t0.call(`${c}/characters/${made.id}`, loren, { method: "PATCH", ifMatch: made.revision, json: { fields: { own: { gear } } } });
      assert.equal(saved.status, 200, JSON.stringify(saved.body));
      assert.deepEqual([saved.body.gear, saved.body.fields.own.gear, saved.body.sheet.equipment["main hand"]], [gear, gear, bow]);

      const full = { ...gear, back: { ...gear.back, contents: [...gear.back.contents, { item: arrows, count: 1, contents: [] }] }, "off hand": { item: club, count: 1, contents: [] } };
      const refused = await t0.call(`${c}/characters/${made.id}`, loren, { method: "PATCH", ifMatch: saved.body.revision, json: { fields: { own: { gear: full } } } });
      assert.deepEqual([refused.status, refused.body.message], [400, "The Backpack is full. The Longbow takes both hands."]);

      const back = await t0.call(`${c}/characters/${made.id}`, loren, { method: "PATCH", ifMatch: saved.body.revision, json: { fields: { own: { gear: null } } } });
      assert.deepEqual([back.status, back.body.gear["main hand"], back.body.fields.own.gear], [200, null, undefined]);
    } finally {
      await t0.app.close();
      await s.drop();
    }
  });
}
