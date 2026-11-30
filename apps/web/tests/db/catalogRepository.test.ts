import { test } from "node:test";
import assert from "node:assert/strict";
import type { WorldId } from "@tew/domain";
import { creatureKindsContract, itemsContract, professionsContract } from "@tew/services/contracts/catalog";
import { SINGLE } from "@tew/services/scope";
import { sqliteCreatureKinds, sqliteItems, sqliteProfessions } from "@/lib/db/catalogRepository";

itemsContract("SQLite items", () => sqliteItems, { worldId: SINGLE.worldId });
creatureKindsContract("SQLite creature kinds", () => sqliteCreatureKinds, { worldId: SINGLE.worldId });
professionsContract("SQLite professions", () => sqliteProfessions, { worldId: SINGLE.worldId });

test("SQLite catalogue: only today's world until Phase 5", () => {
  assert.throws(() => sqliteItems.items({ worldId: 2 as WorldId }));
});
