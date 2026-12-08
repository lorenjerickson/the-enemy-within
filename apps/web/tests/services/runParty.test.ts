import { test } from "node:test";
import assert from "node:assert/strict";
import type { CharacterId, DiscoveryId, ItemId, RunId } from "@tew/domain";
import type { RunScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { sqliteCharacters } from "@/lib/db/charactersRepository";
import { sqliteJournal } from "@/lib/db/journalRepository";
import { sqliteStory } from "@/lib/db/storyRepository";
import { listObjectiveCharacters, setObjectiveCharacters } from "@/lib/story";
import { creature, item, RUN } from "../db/seed";

const sheet = (name: string) => ({ name, description: "", image: null, tokenOverhead: null, tokenSide: null, height: 1.8, type: "humanoid",
  attributes: {}, equipment: {}, health: "10", movement: {} }) as never;

test("two runs keep their own characters and party; journals travel with their character and say where they were written", () => {
  const two = { ...RUN, runId: Number(db.prepare("INSERT INTO runs (campaign_id, name) VALUES (1, 'Run 2')").run().lastInsertRowid) as RunId } as RunScope;
  const milo = sqliteCharacters.saveCharacter(RUN, null, creature("Human") as never, sheet("Milo"));
  const ivy = sqliteCharacters.saveCharacter(two, null, creature("Elf") as never, sheet("Ivy"));
  sqliteCharacters.setInParty(RUN, milo, true);
  sqliteCharacters.setInParty(two, ivy, true);
  assert.deepEqual([sqliteCharacters.characters(RUN).map((c) => c.name), sqliteCharacters.characters(two).map((c) => c.name)], [["Milo"], ["Ivy"]]);
  assert.equal(sqliteCharacters.character(two, milo), undefined, "a run doesn't see another's character");

  // Another run's character can't be changed or removed from here.
  sqliteCharacters.setPlayer(two, milo, null);
  sqliteCharacters.setInParty(two, milo, false);
  sqliteCharacters.saveHealth(two, milo, { current: 1, maximum: 1, temporary: 0 });
  sqliteCharacters.removeCharacter(two, milo);
  assert.equal(sqliteCharacters.character(RUN, milo)?.inParty, true);
  assert.equal(sqliteCharacters.character(RUN, milo)?.currentHealth, null);

  // Containers go with their character: another run can't see, fill or empty them.
  item({ name: "Satchel" }); item({ name: "Coin" });
  const [satchel, coin] = ["Satchel", "Coin"].map((n) => db.prepare<[string], { id: number }>("SELECT id FROM items WHERE name = ?").get(n)!.id as ItemId);
  const stack = sqliteCharacters.addStack(RUN, milo, satchel, coin, 5);
  assert.throws(() => sqliteCharacters.addStack(two, milo, satchel, coin, 1), /Not a character in this run/);
  assert.deepEqual(sqliteCharacters.stacks(two, milo), []);
  sqliteCharacters.takeFromStack(two, stack, 5);
  sqliteCharacters.addToStack(two, stack, 100);
  assert.deepEqual(sqliteCharacters.stacks(RUN, milo).map((s) => s.qty), [5]);

  // A journal entry names the run it was written in; the character's journal is read whole.
  const clue = sqliteStory.saveDiscovery(RUN, null, { title: "A letter", text: "", kind: "truth", foundWith: null, objectiveId: null, found: false, reveal: "", revealSkill: null, revealDc: null, onFound: "" } as never) as DiscoveryId;
  sqliteJournal.add(RUN, milo, { discoveryId: clue }, { title: "A letter", text: "", created: 5 });
  assert.equal(db.prepare<[number], { run_id: number }>("SELECT run_id FROM run_journal_entries WHERE character_id = ?").get(milo)?.run_id, 1);
  assert.deepEqual(sqliteJournal.journal(two, milo).map((e) => e.title), ["A letter"], "the journal travels with the character");
  assert.deepEqual([sqliteJournal.revealedTo(RUN, clue), sqliteJournal.revealedTo(two, clue)], [[milo], []], "who learned it is the run's");

  // Whom an objective is for is the run's.
  const quest = sqliteStory.saveObjective(RUN, null, { characterIds: [], title: "Find the heir", description: "", success: "", successWithinDays: null, successCheck: "",
    failure: "", failureCheck: "", reward: "", rewardDiscoveryId: null, rewardScript: "", penalty: "", penaltyAfterDays: null, penaltyScript: "", revealed: false, detailsRevealed: false } as never);
  setObjectiveCharacters(RUN, quest, [milo]);
  setObjectiveCharacters(two, quest, [ivy as CharacterId]);
  assert.deepEqual([listObjectiveCharacters(RUN, quest), listObjectiveCharacters(two, quest)], [[milo], [ivy]]);
  assert.deepEqual([sqliteStory.objective(RUN, quest)?.characterIds, sqliteStory.objective(two, quest)?.characterIds], [[milo], [ivy]]);
});
