import { test } from "node:test";
import assert from "node:assert/strict";
import type { LevelId, LightId, MapVfxId, StructureId, TriggerId } from "@tew/domain";
import { SINGLE } from "@tew/services/scope";
import { sqliteStructures } from "@/lib/db/structuresRepository";
import { sqliteMapThings } from "@/lib/db/mapThingsRepository";
import { sqliteTriggers } from "@/lib/db/triggersRepository";
import { sqliteHazards } from "@/lib/db/hazardsRepository";
import { addSecret, listSecrets, setSecretRevealed } from "@/lib/db/story";
import { authoring } from "@/lib/db/runState";
import { level } from "../db/seed";

const play = SINGLE, map = authoring(1); // Run 1's play, and the World area's map editor

test("a door, a light, an effect, a secret and a trigger: the map's state is how a run starts, play's is the run's", () => {
  const lv = level() as LevelId;
  const door = sqliteStructures.addStructure(map, lv, { kind: "door", x1: 0, y1: 0, x2: 1, y2: 0, targetLevelId: null }) as StructureId;
  sqliteStructures.saveDoorState(play, door, { open: true, locked: false });
  assert.equal(sqliteStructures.structure(play, door)?.open, true);
  assert.equal(sqliteStructures.structure(map, door)?.open, false, "the map's door is still closed");
  sqliteStructures.saveDoorState(map, door, { open: false, locked: true }); // the author locks it: for new runs
  assert.deepEqual([sqliteStructures.structure(play, door)?.open, sqliteStructures.structure(play, door)?.locked], [true, false], "the run keeps what play made of it");
  const other = sqliteStructures.addStructure(map, lv, { kind: "door", x1: 2, y1: 0, x2: 3, y2: 0, targetLevelId: null }) as StructureId;
  sqliteStructures.saveDoorState(map, other, { open: false, locked: true });
  assert.equal(sqliteStructures.structure(play, other)?.locked, true, "one play hasn't touched starts as the map has it");

  const lamp = sqliteMapThings.addLight(map, lv, { kind: "point", x: 1, y: 1, radius: 3, angle: 0, spread: 360, flicker: false } as never) as LightId;
  sqliteMapThings.setLightOn(play, lamp, false);
  assert.deepEqual([sqliteMapThings.light(play, lamp)?.on, sqliteMapThings.light(map, lamp)?.on], [false, true]);
  const smoke = sqliteMapThings.addVfx(map, lv, { kind: "fog", x: 1, y: 1, w: 2, h: 2, intensity: 0.5 } as never) as MapVfxId;
  sqliteMapThings.setVfxState(play, smoke, { on: false, intensity: 0.9 });
  assert.deepEqual([sqliteMapThings.oneVfx(play, smoke)?.on, sqliteMapThings.oneVfx(play, smoke)?.intensity, sqliteMapThings.oneVfx(map, smoke)?.intensity], [false, 0.9, 0.5]);

  addSecret(lv, { x: 1, y: 1, name: "Loose brick", text: "", discovery_id: null });
  const brick = listSecrets(lv, false)[0].id;
  setSecretRevealed(brick, true);
  assert.deepEqual([listSecrets(lv)[0].revealed, listSecrets(lv, false)[0].revealed], [1, 0]);

  const plate = sqliteTriggers.addTrigger(map, lv, { shape: "circle", x: 1, y: 1, r: 1 } as never, "Plate") as TriggerId;
  sqliteTriggers.setFound(play, plate, true);
  sqliteTriggers.saveFiredFor(play, plate, [7] as never);
  assert.deepEqual([sqliteTriggers.trigger(play, plate)?.found, sqliteTriggers.trigger(play, plate)?.firedFor], [true, [7]]);
  assert.deepEqual([sqliteTriggers.trigger(map, plate)?.found, sqliteTriggers.trigger(map, plate)?.firedFor], [false, []]);
});

test("hazards: play changes and removes its own copy of an authored one, and the areas it makes are its own", () => {
  const lv = level() as LevelId, forever = 1e9;
  const pit = sqliteHazards.addHazard(map, lv, { name: "Pit", ends: forever, area: { shape: "circle", x: 1, y: 1, r: 1 } } as never);
  const vent = sqliteHazards.addHazard(map, lv, { name: "Vent", ends: forever, area: { shape: "circle", x: 3, y: 3, r: 1 } } as never);
  assert.deepEqual(sqliteHazards.hazards(play, lv, 0).map((h) => h.name), ["Pit", "Vent"], "play starts from the map's");
  sqliteHazards.saveHazard(play, pit, { ...sqliteHazards.hazard(play, pit)!, name: "Burning pit" } as never);
  assert.equal(sqliteHazards.hazard(play, pit)?.name, "Burning pit", "read under the authored hazard's id");
  assert.equal(sqliteHazards.hazard(map, pit)?.name, "Pit", "the map's is untouched");
  sqliteHazards.saveHazard(play, pit, { ...sqliteHazards.hazard(play, pit)!, name: "Smouldering pit" } as never);
  assert.equal(sqliteHazards.hazards(play, lv, 0).filter((h) => h.id === pit).length, 1, "one copy, saved again");
  sqliteHazards.removeHazard(play, vent);
  assert.deepEqual(sqliteHazards.hazards(play, lv, 0).map((h) => h.name), ["Smouldering pit"]);
  assert.deepEqual(sqliteHazards.hazards(map, lv, 0).map((h) => h.name), ["Pit", "Vent"], "taking it away in play leaves the map's");
  const fire = sqliteHazards.addHazard(play, lv, { name: "Fire", ends: 5, area: { shape: "circle", x: 5, y: 5, r: 1 } } as never);
  assert.ok(sqliteHazards.hazards(play, lv, 0).some((h) => h.id === fire) && !sqliteHazards.hazards(map, lv, 0).some((h) => h.id === fire), "a play-made area is the run's");
  assert.deepEqual(sqliteHazards.runOut(play, 10), [fire]);
  sqliteHazards.removeHazard(play, fire);
  assert.ok(!sqliteHazards.hazards(play, lv, 0).some((h) => h.id === fire));
  sqliteHazards.saveHazard(map, vent, { ...sqliteHazards.hazard(map, vent)!, name: "Steam vent" } as never);
  assert.equal(sqliteHazards.hazard(map, vent)?.name, "Steam vent");
  assert.equal(sqliteHazards.hazard(play, vent), undefined, "still taken away in the run");
});
