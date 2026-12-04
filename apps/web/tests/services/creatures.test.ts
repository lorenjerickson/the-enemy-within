import { test } from "node:test";
import assert from "node:assert/strict";
import { creaturesService } from "@tew/services/creatures";
import { SINGLE } from "@tew/services/scope";
import { sqliteActions, sqliteCreatures, sqliteEffects, sqliteItems, sqliteProfessions, sqliteRankGrants } from "@/lib/db/catalogRepository";

const world = { worldId: SINGLE.worldId };
const attrs = { might: 10, intellect: 10, wisdom: 10, charisma: 10, fortitude: 10, sanity: 10, agility: 10 };

test("creatures are added, saved and listed by name", () => {
  const s = creaturesService(sqliteCreatures);
  const kind = { name: "Rat", description: "", image: null, tokenOverhead: null, tokenSide: null, height: 0.3, type: "beast" as const, attributes: attrs,
    equipment: {}, health: "1d4", movement: { walk: 5 } } as never;
  const id = s.save(world, null, kind);
  s.save(world, null, { ...(kind as object), name: "Cultist" } as never);
  s.save(world, id, { ...(kind as object), name: "Giant rat" } as never);
  assert.deepEqual(s.creatures(world).map((k) => k.name), ["Cultist", "Giant rat"]);
  assert.equal(s.creature(world, id)?.name, "Giant rat");
});
