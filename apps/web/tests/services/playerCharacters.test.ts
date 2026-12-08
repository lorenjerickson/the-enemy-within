import { test } from "node:test";
import assert from "node:assert/strict";
import type { CreatureId, ItemId, RunId, UserId } from "@tew/domain";
import type { RunScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { sqliteCharacters } from "@/lib/db/charactersRepository";
import { sqliteJournal } from "@/lib/db/journalRepository";
import { createPlayerCharacter, joinRun, leaveRun, runOf } from "@/lib/db/playerCharacters";
import { setOwn } from "@/lib/db/runCharacters";
import { creature, RUN } from "../db/seed";

const newRun = (name: string) => ({ ...RUN, runId: Number(db.prepare("INSERT INTO runs (campaign_id, name) VALUES (1, ?)").run(name).lastInsertRowid) as RunId }) as RunScope;
const player = (name: string) => Number(db.prepare("INSERT INTO users (name, username, password_hash) VALUES (?, ?, 'x')").run(name, name.toLowerCase()).lastInsertRowid) as UserId;
const pack = 501 as ItemId, rope = 502 as ItemId;

test("a player's character takes what it gained in a run with it: leaving folds it back; the next run starts from it", () => {
  const ann = player("Ann"), pc = createPlayerCharacter(ann, creature("Human", { health: "1d10" }) as CreatureId, { name: "Milo" });
  const one = newRun("One"), two = newRun("Two");
  const a = joinRun(one, pc);
  assert.deepEqual(((c) => [c?.name, c?.playerId, c?.inParty])(sqliteCharacters.character(one, a)), ["Milo", ann, true], "in the party, played by its player");
  assert.throws(() => joinRun(two, pc), /another run/, "one run at a time");

  sqliteCharacters.saveHealth(one, a, { current: 3, maximum: 8, temporary: 0 });
  setOwn("run_characters", "id = ?", [a], { name: "Milo the Bold", tags: ["scarred"] });
  sqliteCharacters.addStack(one, a, pack, rope, 2);
  const cellar = Number(db.prepare("INSERT INTO discoveries (title, campaign_id) VALUES ('The cellar', 1)").run().lastInsertRowid);
  sqliteJournal.add(one, a, { discoveryId: cellar as never }, { title: "The cellar", text: "", created: 0 });

  leaveRun(one, a);
  assert.equal(runOf(pc), undefined, "in the Tavern");
  assert.equal(sqliteCharacters.character(one, a), undefined, "no longer in the run (its row stays as the run's record)");
  assert.ok(db.prepare("SELECT 1 FROM run_characters WHERE id = ? AND departed = 1").get(a));

  const b = joinRun(two, pc);
  const c = sqliteCharacters.character(two, b)!;
  assert.deepEqual([c.name, c.tags, c.currentHealth], ["Milo the Bold", ["scarred"], { current: 3, maximum: 8, temporary: 0 }], "what it gained came along");
  assert.deepEqual(sqliteCharacters.stacks(two, b).map((s) => [s.containerId, s.itemId, s.qty]), [[pack, rope, 2]], "and its containers");
  assert.deepEqual(sqliteJournal.journal(two, b).map((e) => e.title), ["The cellar"], "its journal is read across its runs");
});

test("back in a run it was in before, a player's character has the same row there, starting from what it has now", () => {
  const pc = createPlayerCharacter(player("Bo"), creature("Human") as CreatureId, { name: "Ivy" });
  const run = newRun("Three"), other = newRun("Four");
  const first = joinRun(run, pc);
  leaveRun(run, first);
  const b = joinRun(other, pc);
  sqliteCharacters.saveHealth(other, b, { current: 1, maximum: 9, temporary: 0 });
  leaveRun(other, b);
  assert.equal(joinRun(run, pc), first, "the same row");
  assert.deepEqual(sqliteCharacters.character(run, first)?.currentHealth, { current: 1, maximum: 9, temporary: 0 }, "with what happened since");
  assert.throws(() => leaveRun(other, b), /Not a character in this run/);
});
