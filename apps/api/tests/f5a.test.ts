/**
 * F5a's API: discoveries in a world, a campaign and a run; attached to things, named back; a spot on a level (one,
 * only where it was made); a world's discovery can't be changed in a campaign or a run; a run's own are events.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Discovery, Level, Location } from "@wanderlust/contracts";
import { Outbox } from "../src/mail/mailer.ts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`F5a ${where}: a skeleton's ring, a spot on the floor, the campaign's own clue and a run's; the world's stay the world's`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      await t.call("/me", loren);
      const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
      const at = `/worlds/${w}`;
      const place = (await t.call(`${at}/locations`, loren, { method: "POST", json: { fields: { name: "The crypt", description: "", parent: null } } })).body as Location;
      const floor = (await t.call(`${at}/levels`, loren, { method: "POST", json: { fields: { name: "Crypt floor", location: place.id }, place: null } })).body as Level;
      const ring = (await t.call(`${at}/items`, loren, { method: "POST", json: { fields: { name: "Golden ring", type: "utility", description: "", image: null, value: 50, rarity: "uncommon", quality: "fine" } } })).body;
      assert.ok(ring.id, JSON.stringify(ring));
      const { NEW_CREATURE } = await import("@wanderlust/contracts");
      const skeleton = (await t.call(`${at}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Skeleton" } } })).body;

      const make = (scope: string, fields: Record<string, unknown>) => t.call(`${scope}/discoveries`, loren, { method: "POST", json: { fields } });
      const made = await make(at, { name: "A ring on its finger", text: "A golden ring glints.", gmText: "Cursed.", on: [{ kind: "creature", id: skeleton.id }, { kind: "item", id: ring.id }] });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const d = made.body as Discovery;
      assert.deepEqual([d.origin, d.fields.gmText, d.on.map((o) => `${o.kind} ${o.name}`), d.spot], ["world", "Cursed.", ["creature Skeleton", "item Golden ring"], null]);
      assert.equal((await make(at, { name: "a ring on its finger" })).status, 400, "the name's taken");
      assert.equal((await make(at, { name: "Nothing", on: [{ kind: "item", id: skeleton.id }] })).status, 400, "a creature isn't an item");
      const onRing = (await t.call(`${at}/discoveries?on=${ring.id}`, loren)).body as Discovery[];
      assert.deepEqual(onRing.map((x) => x.fields.name), ["A ring on its finger"]);
      const things = (await t.call(`${at}/discoveries/attachable?kind=item`, loren)).body as { name: string }[];
      assert.deepEqual(things.map((x) => x.name), ["Golden ring"]);

      const spot = await t.call(`${at}/discovery-spots`, loren, { method: "POST", json: { fields: { level: floor.id, at: { x: 12, y: 8 }, discovery: d.id } } });
      assert.deepEqual([spot.status, spot.body.of], [201, "A ring on its finger"], JSON.stringify(spot.body));
      const twice = await t.call(`${at}/discovery-spots`, loren, { method: "POST", json: { fields: { level: floor.id, at: { x: 1, y: 1 }, discovery: d.id } } });
      assert.deepEqual([twice.status, twice.body.message], [400, "A ring on its finger already has a spot on a map: move that one."]);
      const placed = (await t.call(`${at}/discoveries/${d.id}`, loren)).body as Discovery;
      assert.deepEqual(placed.spot && [placed.spot.levelName], ["Crypt floor"]);
      const changed = await t.call(`${at}/discoveries/${d.id}`, loren, { method: "PATCH", ifMatch: placed.revision, json: { fields: { on: [{ kind: "item", id: ring.id }], gmText: "Cursed, and it whispers." } } });
      assert.equal(changed.status, 200, JSON.stringify(changed.body));
      assert.deepEqual([changed.status, (changed.body as Discovery).on.length, (changed.body as Discovery).fields.gmText], [200, 1, "Cursed, and it whispers."], JSON.stringify(changed.body));
      await t.call(`${at}/versions`, loren, { method: "POST", json: {} });

      const c = (await t.call(`${at}/campaigns`, loren, { method: "POST", json: { name: "Shadows" } })).body.id as string;
      const ca = `${at}/campaigns/${c}`;
      const inherited = (await t.call(`${ca}/discoveries/${d.id}`, loren)).body as Discovery;
      const refused = await t.call(`${ca}/discoveries/${d.id}`, loren, { method: "PATCH", ifMatch: inherited.revision, json: { fields: { text: "Changed" } } });
      assert.deepEqual([refused.status, refused.body.message], [400, "That discovery is the world's: a campaign can't change it, but it can add its own that links to it."]);
      const clue = await make(ca, { name: "It was stolen", text: "The ring was taken from the duke.", on: [{ kind: "discovery", id: d.id }] });
      assert.deepEqual([clue.status, clue.body.origin, clue.body.on[0]?.name], [201, "campaign", "A ring on its finger"], JSON.stringify(clue.body));
      const placeWorlds = await t.call(`${ca}/discovery-spots`, loren, { method: "POST", json: { fields: { level: floor.id, at: { x: 1, y: 1 }, discovery: d.id } } });
      assert.equal(placeWorlds.status, 400, "a campaign can't place the world's discovery");
      await t.call(`${ca}/versions`, loren, { method: "POST", json: {} });

      const run = (await t.call(`${ca}/runs`, loren, { method: "POST", json: { name: "Night one" } })).body.id as string;
      const ra = `${ca}/runs/${run}`;
      assert.deepEqual(((await t.call(`${ra}/discoveries`, loren)).body as Discovery[]).map((x) => x.fields.name), ["A ring on its finger", "It was stolen"]);
      const own = await make(ra, { name: "The duke's seal", text: "A seal inside the band.", gmText: "Proof.", on: [{ kind: "item", id: ring.id }] });
      assert.deepEqual([own.status, own.body.origin, own.body.fields.gmText], [201, "run", "Proof."], JSON.stringify(own.body));
      const renamed = await t.call(`${ra}/discoveries/${own.body.id}`, loren, { method: "PATCH", ifMatch: own.body.revision, json: { fields: { name: "The duke's crest" } } });
      assert.deepEqual([renamed.status, renamed.body.fields.name, renamed.body.fields.gmText], [200, "The duke's crest", "Proof."], JSON.stringify(renamed.body));
      assert.equal((await t.call(`${ra}/discoveries/${d.id}`, loren, { method: "PATCH", ifMatch: 0, json: { fields: { text: "x" } } })).status, 400, "a run can't change the world's");
      assert.equal((await t.call(`${ca}/discoveries`, loren)).body.length, 2, "the run's own is the run's only");
      assert.equal((await t.call(`${ra}/discoveries/${own.body.id}`, loren, { method: "DELETE" })).status, 204);
      const log = (await t.call(ra, loren)).body.log as { what: { type: string; how?: string; name?: string } }[];
      assert.deepEqual(log.filter((e) => e.what.type === "discovery").map((e) => `${e.what.how} ${e.what.name}`), ["removed The duke's crest", "changed The duke's crest", "made The duke's seal"]);

      assert.equal((await t.call(`${at}/discoveries/${d.id}`, loren, { method: "DELETE", ifMatch: (changed.body as Discovery).revision })).status, 204);
      assert.equal((await t.call(`${at}/levels/${floor.id}/discovery-spots`, loren)).body.length, 0, "its spot went with it");
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
