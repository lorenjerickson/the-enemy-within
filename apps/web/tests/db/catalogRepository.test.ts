import { test } from "node:test";
import assert from "node:assert/strict";
import type { WorldId } from "@tew/domain";
import { itemsContract } from "@tew/services/contracts/catalog";
import { SINGLE } from "@tew/services/scope";
import { sqliteItems } from "@/lib/db/catalogRepository";

itemsContract("SQLite items", () => sqliteItems, { worldId: SINGLE.worldId });

test("SQLite catalogue: only today's world until Phase 5", () => {
  assert.throws(() => sqliteItems.items({ worldId: 2 as WorldId }));
});
