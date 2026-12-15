/**
 * F4a's API: locations as a tree and their levels bottom to top, in a world and in a campaign; a level's look and its
 * scale; loops, missing references and removing a location that isn't empty are refused. In memory and on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Level, Location } from "@wanderlust/contracts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

type Stores = () => Promise<{ repos?: Parameters<typeof setUp>[2]; drop: () => Promise<void> }>;
const inMemory: Stores = async () => ({ drop: async () => {} });
const onPostgres: Stores = async () => {
  const db = await freshDatabase();
  return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() };
};

const place = (name: string, parent: string | null = null) => ({ fields: { name, description: "", parent } });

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

  test(`${where}: locations inside locations; levels go above and below; a level's scale and look change; loops and removing a busy location are refused`, async () => {
    const t = await world();
    try {
      const town = (await t.call(`${t.at}/locations`, t.loren, { method: "POST", json: place("Altdorf") })).body as Location;
      const made = await t.call(`${t.at}/locations`, t.loren, { method: "POST", json: place("The Sleeping Dog", town.id) });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const inn = made.body as Location;
      const level = (name: string, p: { next: string; side: "above" | "below" } | null = null) =>
        t.call(`${t.at}/levels`, t.loren, { method: "POST", json: { fields: { name, location: inn.id }, place: p } });
      const ground = (await level("Ground floor")).body as Level;
      assert.deepEqual([ground.fields.position, ground.fields.perspective, ground.fields.pixelsPerFoot, ground.mapUrl], [0, "overhead", null, null]);
      await level("Upstairs");
      await level("Cellar", { next: ground.id, side: "below" });
      await level("Mezzanine", { next: ground.id, side: "above" });
      const levels = ((await t.call(`${t.at}/locations/${inn.id}`, t.loren)).body as Location).levels.map((l) => l.name);
      assert.deepEqual(levels, ["Cellar", "Ground floor", "Mezzanine", "Upstairs"]);

      const now = (await t.call(`${t.at}/levels/${ground.id}`, t.loren)).body as Level;
      const scaled = await t.call(`${t.at}/levels/${ground.id}`, t.loren, { method: "PATCH", ifMatch: now.revision, json: { fields: { pixelsPerFoot: 14, perspective: "portrait", name: "Taproom" } } });
      assert.equal(scaled.status, 200, JSON.stringify(scaled.body));
      assert.deepEqual([scaled.body.fields.pixelsPerFoot, scaled.body.fields.perspective, scaled.body.fields.name, scaled.body.fields.position], [14, "portrait", "Taproom", 1]);
      const noMap = await t.call(`${t.at}/levels/${ground.id}`, t.loren, { method: "PATCH", ifMatch: scaled.body.revision, json: { fields: { map: inn.id } } });
      assert.deepEqual([noMap.status, noMap.body.message], [400, "The map isn't an image in the world's media."]);

      const loop = await t.call(`${t.at}/locations/${town.id}`, t.loren, { method: "PATCH", ifMatch: town.revision, json: { fields: { parent: inn.id } } });
      assert.deepEqual([loop.status, loop.body.message], [400, "A location can't be inside itself or a location inside it."]);
      const busy = await t.call(`${t.at}/locations/${inn.id}`, t.loren, { method: "DELETE", ifMatch: inn.revision });
      assert.deepEqual([busy.status, busy.body.message], [400, "The Sleeping Dog still has levels (Cellar, Taproom, Mezzanine, Upstairs): remove them first."]);
      const parent = await t.call(`${t.at}/locations/${town.id}`, t.loren, { method: "DELETE", ifMatch: town.revision });
      assert.deepEqual([parent.status, parent.body.message], [400, "Altdorf still has locations inside it (The Sleeping Dog): move or remove them first."]);
      const top = await t.call(`${t.at}/locations/${inn.id}`, t.loren, { method: "PATCH", ifMatch: inn.revision, json: { fields: { parent: null } } });
      assert.deepEqual([top.status, top.body.fields.parent], [200, null]);
      assert.equal((await t.call(`${t.at}/locations/${town.id}`, t.loren, { method: "DELETE", ifMatch: town.revision })).status, 204);
    } finally {
      await t.app.close();
    }
  });

  test(`${where}: a campaign's own level in a world location; a world level's scale changed there, then back; a run reads them`, async () => {
    const t = await world();
    try {
      const inn = (await t.call(`${t.at}/locations`, t.loren, { method: "POST", json: place("The Sleeping Dog") })).body as Location;
      const ground = (await t.call(`${t.at}/levels`, t.loren, { method: "POST", json: { fields: { name: "Ground floor", location: inn.id }, place: null } })).body as Level;
      await t.call(`${t.at}/versions`, t.loren, { method: "POST", json: {} });
      const c = (await t.call(`${t.at}/campaigns`, t.loren, { method: "POST", json: { name: "C" } })).body.id as string;
      const at = `${t.at}/campaigns/${c}`;

      const attic = await t.call(`${at}/levels`, t.loren, { method: "POST", json: { fields: { name: "Attic", location: inn.id }, place: { next: ground.id, side: "above" } } });
      assert.equal(attic.status, 201, JSON.stringify(attic.body));
      assert.deepEqual([attic.body.origin, attic.body.fields.position], ["campaign", 1]);
      assert.deepEqual(((await t.call(`${t.at}/locations/${inn.id}`, t.loren)).body as Location).levels.map((l) => l.name), ["Ground floor"]);
      assert.deepEqual(((await t.call(`${at}/locations/${inn.id}`, t.loren)).body as Location).levels.map((l) => l.name), ["Ground floor", "Attic"]);

      const here = (await t.call(`${at}/levels/${ground.id}`, t.loren)).body as Level;
      const changed = await t.call(`${at}/levels/${ground.id}`, t.loren, { method: "PATCH", ifMatch: here.revision, json: { fields: { pixelsPerFoot: 20 } } });
      assert.deepEqual([changed.status, changed.body.fields.pixelsPerFoot, changed.body.origin], [200, 20, "changed-here"]);
      const back = await t.call(`${at}/levels/${ground.id}/overlay`, t.loren, { method: "DELETE", ifMatch: changed.body.revision });
      assert.deepEqual([back.status, back.body.fields.pixelsPerFoot, back.body.origin], [200, null, "world"]);

      await t.call(`${at}/versions`, t.loren, { method: "POST", json: {} });
      const r = await t.call(`${at}/runs`, t.loren, { method: "POST", json: { name: "Session 1" } });
      assert.equal(r.status, 201, JSON.stringify(r.body));
      const inRun = await t.call(`${at}/runs/${r.body.id}/levels`, t.loren);
      assert.deepEqual([inRun.status, (inRun.body as Level[]).map((l) => l.fields.name)], [200, ["Ground floor", "Attic"]]);
      const write = await t.call(`${at}/runs/${r.body.id}/locations`, t.loren, { method: "POST", json: place("Stables") });
      assert.notEqual(write.status, 201);
    } finally {
      await t.app.close();
    }
  });
}
