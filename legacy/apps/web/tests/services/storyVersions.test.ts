import { test } from "node:test";
import assert from "node:assert/strict";
import type { DiscoveryId, ObjectiveId } from "@tew/domain";
import { SINGLE } from "@tew/services/scope";
import { sqliteStory } from "@/lib/db/storyRepository";
import { runScope } from "@/lib/db/worldsRepository";
import { listDiscoveries, listObjectives } from "@/lib/story";
import { pinCampaign, pinRun, publishCampaign, publishWorld } from "@/lib/db/versions";
import { item } from "../db/seed";

const page = SINGLE; // the story page: the campaign as it is now, with Run 1's state
const clue = { title: "Muddy boots", text: "Size 9.", kind: "truth" as const, foundWith: null, objectiveId: null, found: false, reveal: "", revealSkill: null, revealDc: null, onFound: "" };
const quest = { characterIds: [], title: "Find the thief", description: "", success: "", successWithinDays: null, successCheck: "", failure: "", failureCheck: "",
  reward: "", rewardDiscoveryId: null, rewardScript: "", penalty: "", penaltyAfterDays: null, penaltyScript: "", revealed: false, detailsRevealed: false };

test("a campaign's story is versioned; found, status and revealed are the run's", () => {
  item({ name: "Spade" });
  pinCampaign(1, publishWorld(1));
  const boots = sqliteStory.saveDiscovery(page, null, clue as never) as DiscoveryId;
  const thief = sqliteStory.saveObjective(page, null, quest as never) as ObjectiveId;
  pinRun(1, publishCampaign(1));
  const run = runScope(1); // play

  // Play finds the clue and settles the objective: the run's state.
  sqliteStory.setFound(run, boots, true);
  sqliteStory.setObjectiveRevealed(run, thief, true);
  sqliteStory.setObjectiveStatus(run, thief, "succeeded");
  assert.equal(sqliteStory.discovery(run, boots)?.found, true);
  assert.deepEqual([sqliteStory.objective(run, thief)?.status, sqliteStory.objective(run, thief)?.revealed], ["succeeded", true]);
  assert.equal(sqliteStory.discovery(page, boots)?.found, true, "the story page shows Run 1's state");

  // The campaign's GM rewrites the story after publishing: the run keeps the published words.
  sqliteStory.saveDiscovery(page, boots, { ...clue, title: "Muddy size 9 boots", found: true } as never);
  const ledger = sqliteStory.saveDiscovery(page, null, { ...clue, title: "A ledger" } as never) as DiscoveryId;
  sqliteStory.saveObjective(page, thief, { ...quest, title: "Catch the thief", revealed: true } as never);
  assert.equal(sqliteStory.discovery(run, boots)?.title, "Muddy boots");
  assert.ok(!sqliteStory.discoveries(run).some((d) => d.id === ledger));
  assert.equal(listObjectives()[0]?.title, "Find the thief", "play's default reads the run's pin");
  assert.ok(sqliteStory.discoveries(page).some((d) => d.id === ledger), "the story page has the rewrite");
  assert.equal(sqliteStory.objective(page, thief)?.title, "Catch the thief");

  // Updating brings the rewrite in; the run's state wins.
  pinRun(1, publishCampaign(1));
  assert.equal(sqliteStory.discovery(run, boots)?.title, "Muddy size 9 boots");
  assert.ok(listDiscoveries().some((d) => d.id === ledger));
  assert.equal(sqliteStory.discovery(run, ledger)?.found, false);
  assert.deepEqual([sqliteStory.objective(run, thief)?.title, sqliteStory.objective(run, thief)?.status], ["Catch the thief", "succeeded"]);
});
