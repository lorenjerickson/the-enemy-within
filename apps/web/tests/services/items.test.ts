import { test } from "node:test";
import assert from "node:assert/strict";
import { itemsService } from "@tew/services/items";
import { SINGLE } from "@tew/services/scope";
import { sqliteActions, sqliteCreatures, sqliteEffects, sqliteItems, sqliteProfessions, sqliteRankGrants } from "@/lib/db/catalogRepository";

const world = { worldId: SINGLE.worldId };

test("items are added, saved and listed by name", () => {
  const s = itemsService(sqliteItems);
  const fields = { name: "Lantern", description: "", image: null, type: "tool" as const, weight: 1, value: 5, rarity: "common" as const, durability: 100,
    defense: null, damage: null, attack: null, maxStack: null, capacity: null, slots: ["off hand" as const], rangeFt: 5, hands: 1 as const };
  const id = s.save(world, null, fields);
  s.save(world, null, { ...fields, name: "Axe" });
  s.save(world, id, { ...fields, name: "Storm lantern" });
  assert.deepEqual(s.items(world).map((i) => i.name), ["Axe", "Storm lantern"]);
  assert.equal(s.item(world, id)?.name, "Storm lantern");
});
