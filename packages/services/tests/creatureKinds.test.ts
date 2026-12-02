import { test } from "node:test";
import assert from "node:assert/strict";
import { creatureKindsService } from "../src/creatureKinds.ts";
import { SINGLE } from "../src/scope.ts";
import { memoryCreatureKinds } from "./memoryCatalog.ts";

const world = { worldId: SINGLE.worldId };
const attrs = { might: 10, intellect: 10, wisdom: 10, charisma: 10, fortitude: 10, sanity: 10, agility: 10 };

test("creature kinds are added, saved and listed by name", () => {
  const s = creatureKindsService(memoryCreatureKinds());
  const kind = { name: "Rat", description: "", image: null, tokenOverhead: null, tokenSide: null, height: 0.3, type: "beast" as const, attributes: attrs,
    equipment: {}, health: "1d4", movement: { walk: 5 } } as never;
  const id = s.save(world, null, kind);
  s.save(world, null, { ...(kind as object), name: "Cultist" } as never);
  s.save(world, id, { ...(kind as object), name: "Giant rat" } as never);
  assert.deepEqual(s.creatureKinds(world).map((k) => k.name), ["Cultist", "Giant rat"]);
  assert.equal(s.creatureKind(world, id)?.name, "Giant rat");
});
