import { test } from "node:test";
import assert from "node:assert/strict";
import type { CreatureId, LevelId, RunId } from "@tew/domain";
import type { RunScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { sqliteTokens } from "@/lib/db/tokensRepository";
import { sqliteHazards } from "@/lib/db/hazardsRepository";
import { getEncounter, saveEncounter } from "@/lib/db/encounters";
import { listCharacterRankIds } from "@/lib/db/professions";
import { saveRoundPlan } from "@/lib/db/rounds";
import { creature, level, RUN } from "../db/seed";
import { createPlayerCharacter, joinRun } from "@/lib/db/playerCharacters";

const two = () => ({ ...RUN, runId: Number(db.prepare("INSERT INTO runs (campaign_id, name) VALUES (1, 'Two')").run().lastInsertRowid) as RunId }) as RunScope;

test("an encounter has its own id and its run: two runs can fight on the same level", () => {
  const l = level("Arena") as LevelId, rat = creature("Rat") as CreatureId, other = two();
  const mine = sqliteTokens.addToken(RUN, l, { creatureId: rat }, 0, 0), theirs = sqliteTokens.addToken(other, l, { creatureId: rat }, 1, 1);
  saveEncounter(l, { round: 1, turn: 0, order: [{ token_id: mine, initiative: 12 }] } as never);
  db.prepare("INSERT INTO run_encounters (run_id, level_id, round, turn, turn_order) VALUES (?, ?, 3, 0, '[]')").run(other.runId, l);
  assert.equal(getEncounter(l)?.round, 1, "Run 1 reads its own (the round code reads Run 1 until 7d-6)");
  assert.deepEqual(db.prepare<[number], { run_id: number; round: number }>("SELECT run_id, round FROM run_encounters WHERE level_id = ? ORDER BY run_id").all(l).map((r) => [r.run_id, r.round]), [[RUN.runId, 1], [other.runId, 3]]);
  assert.equal(new Set(db.prepare<[number], { id: number }>("SELECT id FROM run_encounters WHERE level_id = ?").all(l).map((r) => r.id)).size, 2, "each its own id");

  saveRoundPlan(l, theirs, [], true);
  assert.equal(db.prepare<[number], { run_id: number }>("SELECT run_id FROM run_round_plans WHERE token_id = ?").get(theirs)?.run_id, other.runId, "a plan names its token's run");
});

test("lingering harm is on the token it hurts, and goes with it to another level", () => {
  const cellar = level("Cellar") as LevelId, stairs = level("Stairs") as LevelId, rat = creature("Rat") as CreatureId;
  const t = sqliteTokens.addToken(RUN, cellar, { creatureId: rat }, 0, 0);
  sqliteHazards.saveExposures(RUN, cellar, new Map([[t, [{ kind: "fire", extra: 2, last: 3, buildUp: 1, decay: 1, source: "Fire" }]]]) as never);
  sqliteTokens.moveToken(RUN, t, stairs, 0, 0);
  assert.deepEqual([[...sqliteHazards.exposures(RUN, cellar).keys()], [...sqliteHazards.exposures(RUN, stairs).keys()]], [[], [t]], "still burning on the stairs");
  assert.deepEqual(sqliteHazards.exposedLevels(RUN), [stairs]);
});

test("a character's ranks come from its own row in its run", () => {
  const pc = createPlayerCharacter(Number(db.prepare("INSERT INTO users (name, username, password_hash) VALUES ('R', 'r4', 'x')").run().lastInsertRowid) as never, creature("Human") as never, {});
  const other = two(), id = joinRun(other, pc);
  const prof = Number(db.prepare("INSERT INTO professions (name, world_id) VALUES ('Watch', 1)").run().lastInsertRowid);
  const rank = Number(db.prepare("INSERT INTO ranks (name, profession_id) VALUES ('Constable', ?)").run(prof).lastInsertRowid);
  db.prepare("UPDATE run_characters SET own = json_set(own, '$.rank_id', ?) WHERE id = ?").run(rank, id);
  assert.deepEqual(listCharacterRankIds(id), [rank], "read from the run it's in, not Run 1");
});
