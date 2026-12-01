import { test } from "node:test";
import assert from "node:assert/strict";
import { db } from "@/lib/db/connection";
import { listActions, saveAction } from "@/lib/db/catalog";
import { runMigrations } from "@/lib/db/migrations";

test("boosts the action interview saves (Defend, Aid, Heal) stay through the start-up migrations", () => {
  db.exec("INSERT INTO creature_kinds (id, name, type, attributes, equipment, health) VALUES (950, 'Medic', 'humanoid', '{}', '{}', '10')");
  saveAction(null, { creature_kind_id: 950 }, {
    name: "Second wind", description: "", roll: "normal", attack: null, damage: null, damage_type: "", radius: 0, split: 0,
    boosts: [{ target: "health", value: "+1d10", on: "self" }], roll_grants: [], duration_amount: 1, duration_unit: "round", seconds: 1, range_ft: 0,
    area_shape: "", area_ft: 0, save_dc: 12, save_attr: "agility", save_half: 0, area_lasts: 0, area_fires: "", target_who: "", target_count: "one", target_n: 1,
    targets: "self", conditions: [], kind: "bonus",
  });
  runMigrations();
  assert.deepEqual(listActions({ creature_kind_id: 950 })[0].boosts, [{ target: "health", value: "+1d10", on: "self" }]);
});
