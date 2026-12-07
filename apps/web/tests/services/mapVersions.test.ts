import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId, LevelId, LightId, StructureId, WorldId } from "@tew/domain";
import { SINGLE } from "@tew/services/scope";
import { mapsService } from "@tew/services/maps";
import { sqliteMaps } from "@/lib/db/mapsRepository";
import { sqliteStructures } from "@/lib/db/structuresRepository";
import { sqliteMapThings } from "@/lib/db/mapThingsRepository";
import { sqliteHazards } from "@/lib/db/hazardsRepository";
import { addSecret, listSecrets } from "@/lib/db/story";
import { listLevels } from "@/lib/db/maps";
import { authoring } from "@/lib/db/runState";
import { pinCampaign, publishWorld } from "@/lib/db/versions";

const play = SINGLE, map = authoring(1), campaignMap = authoring(1, 1); // Run 1's play; the World area's map editor; the Campaign area's map
const world = { worldId: 1 as WorldId }, camp = { worldId: 1 as WorldId, campaignId: 1 as CampaignId };

test("maps are versioned: play and the Campaign area keep the published map, with the run's state over it, until the GM updates", () => {
  const maps = mapsService(sqliteMaps);
  const keep = maps.saveLocation(world, null, { parentId: null, name: "Keep", description: "" });
  const hall = sqliteMaps.addLevel(map, keep, "Hall") as LevelId;
  const door = sqliteStructures.addStructure(map, hall, { kind: "door", x1: 0, y1: 0, x2: 1, y2: 0, targetLevelId: null }) as StructureId;
  const lamp = sqliteMapThings.addLight(map, hall, { kind: "point", x: 1, y: 1, radius: 3, angle: 0, spread: 360, flicker: false } as never) as LightId;
  addSecret(hall, { x: 2, y: 2, name: "Loose brick", text: "", discovery_id: null });
  const pit = sqliteHazards.addHazard(map, hall, { name: "Pit", ends: 1e9, area: { shape: "circle", x: 1, y: 1, r: 1 } } as never);
  pinCampaign(1, publishWorld(1));
  sqliteStructures.saveDoorState(play, door, { open: true, locked: false }); // play opens the door

  // The world's GM reworks the map: renames the level, moves the door, adds a wall and a level, removes the light and the pit.
  sqliteMaps.saveLevelSettings(map, hall, { illumination: 0.2 });
  sqliteStructures.setEnds(map, door, { x1: 5, y1: 5, x2: 6, y2: 5 });
  sqliteStructures.addStructure(map, hall, { kind: "wall", x1: 0, y1: 3, x2: 4, y2: 3, targetLevelId: null });
  sqliteMaps.addLevel(map, keep, "Cellar");
  sqliteMapThings.removeLight(map, lamp);
  sqliteHazards.removeHazard(map, pit);
  maps.saveLocation(world, keep, { parentId: null, name: "Old keep", description: "" });

  // Play and the Campaign area: the published map, the door where it was and (in play) open.
  for (const s of [play, campaignMap]) {
    assert.deepEqual(sqliteStructures.structures(s, hall).map((x) => [x.kind, x.x1]), [["door", 0]]);
    assert.equal(sqliteMaps.levels(s, keep).length, 1);
    assert.equal(sqliteMaps.levels(s, keep)[0].illumination, 1);
    assert.deepEqual(sqliteMapThings.lights(s, hall).map((l) => l.id), [lamp]);
    assert.deepEqual(sqliteHazards.hazards(s, hall, 0).map((h) => h.name), ["Pit"]);
  }
  assert.equal(sqliteStructures.structure(play, door)?.open, true, "play's state over the published door");
  assert.equal(sqliteStructures.structure(campaignMap, door)?.open, false, "the Campaign area has no run state");
  assert.equal(listSecrets(hall).length, 1);
  assert.equal(sqliteMaps.location(camp, keep)?.name, "Keep");
  assert.equal(listLevels(keep).length, 1, "play's default");
  // The World area: the rework.
  assert.equal(sqliteStructures.structures(map, hall).length, 2);
  assert.equal(sqliteMaps.levels(map, keep).length, 2);
  assert.deepEqual(sqliteMapThings.lights(map, hall), []);
  assert.deepEqual(sqliteHazards.hazards(map, hall, 0), []);
  // Play can still change and take away a hazard the world has since removed.
  sqliteHazards.saveHazard(play, pit, { ...sqliteHazards.hazard(play, pit)!, name: "Burning pit" } as never);
  assert.equal(sqliteHazards.hazard(play, pit)?.name, "Burning pit");

  // Updating brings the whole rework in; the run's state stays.
  pinCampaign(1, publishWorld(1));
  assert.deepEqual(sqliteStructures.structures(play, hall).map((x) => x.kind).sort(), ["door", "wall"]);
  assert.equal(sqliteStructures.structure(play, door)?.x1, 5);
  assert.equal(sqliteStructures.structure(play, door)?.open, true, "the run wins");
  assert.equal(sqliteMaps.levels(play, keep).length, 2);
  assert.equal(sqliteMaps.levels(play, keep).find((l) => l.id === hall)?.illumination, 0.2);
  assert.deepEqual(sqliteMapThings.lights(play, hall), []);
  assert.equal(sqliteMaps.location(camp, keep)?.name, "Old keep");
  assert.equal(sqliteHazards.hazard(play, pit)?.name, "Burning pit", "the run's own copy stays (the run wins)");
});
