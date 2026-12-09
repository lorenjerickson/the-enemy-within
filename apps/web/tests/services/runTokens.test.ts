import { test } from "node:test";
import assert from "node:assert/strict";
import type { CreatureId, LevelId, RunId, TokenId } from "@tew/domain";
import type { RunScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { sqliteTokens } from "@/lib/db/tokensRepository";
import { authoring } from "@/lib/db/runState";
import { pinCampaign, pinRun, publishCampaign, publishWorld } from "@/lib/db/versions";
import { creature, level, RUN } from "../db/seed";

const newRun = (name: string) => ({ ...RUN, runId: Number(db.prepare("INSERT INTO runs (campaign_id, name) VALUES (1, ?)").run(name).lastInsertRowid) as RunId }) as RunScope;
const where = (run: RunScope, l: number) => sqliteTokens.tokens(run, l as LevelId).map((t) => [t.name, t.col, t.row]);

test("the editor places where runs start; each run's tokens are its own from there", () => {
  const rat = creature("Rat") as CreatureId, l = level("Cellar") as LevelId, editor = authoring(1);
  const p = sqliteTokens.addToken(editor, l, { creatureId: rat }, 2, 3);
  assert.deepEqual(sqliteTokens.tokens(editor, l).map((t) => [t.id, t.name]), [[p, "Rat"]], "the editor sees its placement");
  assert.throws(() => sqliteTokens.addToken(editor, l, { characterId: 1 as never }, 0, 0), /campaign places its characters/);

  pinCampaign(1, publishWorld(1));
  const one = newRun("One"), two = newRun("Two");
  const v = publishCampaign(1);
  pinRun(one.runId, v);
  pinRun(two.runId, v);
  assert.deepEqual([where(one, l), where(two, l)], [[["Rat", 2, 3]], [["Rat", 2, 3]]], "both start where it was placed");

  const [mine] = sqliteTokens.tokens(one, l);
  sqliteTokens.moveToken(one, mine.id, l, 7, 7);
  sqliteTokens.moveToken(two, mine.id, l, 9, 9); // not two's token: nothing happens
  assert.deepEqual([where(one, l), where(two, l)], [[["Rat", 7, 7]], [["Rat", 2, 3]]], "a run moves only its own");
  assert.deepEqual(sqliteTokens.tokens(editor, l).map((t) => [t.col, t.row]), [[2, 3]], "the placement is untouched");

  // The world moves its rat and adds another; after updating, the run keeps where its rat went and gets the new one.
  sqliteTokens.moveToken(editor, p as unknown as TokenId, l, 4, 4);
  sqliteTokens.addToken(editor, l, { creatureId: rat }, 5, 5);
  pinCampaign(1, publishWorld(1));
  pinRun(one.runId, publishCampaign(1));
  assert.deepEqual(where(one, l), [["Rat", 7, 7], ["Rat", 5, 5]], "the run wins; the new placement comes in once");
  pinRun(one.runId, publishCampaign(1));
  assert.equal(where(one, l).length, 2, "nobody is placed twice");
});
