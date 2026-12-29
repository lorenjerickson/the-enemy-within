import { test } from "node:test";
import assert from "node:assert/strict";
import { start } from "./drawing.ts";
import { NEW_CREATURE } from "@wanderlust/contracts";
import { TURN_OF_THE_CENTURY } from "@wanderlust/domain";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { Outbox } from "../src/mail/mailer.ts";
import { theSystem } from "../src/system.ts";
import { setUp } from "./helpers.ts";
import { memoryObjects } from "@wanderlust/services";

test("W1: the system the API runs is Turn of the Century, the id worlds made before W1 were given", () => {
  assert.equal(theSystem.id, TURN_OF_THE_CENTURY);
});

for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`W1 ${where}: a world is created on a shared system and World home says what's missing`, async () => {
    const s = await stores();
    const objects = memoryObjects();
    const t = await setUp([], new Outbox(), s.repos, undefined, undefined, objects);
    try {
      const loren = await t.token("email|loren", "loren@example.test");
      await t.call("/me", loren);

      const systems = await t.call("/systems", loren);
      assert.equal(systems.status, 200);
      assert.deepEqual(systems.body.map((x: { id: string; name: string }) => [x.id, x.name]), [[TURN_OF_THE_CENTURY, "Turn of the Century"]]);
      assert.ok(systems.body[0].line.length > 0, "each system has its line");

      const made = await t.call("/worlds", loren, { method: "POST", json: { name: "The Lumen Coast", systemId: TURN_OF_THE_CENTURY } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      assert.equal(made.body.systemId, TURN_OF_THE_CENTURY, "the created world records its system");
      assert.equal((await t.call("/worlds", loren, { method: "POST", json: { name: "Nowhere", systemId: "no-such-system" } })).status, 400, "only a shared system");
      assert.equal((await t.call("/worlds", loren, { method: "POST", json: { name: "Unnamed system" } })).body.systemId, TURN_OF_THE_CENTURY, "naming none: Turn of the Century");
      assert.equal((await t.call("/me", loren)).body.worlds.find((w: { id: string }) => w.id === made.body.id).systemId, TURN_OF_THE_CENTURY);

      const at = `/worlds/${made.body.id}`;
      const home = await t.call(`${at}/home`, loren);
      assert.equal(home.status, 200, JSON.stringify(home.body));
      assert.deepEqual(home.body.system, { id: TURN_OF_THE_CENTURY, name: "Turn of the Century" });
      // V3b: what the GM chooses from comes from the world's system: Turn of the Century's, the same as the code's.
      const lists = await t.call(`${at}/home/lists`, loren);
      assert.equal(lists.status, 200, JSON.stringify(lists.body));
      assert.deepEqual([lists.body.damageTypes.length, lists.body.durations], [13, ["minute", "hour", "day", "turn", "round", "short rest", "long rest"]]);
      assert.deepEqual(lists.body.modifierTargets.map((g: [string]) => g[0]), ["Attributes", "Skills", "Combat", "Rolls", "Movement"]);
      // V4a: the map's scale step asks for one token's space, from the world's system (Turn of the Century: 5 ft).
      assert.deepEqual(lists.body.measurement, { measures: "imperial", unit: "ft", weightUnit: "lb", tokenSpace: 5 });
      assert.deepEqual(home.body.facts, { hasSystem: true, ownSystem: false, locations: 0, locationsWithoutMap: 0, locationsLit: 0, charactersAndCreatures: 0, characterCreation: 0, items: 0, discoveries: 0 });
      assert.deepEqual(home.body.missing, ["location", "inhabitants", "characterCreation"], "a new world: no locations yet, first");

      const ward = (await t.call(`${at}/locations`, loren, { method: "POST", json: { fields: { name: "Harbour Ward", description: "", parent: null } } })).body;
      let h = (await t.call(`${at}/home`, loren)).body;
      assert.deepEqual([h.facts.locations, h.facts.locationsWithoutMap, h.missing[0]], [1, 1, "map"], "a location with no map: the map is missing");
      assert.deepEqual(h.unmapped, { id: ward.id, name: "Harbour Ward", level: null }, "World home can name the location and open it");

      // W2: a level with no map image, or a map with no scale, isn't the location's map yet.
      const street = (await t.call(`${at}/levels`, loren, { method: "POST", json: { fields: { name: "Street level", location: ward.id }, place: null } })).body;
      assert.equal((await t.call(`${at}/home`, loren)).body.missing[0], "map", "a level without a map image isn't a map");
      const ticket = (await t.call(`${at}/media/uploads`, loren, { method: "POST", json: { name: "Harbour", contentType: "image/png", bytes: 4, use: "map" } })).body;
      objects.upload(ticket.url, new Uint8Array(4), "image/png");
      const image = (await t.call(`${at}/media`, loren, { method: "POST", json: { assetId: ticket.assetId } })).body;
      const withMap = (await t.call(`${at}/levels/${street.id}`, loren, { method: "PATCH", ifMatch: street.revision, json: { fields: { map: image.id } } })).body;
      assert.equal(withMap.fields?.map, image.id, JSON.stringify(withMap));
      const unscaled = (await t.call(`${at}/home`, loren)).body;
      assert.deepEqual([unscaled.missing[0], unscaled.unmapped?.level], ["map", street.id], "a map with no scale isn't measured yet, and World home opens its scale step");
      await t.call(`${at}/levels/${street.id}`, loren, { method: "PATCH", ifMatch: withMap.revision, json: { fields: { pixelsPerFoot: 14 } } });
      h = (await t.call(`${at}/home`, loren)).body;
      assert.deepEqual([h.facts.locationsWithoutMap, h.facts.locationsLit, h.missing[0]], [0, 0, "lighting"], "mapped and measured: lighting comes next");
      assert.deepEqual(h.unlit, { id: ward.id, name: "Harbour Ward", level: street.id }, "World home names the map and opens its level");

      await t.call(`${at}/lights`, loren, { method: "POST", json: { fields: { level: street.id, at: { x: 10, y: 10 } } } });
      const rat = (await t.call(`${at}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Dock rat" } } })).body;
      await t.call(`${at}/professions`, loren, { method: "POST", json: { fields: { name: "Law Enforcement", description: "" }, firstRank: "Beat Cop" } });
      h = (await t.call(`${at}/home`, loren)).body;
      assert.deepEqual([h.facts.locationsWithoutMap, h.facts.locationsLit, h.facts.charactersAndCreatures, h.facts.characterCreation], [0, 1, 1, 1]);
      // C1a: the world's own characters count with its creatures.
      await t.call(`${at}/characters`, loren, { method: "POST", json: { fields: { name: "Old Whiskers", creature: rat.id, rank: null, own: {} } } });
      assert.equal((await t.call(`${at}/home`, loren)).body.facts.charactersAndCreatures, 2);
      assert.deepEqual(h.missing, [], "nothing a first campaign needs is missing");
      assert.deepEqual([h.unmapped, h.unlit], [null, null]);

      assert.equal((await t.call(`${at}/home`, await t.token("email|someone", "someone@example.test"))).status, 403, "only the world's GM");
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}

test("World home says when the world is on a system of the designer's own, and then asks only for a place", async () => {
  const s = await start();
  try {
    const w = (await s.t.call("/worlds", s.gm, { method: "POST", json: { name: "Faerun", systemId: s.sys.id } })).body, home = (await s.t.call(`/worlds/${w.id}/home`, s.gm)).body;
    assert.deepEqual([home.facts.ownSystem, home.system.name, home.missing], [true, "From nothing", ["location"]]);
  } finally { await s.t.app.close(); }
});
