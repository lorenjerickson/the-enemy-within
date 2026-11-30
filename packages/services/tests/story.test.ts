import { test } from "node:test";
import assert from "node:assert/strict";
import { calendarService } from "../src/calendar.ts";
import { storyService, type DiscoveryFields, type ObjectiveFields } from "../src/story.ts";
import type { CharacterId, DiscoveryId, ObjectiveId } from "@tew/domain";
import { journalContract } from "../src/contracts/journal.ts";
import { storyContract } from "../src/contracts/story.ts";
import { SINGLE } from "../src/scope.ts";
import { memoryJournal, memoryStory } from "./memoryStory.ts";

let n = 1000;
storyContract("memory story", memoryStory, SINGLE, () => [++n as CharacterId, ++n as CharacterId]);
journalContract("memory journal", memoryJournal, SINGLE, () => ({ characters: [++n as CharacterId, ++n as CharacterId], discovery: ++n as DiscoveryId, objective: ++n as ObjectiveId }));


const ada = 1 as CharacterId, bo = 2 as CharacterId, cy = 3 as CharacterId;
const clock = { gameTime: () => 42, setGameTime: () => {}, timers: () => [], saveTimers: () => {} };
const setup = () => {
  const story = memoryStory(), journal = memoryJournal();
  return { story, journal, s: storyService(story, journal, calendarService(clock), () => [ada, bo]) };
};
const d = (title: string, more: Partial<DiscoveryFields> = {}): DiscoveryFields =>
  ({ title, text: `${title} text`, kind: "truth", foundWith: null, objectiveId: null, found: false, reveal: "", revealSkill: null, revealDc: null, onFound: "", ...more });
const o = (title: string, more: Partial<ObjectiveFields> = {}): ObjectiveFields => ({
  characterIds: [], title, description: `${title} description`, success: "", successWithinDays: null, successCheck: "", failure: "", failureCheck: "",
  reward: "", rewardDiscoveryId: null, rewardScript: "", penalty: "", penaltyAfterDays: null, penaltyScript: "", revealed: false, detailsRevealed: false, ...more,
});

test("revealing a discovery: journals at the game time, found once, the objective it grants made known, its script returned", () => {
  const { s } = setup();
  const quest = s.saveObjective(SINGLE, null, o("Find the heir", { characterIds: [cy] }));
  const clue = s.saveDiscovery(SINGLE, null, d("A letter", { objectiveId: quest, onFound: "game.timers.start('heir')" }));
  assert.deepEqual(s.reveal(SINGLE, clue), { script: "game.timers.start('heir')", ran: 'Its "when found" script ran: ', failed: 'Its "when found" script failed: ' });
  assert.equal(s.discovery(SINGLE, clue)?.found, true);
  assert.equal(s.objective(SINGLE, quest)?.revealed, true);
  assert.deepEqual(s.journal(SINGLE, ada).map((e) => [e.title, e.created]), [["A letter", 42]]);
  assert.deepEqual(s.journal(SINGLE, cy).map((e) => e.title), ["Find the heir"], "the objective goes to whom it's for");
  assert.equal(s.reveal(SINGLE, clue, [cy]), null, "found already: no script again");
  assert.deepEqual(s.revealedTo(SINGLE, clue).sort(), [ada, bo, cy]);
});

test("whom an objective is for: its characters, or the whole party", () => {
  const { s } = setup();
  assert.deepEqual(s.recipients(SINGLE, s.saveObjective(SINGLE, null, o("Party"))), [ada, bo]);
  assert.deepEqual(s.recipients(SINGLE, s.saveObjective(SINGLE, null, o("Cy's", { characterIds: [cy] }))), [cy]);
});

test("settling: success reveals the reward discovery to those it's for, then its script, then the reward script, in order", () => {
  const { s } = setup();
  const reward = s.saveDiscovery(SINGLE, null, d("The will", { onFound: "game.vars.will = 1" }));
  const quest = s.saveObjective(SINGLE, null, o("Find the heir", { characterIds: [cy], rewardDiscoveryId: reward, rewardScript: "game.vars.gold = 10", penaltyScript: "game.vars.shame = 1" }));
  assert.deepEqual(s.settle(SINGLE, quest, "succeeded"), [
    { note: "The reward discovery was revealed to those it was for." },
    { script: "game.vars.will = 1", ran: 'Its "when found" script ran: ', failed: 'Its "when found" script failed: ' },
    { script: "game.vars.gold = 10", ran: "Reward script ran: ", failed: "Script error: " },
  ]);
  assert.equal(s.objective(SINGLE, quest)?.status, "succeeded");
  assert.deepEqual(s.journal(SINGLE, cy).map((e) => e.title), ["The will"]);
  assert.deepEqual(s.journal(SINGLE, ada), [], "only those it was for");
});

test("settling: failure gives the penalty script; reopening gives nothing; no scripts, no steps", () => {
  const { s } = setup();
  const quest = s.saveObjective(SINGLE, null, o("Hold the bridge", { penaltyScript: "game.vars.bridge = 0" }));
  assert.deepEqual(s.settle(SINGLE, quest, "failed"), [{ script: "game.vars.bridge = 0", ran: "Penalty script ran: ", failed: "Script error: " }]);
  assert.deepEqual(s.settle(SINGLE, quest, "open"), []);
  assert.deepEqual(s.settle(SINGLE, s.saveObjective(SINGLE, null, o("Plain")), "succeeded"), []);
});
