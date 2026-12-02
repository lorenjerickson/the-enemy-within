import { test } from "node:test";
import assert from "node:assert/strict";
import { db } from "@/lib/db/connection";
import { listActions, saveAction } from "@/lib/db/actions";
import { runMigrations } from "@/lib/db/migrations";

test("boosts the action interview saves (Defend, Aid, Heal) stay through the start-up migrations", () => {
  db.exec("INSERT INTO creature_kinds (id, name, type, attributes, equipment, health) VALUES (950, 'Medic', 'humanoid', '{}', '{}', '10')");
  saveAction(null, { creature_kind_id: 950 }, {
    name: "Second wind", description: "", roll: "normal", attack: null, damage: null, damageType: "", radius: 0, split: false,
    boosts: [{ target: "health", value: "+1d10", on: "self" }], rollGrants: [], durationAmount: 1, durationUnit: "round", seconds: 1, rangeFt: 0,
    areaShape: "", areaFt: 0, saveDc: 12, saveAttr: "agility", saveHalf: false, areaLasts: false, areaFires: "", targetWho: "", targetCount: "one", targetN: 1,
    targets: "self", effects: [], kind: "bonus",
  });
  runMigrations();
  assert.deepEqual(listActions({ creature_kind_id: 950 })[0].boosts, [{ target: "health", value: "+1d10", on: "self" }]);
});
