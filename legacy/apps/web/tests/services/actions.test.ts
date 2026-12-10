import { test } from "node:test";
import assert from "node:assert/strict";
import type { ItemId } from "@tew/domain";
import { actionsService } from "@tew/services/actions";
import { item } from "../db/seed";
import type { ActionFields } from "@tew/services/catalog";
import { SINGLE } from "@tew/services/scope";
import { sqliteActions, sqliteCreatures, sqliteEffects, sqliteItems, sqliteProfessions, sqliteRankGrants } from "@/lib/db/catalogRepository";

const world = { worldId: SINGLE.worldId };

test("actions are kept by grantor: added, saved, listed by name and removed", () => {
  const s = actionsService(sqliteActions), lamp = { kind: "item" as const, id: item({ name: "Lamp" }) as ItemId }, axe = { kind: "item" as const, id: item({ name: "Axe" }) as ItemId };
  const fields: ActionFields = {
    name: "Shine", description: "", roll: "normal", attack: "", damage: "", damageType: "", radius: 0, split: false, boosts: [], rollGrants: [],
    durationAmount: 0, durationUnit: "", seconds: 2, rangeFt: 5, areaShape: "", areaFt: 0, saveDc: 12, saveAttr: "", saveHalf: false, areaLasts: false,
    areaAt: "", areaFires: "end", targetWho: "any", targetCount: "one", targetN: 1, targets: "others", effects: [], kind: "action",
  } as unknown as ActionFields; // only the name matters here
  const id = s.save(world, null, lamp, fields);
  s.save(world, null, lamp, { ...fields, name: "Dim" });
  s.save(world, null, axe, { ...fields, name: "Chop" });
  assert.deepEqual(s.actions(world, lamp).map((a) => a.name), ["Dim", "Shine"]);
  s.remove(world, id);
  assert.deepEqual(s.actions(world, lamp).map((a) => a.name), ["Dim"]);
});
