import { test } from "node:test";
import assert from "node:assert/strict";
import type { CharacterId, DiscoveryId, ObjectiveId } from "@tew/domain";
import type { JournalRepository } from "../journal.ts";
import type { CampaignScope } from "../scope.ts";

/** Characters, a discovery and an objective that exist (journal entries refer to them), fresh for each test. */
export type JournalFixtures = { characters: [CharacterId, CharacterId]; discovery: DiscoveryId; objective: ObjectiveId };

/** What every JournalRepository must do. `fixtures` gives each test characters, a discovery and an objective of its own. */
export function journalContract(name: string, repo: () => JournalRepository, scope: CampaignScope, fixtures: () => JournalFixtures): void {
  test(`${name}: an entry is written once per discovery or objective, newest first, with the campaign`, () => {
    const r = repo(), { characters: [ada], discovery, objective } = fixtures();
    assert.equal(r.add(scope, ada, { discoveryId: discovery }, { title: "The ledger", text: "Torn pages.", created: 10 }), true);
    assert.equal(r.add(scope, ada, { discoveryId: discovery }, { title: "The ledger again", text: "", created: 11 }), false, "once");
    assert.equal(r.add(scope, ada, { objectiveId: objective }, { title: "Find the heir", text: "Before winter.", created: 20 }), true);
    const j = r.journal(scope, ada);
    assert.deepEqual(j.map(({ id: _, ...e }) => e), [
      { campaignId: scope.campaignId, characterId: ada, discoveryId: null, objectiveId: objective, title: "Find the heir", text: "Before winter.", notes: "", created: 20 },
      { campaignId: scope.campaignId, characterId: ada, discoveryId: discovery, objectiveId: null, title: "The ledger", text: "Torn pages.", notes: "", created: 10 },
    ]);
    assert.deepEqual(r.entry(scope, j[1].id), j[1]);
  });

  test(`${name}: entries written at the same game time come newest first; another character's journal is their own`, () => {
    const r = repo(), { characters: [ada, bo], discovery, objective } = fixtures();
    r.add(scope, ada, { discoveryId: discovery }, { title: "First", text: "", created: 5 });
    r.add(scope, ada, { objectiveId: objective }, { title: "Second", text: "", created: 5 });
    assert.deepEqual(r.journal(scope, ada).map((e) => e.title), ["Second", "First"]);
    assert.deepEqual(r.journal(scope, bo), []);
  });

  test(`${name}: the player's notes are saved on an entry`, () => {
    const r = repo(), { characters: [ada], discovery } = fixtures();
    r.add(scope, ada, { discoveryId: discovery }, { title: "Clue", text: "", created: 1 });
    const [e] = r.journal(scope, ada);
    r.saveNotes(scope, e.id, "Ask the butler.");
    assert.equal(r.entry(scope, e.id)?.notes, "Ask the butler.");
  });

  test(`${name}: who a discovery has been revealed to`, () => {
    const r = repo(), { characters: [ada, bo], discovery } = fixtures();
    assert.deepEqual(r.revealedTo(scope, discovery), []);
    r.add(scope, bo, { discoveryId: discovery }, { title: "Clue", text: "", created: 1 });
    r.add(scope, ada, { discoveryId: discovery }, { title: "Clue", text: "", created: 2 });
    assert.deepEqual([...r.revealedTo(scope, discovery)].sort(), [ada, bo].sort());
  });
}
