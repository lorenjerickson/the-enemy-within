import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId, CharacterId } from "@tew/domain";
import { journalContract } from "@tew/services/contracts/journal";
import { storyContract } from "@tew/services/contracts/story";
import { SINGLE } from "@tew/services/scope";
import { sqliteJournal } from "@/lib/db/journalRepository";
import { sqliteStory } from "@/lib/db/storyRepository";
import { db } from "@/lib/db/connection";
import { character, creature, RUN } from "./seed";

let n = 0;
const two = (): [CharacterId, CharacterId] => [character(`Story ${++n}`) as CharacterId, character(`Story ${++n}`) as CharacterId];
const blankDiscovery = { text: "", kind: "truth", foundWith: null, objectiveId: null, found: false, reveal: "", revealSkill: null, revealDc: null, onFound: "" } as const;
const blankObjective = {
  characterIds: [], description: "", success: "", successWithinDays: null, successCheck: "", failure: "", failureCheck: "", reward: "",
  rewardDiscoveryId: null, rewardScript: "", penalty: "", penaltyAfterDays: null, penaltyScript: "", revealed: false, detailsRevealed: false,
};

storyContract("SQLite story", () => sqliteStory, SINGLE, two);
journalContract("SQLite journal", () => sqliteJournal, RUN, () => ({
  characters: two(),
  discovery: sqliteStory.saveDiscovery(SINGLE, null, { title: `Clue ${++n}`, ...blankDiscovery }),
  objective: sqliteStory.saveObjective(SINGLE, null, { title: `Task ${++n}`, ...blankObjective }),
}));

test("SQLite story and journal: only today's campaign until Phase 5; a journal needs a run that's there", () => {
  const other = { ...SINGLE, campaignId: 2 as CampaignId };
  assert.throws(() => sqliteStory.discoveries(other));
  assert.throws(() => sqliteJournal.journal({ ...RUN, campaignId: 2 as CampaignId }, 1 as CharacterId), /No run/);
});

test("SQLite story: where a discovery is found is kept (a location, a character or an item)", () => {
  const ada = Number(db.prepare("INSERT INTO campaign_characters (campaign_id, creature_id, own) VALUES (1, ?, json_object('name', 'Ada'))").run(creature("Human")).lastInsertRowid) as CharacterId; // one of the campaign's
  const id = sqliteStory.saveDiscovery(SINGLE, null, { title: "Ada's secret", ...blankDiscovery, foundWith: { kind: "character", id: ada } });
  assert.deepEqual(sqliteStory.discovery(SINGLE, id)?.foundWith, { kind: "character", id: ada });
});
