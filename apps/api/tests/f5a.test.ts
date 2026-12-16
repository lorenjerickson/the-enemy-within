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

/** F5c: what a discovery gives (grants), each to its recipients; an assertion's `[[names]]` and veracity; an item's secret effects. */
for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`F5c ${where}: the ring is given, the skeleton's tale told, the crypt known, the duke's errand assigned`, async () => {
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
      const { NEW_CREATURE } = await import("@wanderlust/contracts");
      const skeleton = (await t.call(`${at}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Skeleton" } } })).body;
      const errand = (await t.call(`${at}/objectives`, loren, { method: "POST", json: { fields: { name: "Return the ring" } } })).body;
      const grants = [
        { kind: "item", item: ring.id, quantity: 1, to: "revealer" },
        { kind: "modifier", target: "skill:Investigation", value: "+2", lasts: { amount: 2, unit: "weeks" }, to: "learners" },
        { kind: "knowledge", place: { kind: "level", id: floor.id }, area: { a: { x: 0, y: 0 }, b: { x: 10, y: 10 } }, to: "learners" },
        { kind: "assertion", subject: { kind: "creature", id: skeleton.id }, statement: "The [[Skeleton]] was the duke's guard, and the [[golden ring]] his.", holder: "The innkeeper", veracity: "falsehood", to: "learners" },
        { kind: "objective", objective: errand.id, to: "party" },
      ];
      const made = await t.call(`${at}/discoveries`, loren, { method: "POST", json: { fields: { name: "A ring on its finger", grants } } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const d = made.body as Discovery;
      assert.deepEqual(d.fields.grants, grants);
      assert.deepEqual([d.names[ring.id], d.names[skeleton.id], d.names[floor.id], d.names[errand.id]], ["Golden ring", "Skeleton", "Crypt floor", "Return the ring"]);
      const unknown = await t.call(`${at}/discoveries`, loren, { method: "POST", json: { fields: { name: "Nonsense", grants: [{ ...grants[3], statement: "The [[Lich]] did it." }] } } });
      assert.deepEqual([unknown.status, unknown.body.message], [400, "Nothing here is called Lich: check the name in [[Lich]]."]);
      const reordered = await t.call(`${at}/discoveries/${d.id}`, loren, { method: "PATCH", ifMatch: d.revision, json: { fields: { grants: [grants[3], grants[0]] } } });
      assert.deepEqual([reordered.status, reordered.body.fields.grants], [200, [grants[3], grants[0]]], JSON.stringify(reordered.body));

      const completing = await t.call(`${at}/objectives/${errand.id}`, loren, { method: "PATCH", ifMatch: errand.revision, json: { fields: { completedBy: [d.id] } } });
      assert.equal(completing.status, 200, JSON.stringify(completing.body));
      assert.deepEqual(((await t.call(`${at}/discoveries/${d.id}`, loren)).body as Discovery).completes.map((c) => c.name), ["Return the ring"]);

      const secret = await t.call(`${at}/items/${ring.id}`, loren, { method: "PATCH", ifMatch: ring.revision, json: { fields: { effectsRevealedBy: d.id } } });
      assert.deepEqual([secret.status, secret.body.fields.effectsRevealedBy, secret.body.fields.image], [200, d.id, null], JSON.stringify(secret.body));
      const open = await t.call(`${at}/items/${ring.id}`, loren, { method: "PATCH", ifMatch: secret.body.revision, json: { fields: { effectsRevealedBy: null } } });
      assert.deepEqual([open.status, "effectsRevealedBy" in open.body.fields], [200, false], "no longer secret");
      const bad = await t.call(`${at}/items/${ring.id}`, loren, { method: "PATCH", ifMatch: open.body.revision, json: { fields: { effectsRevealedBy: skeleton.id } } });
      assert.deepEqual([bad.status, bad.body.message], [400, "There's no such discovery here to reveal its effects."]);
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}

/** F5d: the ways a discovery is revealed; checks as bands at a thing; overlapping ranges refused; a trigger's reveal step. */
for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`F5d ${where}: the skeleton's ring behind Investigation bands; holding it reveals more; a trigger reveals one`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      await t.call("/me", loren);
      const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
      const at = `/worlds/${w}`;
      const { NEW_CREATURE } = await import("@wanderlust/contracts");
      const skeleton = (await t.call(`${at}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Skeleton" } } })).body;
      const ring = (await t.call(`${at}/items`, loren, { method: "POST", json: { fields: { name: "Golden ring", type: "utility", description: "", image: null, value: 50, rarity: "uncommon", quality: "fine" } } })).body;
      const band = (name: string, from: number, to: number | null) =>
        t.call(`${at}/discoveries`, loren, { method: "POST", json: { fields: { name, on: [{ kind: "creature", id: skeleton.id }], paths: [{ kind: "encounter", who: { kind: "creature", id: skeleton.id }, check: { roll: "skill:Investigation", from, to } }] } } });
      const low = await band("Just bones", 1, 11);
      assert.equal(low.status, 201, JSON.stringify(low.body));
      const high = await band("A ring on its finger", 12, null);
      assert.equal(high.status, 201, JSON.stringify(high.body));
      const clash = await band("A second look", 10, 14);
      assert.equal(clash.status, 400);
      assert.match(clash.body.message, /^10 to 14 overlaps (Just bones's 1 to 11|A ring on its finger's 12 and up) on the same check: a total can reveal only one discovery\.$/);
      const checks = (await t.call(`${at}/discoveries/checks?at=${skeleton.id}`, loren)).body;
      assert.deepEqual(checks.map((c: { roll: string; bands: { from: number; to: number | null; discovery: { name: string } }[] }) => [c.roll, c.bands.map((b) => [b.from, b.to, b.discovery.name])]),
        [["skill:Investigation", [[1, 11, "Just bones"], [12, null, "A ring on its finger"]]]]);
      const held = await t.call(`${at}/discoveries`, loren, { method: "POST", json: { fields: { name: "The duke's crest", paths: [{ kind: "possession", item: ring.id, check: null }] } } });
      assert.equal(held.status, 201, JSON.stringify(held.body));
      assert.deepEqual([(held.body as Discovery).fields.paths, (held.body as Discovery).names[ring.id]], [[{ kind: "possession", item: ring.id, check: null }], "Golden ring"]);

      const place = (await t.call(`${at}/locations`, loren, { method: "POST", json: { fields: { name: "The crypt", description: "", parent: null } } })).body as Location;
      const floor = (await t.call(`${at}/levels`, loren, { method: "POST", json: { fields: { name: "Crypt floor", location: place.id }, place: null } })).body as Level;
      const trig = await t.call(`${at}/triggers`, loren, { method: "POST", json: { fields: { level: floor.id, name: "Crypt door", shape: { kind: "thing", at: { x: 2, y: 2 } }, fires: ["interact"], steps: [{ do: "reveal", target: held.body.id }] } } });
      assert.equal(trig.status, 201, JSON.stringify(trig.body));
      assert.deepEqual(((await t.call(`${at}/discoveries/${held.body.id}`, loren)).body as Discovery).triggers.map((x) => x.name), ["Crypt door"]);
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
