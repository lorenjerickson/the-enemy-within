import { test } from "node:test";
import assert from "node:assert/strict";
import { professionsService } from "../src/professions.ts";
import { SINGLE } from "../src/scope.ts";
import { memoryItems, memoryProfessions, memoryRankGrants } from "./memoryCatalog.ts";

const world = { worldId: SINGLE.worldId };

test("rank chains: starting ranks, the chain up to a rank, the ranks after one", () => {
  const s = professionsService(memoryProfessions(), memoryRankGrants(memoryItems()));
  const law = s.saveProfession(world, null, { name: "Law Enforcement", description: "" });
  const rank = (name: string) => s.saveRank(world, null, { name, description: "", professionId: law });
  const cop = rank("Beat Cop"), det = rank("Detective"), eye = rank("Private Eye"), chief = rank("Chief"), cadet = rank("Cadet");
  s.link(world, cop, det); s.link(world, det, eye); s.link(world, det, chief);
  assert.deepEqual(s.startingRanks(world, law).map((r) => r.name).sort(), ["Beat Cop", "Cadet"]);
  assert.deepEqual(s.rankChain(world, eye), [cop, det, eye]);
  assert.deepEqual(s.laterRanks(world, cop).sort(), [det, eye, chief].sort());
  assert.deepEqual(s.laterRanks(world, cadet), []);
});
