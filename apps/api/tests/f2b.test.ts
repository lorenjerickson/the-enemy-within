/**
 * F2b's API: actions in a world and a campaign, each read back as its card; bad dice and effects that aren't there
 * refused. The same journeys run in memory and, end to end, on a fresh PostgreSQL database.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Action, ActionFields } from "@wanderlust/contracts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

type Stores = () => Promise<{ repos?: Parameters<typeof setUp>[2]; drop: () => Promise<void> }>;
const inMemory: Stores = async () => ({ drop: async () => {} });
const onPostgres: Stores = async () => {
  const db = await freshDatabase();
  return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() };
};

const bolt: ActionFields = {
  name: "Fire bolt", description: "A mote of flame.", kind: "action", seconds: 2, roll: "normal",
  attack: "+4", damage: "1d10", damageType: "fire", boosts: [], rollGrants: [], durationAmount: 1, durationUnit: "minute",
  rangeFt: 120, areaShape: "", areaFt: 0, saveDc: 99, saveAttr: "agility", saveHalf: true, areaLasts: false, areaAt: "",
  areaFires: "", targetWho: "enemy", targetCount: "one", targetN: 1, targets: "others", effects: [{ name: "Prone", on: "target" }],
};

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  async function world() {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    const t = { ...t0, app: { close: async () => { await t0.app.close(); await s.drop(); } } };
    const loren = await t.token("email|loren", "loren@example.test");
    await t.call("/me", loren);
    const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
    await t.call(`/worlds/${w}/effects`, loren); // the starter library (Prone among it)
    return { ...t, loren, w };
  }

  test(`${where}: an action is read back as its card, changed in a campaign and reverted`, async () => {
    const t = await world();
    try {
      const made = await t.call(`/worlds/${t.w}/actions`, t.loren, { method: "POST", json: { fields: bolt } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const a = made.body as Action;
      assert.match(a.card, /^On a successful attack roll \(\+4\), strikes one enemy within 120 feet for 1d10 fire damage\. A hit also applies Prone to the target/);
      assert.equal(a.origin, "world");
      assert.deepEqual(((await t.call(`/worlds/${t.w}/actions`, t.loren)).body as Action[]).map((x) => x.fields.name), ["Fire bolt"]);
      await t.call(`/worlds/${t.w}/versions`, t.loren, { method: "POST", json: {} });
      const c = (await t.call(`/worlds/${t.w}/campaigns`, t.loren, { method: "POST", json: { name: "C" } })).body.id as string;
      const base = `/worlds/${t.w}/campaigns/${c}/actions/${a.id}`;
      const seen = (await t.call(base, t.loren)).body as Action;
      const changed = await t.call(base, t.loren, { method: "PATCH", json: { fields: { damage: "2d10" } }, ifMatch: seen.revision });
      assert.equal(changed.status, 200, JSON.stringify(changed.body));
      assert.deepEqual([changed.body.fields.damage, changed.body.origin], ["2d10", "changed-here"]);
      assert.match(changed.body.card, /for 2d10 fire damage/);
      const back = await t.call(`${base}/overlay`, t.loren, { method: "DELETE", ifMatch: changed.body.revision });
      assert.deepEqual([back.body.fields.damage, back.body.origin], ["1d10", "world"]);
    } finally { await t.app.close(); }
  });

  test(`${where}: dice that aren't dice and effects that aren't there are refused, saying which`, async () => {
    const t = await world();
    try {
      const post = (f: Partial<ActionFields>) => t.call(`/worlds/${t.w}/actions`, t.loren, { method: "POST", json: { fields: { ...bolt, ...f } } });
      const dice = await post({ damage: "lots" });
      assert.equal(dice.status, 400);
      assert.match(dice.body.message, /The damage "lots" isn't dice/);
      const missing = await post({ effects: [{ name: "Nowhere", on: "target" }] });
      assert.equal(missing.status, 400);
      assert.match(missing.body.message, /There's no effect called "Nowhere" here/);
      const made = (await post({})).body as Action;
      const bad = await t.call(`/worlds/${t.w}/actions/${made.id}`, t.loren, { method: "PATCH", json: { fields: { attack: "plenty" } }, ifMatch: made.revision });
      assert.equal(bad.status, 400);
      assert.match(bad.body.message, /The bonus to hit "plenty" isn't a number/);
    } finally { await t.app.close(); }
  });
}
