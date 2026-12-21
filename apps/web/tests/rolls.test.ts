import { test } from "node:test";
import assert from "node:assert/strict";
import { ROLL_WORDS, inLog, logLine, modeLabel, moreRolls, rollName, rollPrompt } from "../lib/runWords.ts";

test("F6c1: the old roll prompt's words", () => {
  assert.deepEqual([rollName("skill:perception"), rollName("attribute:intellect"), rollName("save:agility"), rollName("skill:sleight_of_hand")],
    ["a Perception check", "an Intellect check", "an Agility save", "a Sleight Of Hand check"]);
  assert.equal(rollPrompt({ name: "Wren", roll: "skill:perception", purpose: "" }), "Roll a Perception check for Wren");
  assert.equal(rollPrompt({ name: "Wren", roll: "save:agility", purpose: "Dodge the darts" }), "Dodge the darts");
  assert.deepEqual([moreRolls(0), moreRolls(1), moreRolls(2)], ["", "1 more roll after this one", "2 more rolls after this one"]);
  assert.deepEqual((["normal", "advantage", "disadvantage"] as const).map(modeLabel), ["No advantage", "Advantage", "Disadvantage"]);
  assert.equal(ROLL_WORDS.blind, "This is a blind roll for GM's eyes only");
  assert.deepEqual([ROLL_WORDS.roll, ROLL_WORDS.rolling, ROLL_WORDS.close], ["Roll", "Rolling…", "Close"]);
});

test("F6c1: the GM's log lines for rolls asked and rolled; put away isn't a line", () => {
  const e = (what: object) => ({ position: 1, at: "", gameTime: 0, by: null, visibility: "gm", what: { type: "roll", name: "Wren", roll: "skill:perception", blind: false, total: null, ...what } }) as never;
  assert.equal(logLine(e({ how: "asked" })), "Asked Wren for a Perception check");
  assert.equal(logLine(e({ how: "rolled", total: 14 })), "Wren rolled 14 on a Perception check");
  assert.equal(logLine(e({ how: "rolled", total: 9, blind: true, roll: "save:agility" })), "Wren rolled 9 on an Agility save (blind)");
  assert.deepEqual([inLog(e({ how: "asked" })), inLog(e({ how: "closed" }))], [true, false]);
});

test("F6c2: the old breakdown's words", async () => {
  const { modeNote, partFormula } = await import("../lib/runWords.ts");
  assert.deepEqual([modeNote("normal"), modeNote("advantage"), modeNote("disadvantage")],
    ["", "Advantage: roll the d20 twice and keep the higher.", "Disadvantage: roll the d20 twice and keep the lower."]);
  assert.deepEqual([partFormula("1d20", true), partFormula("2", false), partFormula("-1", false)], ["1d20", "+ 2", "− 1"]);
});

test("F6c3: the GM's line when a hazard lands (the old hazards.ts:70)", () => {
  const e = (what: object) => ({ position: 1, at: "", gameTime: 0, by: null, visibility: "gm", what: { type: "hazard", name: "Wren", what: "Spike pit", dormant: true, save: null, amount: 0, down: false, ...what } }) as never;
  assert.equal(logLine(e({ save: { attribute: "agility", total: 14, dc: 12, saved: true }, amount: 3 })), "Wren activates Spike pit: agility 14 vs DC 12 (saved); 3 damage.");
  assert.equal(logLine(e({ dormant: false, amount: 6, down: true })), "Wren walks into Spike pit: 6 damage, down.");
});
