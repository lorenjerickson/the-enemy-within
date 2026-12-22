import { test } from "node:test";
import assert from "node:assert/strict";
import { NEW_CREATURE } from "@wanderlust/contracts";
import { TURN_OF_THE_CENTURY } from "@wanderlust/domain";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { Outbox } from "../src/mail/mailer.ts";
import { theSystem } from "../src/system.ts";
import { setUp } from "./helpers.ts";

test("W1: the system the API runs is Turn of the Century, the id worlds made before W1 were given", () => {
  assert.equal(theSystem.id, TURN_OF_THE_CENTURY);
});

for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`W1 ${where}: a world is created on a shared system and World home says what's missing`, async () => {
    const s = await stores();
    const t = await setUp([], new Outbox(), s.repos);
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
      assert.deepEqual(home.body.facts, { hasSystem: true, locations: 0, locationsWithoutMap: 0, charactersAndCreatures: 0, characterCreation: 0, items: 0, discoveries: 0 });
      assert.deepEqual(home.body.missing, ["location", "inhabitants", "characterCreation"], "a new world: no locations yet, first");

      const ward = (await t.call(`${at}/locations`, loren, { method: "POST", json: { fields: { name: "Harbour Ward", description: "", parent: null } } })).body;
      let h = (await t.call(`${at}/home`, loren)).body;
      assert.deepEqual([h.facts.locations, h.facts.locationsWithoutMap, h.missing[0]], [1, 1, "map"], "a location with no map: the map is missing");
      assert.deepEqual(h.unmapped, { id: ward.id, name: "Harbour Ward" }, "World home can name the location and open it");

      await t.call(`${at}/levels`, loren, { method: "POST", json: { fields: { name: "Street level", location: ward.id }, place: null } });
      await t.call(`${at}/creatures`, loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Dock rat" } } });
      await t.call(`${at}/professions`, loren, { method: "POST", json: { fields: { name: "Law Enforcement", description: "" }, firstRank: "Beat Cop" } });
      h = (await t.call(`${at}/home`, loren)).body;
      assert.deepEqual([h.facts.locationsWithoutMap, h.facts.charactersAndCreatures, h.facts.characterCreation], [0, 1, 1]);
      assert.deepEqual(h.missing, [], "nothing a first campaign needs is missing");
      assert.equal(h.unmapped, null);

      assert.equal((await t.call(`${at}/home`, await t.token("email|someone", "someone@example.test"))).status, 403, "only the world's GM");
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
