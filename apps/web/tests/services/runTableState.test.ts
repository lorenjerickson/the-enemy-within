import { test } from "node:test";
import assert from "node:assert/strict";
import type { CreatureId, LevelId, RunId } from "@tew/domain";
import type { RunScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { sqliteTokens } from "@/lib/db/tokensRepository";
import { sqliteHazards } from "@/lib/db/hazardsRepository";
import { sqliteMapThings } from "@/lib/db/mapThingsRepository";
import { sqliteMaps } from "@/lib/db/mapsRepository";
import { authoring } from "@/lib/db/runState";
import { addStrain, getStrain } from "@/lib/db/effects";
import { listHidden, setHidden } from "@/lib/db/tokens";
import { creature, level, RUN } from "../db/seed";

const two = () => ({ ...RUN, runId: Number(db.prepare("INSERT INTO runs (campaign_id, name) VALUES (1, 'Two')").run().lastInsertRowid) as RunId }) as RunScope;

test("the table's state names its run: one run's hiding, strain, exposure and pings aren't another's", () => {
  const l = level("Hall") as LevelId, rat = creature("Rat") as CreatureId, other = two();
  const mine = sqliteTokens.addToken(RUN, l, { creatureId: rat }, 0, 0), theirs = sqliteTokens.addToken(other, l, { creatureId: rat }, 1, 1);
  setHidden(mine, 12);
  setHidden(theirs, 15);
  assert.deepEqual([...listHidden(l).keys()], [mine], "Run 1's hiding only");
  assert.equal(db.prepare<[number], { run_id: number }>("SELECT run_id FROM run_token_hidden WHERE token_id = ?").get(theirs)?.run_id, other.runId, "each row names its run");

  addStrain(theirs, "might", 2);
  assert.equal(db.prepare<[number], { run_id: number }>("SELECT run_id FROM run_strain WHERE owner = ?").get(`t:${theirs}` as never)?.run_id, other.runId);
  assert.deepEqual(getStrain(mine), {});

  sqliteHazards.saveExposures(other, l, new Map([[theirs, [{ kind: "fire", extra: 0, last: 1, buildUp: 1, decay: 1, source: "Fire" }]]]) as never);
  assert.deepEqual([[...sqliteHazards.exposures(RUN, l).keys()], [...sqliteHazards.exposures(other, l).keys()]], [[], [theirs]]);

  sqliteMapThings.addPing(other, l, { x: 1, y: 1, userId: 1, name: "GM", gm: true }, 1000);
  assert.deepEqual([sqliteMapThings.pings(RUN, l, 0, 0).length, sqliteMapThings.pings(other, l, 0, 0).length], [0, 1]);
});

test("where the party starts is part of the world's map", () => {
  const l = level("Gate") as LevelId;
  sqliteMaps.savePartyStart(authoring(1), { levelId: l, x: 1, y: 2, w: 3, h: 3 });
  assert.equal(sqliteMaps.partyStart(RUN)?.levelId, l, "a run reads its world's (at its pin)");
  assert.equal(db.prepare<[], { world_id: number }>("SELECT world_id FROM world_party_start").get()?.world_id, 1);
  sqliteMaps.savePartyStart(authoring(1), null);
  assert.equal(sqliteMaps.partyStart(RUN), undefined);
});
