import { test } from "node:test";
import assert from "node:assert/strict";
import type { WorldId } from "@tew/domain";
import { creatureKindsContract, itemsContract, professionsContract, rankGrantsContract } from "@tew/services/contracts/catalog";
import { SINGLE } from "@tew/services/scope";
import { sqliteCreatureKinds, sqliteItems, sqliteProfessions, sqliteRankGrants } from "@/lib/db/catalogRepository";

itemsContract("SQLite items", () => sqliteItems, { worldId: SINGLE.worldId });
creatureKindsContract("SQLite creature kinds", () => sqliteCreatureKinds, { worldId: SINGLE.worldId });
professionsContract("SQLite professions", () => sqliteProfessions, { worldId: SINGLE.worldId });

const world = { worldId: SINGLE.worldId };
let n = 0;
const item = (name: string) => sqliteItems.saveItem(world, null, {
  name, description: "", image: null, type: "tool", weight: 0, value: 0, rarity: "common", durability: 100, defense: null, damage: null,
  attack: null, maxStack: null, capacity: null, slots: [], rangeFt: 5, hands: 0,
});
rankGrantsContract("SQLite rank grants", () => sqliteRankGrants, world, () => {
  const profession = sqliteProfessions.saveProfession(world, null, { name: `Grants ${++n}`, description: "" });
  return { rank: sqliteProfessions.saveRank(world, null, { professionId: profession, name: `Rank ${n}`, description: "" }), badge: item(`Badge ${n}`), notebook: item(`Notebook ${n}`) };
});

test("SQLite catalogue: only today's world until Phase 5", () => {
  assert.throws(() => sqliteItems.items({ worldId: 2 as WorldId }));
});
