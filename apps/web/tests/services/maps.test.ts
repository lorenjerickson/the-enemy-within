import { test } from "node:test";
import assert from "node:assert/strict";
import type { LevelId, LocationId } from "@tew/domain";
import { level } from "../db/seed";
import { mapsService } from "@tew/services/maps";
import { SINGLE } from "@tew/services/scope";
import { sqliteMaps } from "@/lib/db/mapsRepository";


test("a location's parent must exist and can't be itself or inside it", () => {
  const maps = mapsService(sqliteMaps);
  const town = maps.saveLocation(SINGLE, null, { parentId: null, name: "Town", description: "" });
  const inn = maps.saveLocation(SINGLE, null, { parentId: town, name: "Inn", description: "" });
  assert.throws(() => maps.saveLocation(SINGLE, town, { parentId: inn, name: "Town", description: "" }), /inside itself/);
  assert.throws(() => maps.saveLocation(SINGLE, inn, { parentId: inn, name: "Inn", description: "" }), /inside itself/);
  assert.throws(() => maps.saveLocation(SINGLE, null, { parentId: 999 as LocationId, name: "Nowhere", description: "" }), /Unknown parent/);
});

test("the GM looks at the level they chose, else where the party is", () => {
  const repo = { ...sqliteMaps, partyLevel: () => 7 as LevelId };
  const maps = mapsService(repo);
  assert.equal(maps.gmLevel(SINGLE), 7);
  const cellar = level("Cellar") as LevelId;
  maps.setGmViewLevel(SINGLE, cellar);
  assert.equal(maps.gmLevel(SINGLE), cellar);
});
