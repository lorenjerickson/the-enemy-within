import { test } from "node:test";
import assert from "node:assert/strict";
import { Discovery, Objective, ScriptTrigger, Timer } from "../src/index.ts";

test("story: a discovery (found with one thing, or none), an objective, an ON trigger, a timer", () => {
  const clue = { id: 1, storyId: 1, title: "A torn letter", text: "", kind: "rumor", foundWith: { kind: "item", id: 7 }, objectiveId: null, found: false, reveal: "", revealSkill: "investigation", revealDc: 13, onFound: "" };
  assert.equal(Discovery.parse(clue).foundWith?.kind, "item");
  assert.equal(Discovery.safeParse({ ...clue, kind: "lie" }).success, false, "truth, rumour or belief");
  assert.equal(Discovery.safeParse({ ...clue, storyId: undefined }).success, false, "a discovery belongs to a story");
  const o = Objective.parse({ id: 2, storyId: 1, characterIds: [], title: "Find Holmes", description: "", success: "", successWithinDays: 3, successCheck: "", failure: "", failureCheck: "",
    reward: "", rewardDiscoveryId: 1, rewardScript: "", penalty: "", penaltyAfterDays: null, penaltyScript: "", status: "open", revealed: true, detailsRevealed: false });
  assert.equal(o.status, "open");
  assert.equal(ScriptTrigger.parse({ id: 3, campaignId: 1, prelude: [], condition: "game.vars.x", action: "", watches: { H: 3 }, levelId: null, created: 0, heldAtLastCheck: false, fired: null, error: null }).watches.H, 3);
  assert.equal(Timer.parse({ campaignId: 1, name: "fuse", started: 10, duration: null }).duration, null);
});
