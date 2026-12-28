import assert from "node:assert/strict";
import test from "node:test";
import { anywayWords, roundWords, tieWords, tooLong, usedWords, waitingWords } from "../lib/encounter";

const who = (name: string, ready: boolean, planned = 0) => ({ token: name, name, ready, planned, mine: false, order: null });
const e = { round: 2, seconds: 6, second: null, waits: false, deciding: false, tie: null, who: [who("Ada", true, 3), who("Ben", false), who("Cy", false, 2), who("Di", false)],
  plan: [{ id: "a", words: "Strike", gave: [], from: 0, seconds: 4, fits: true }, { id: "b", words: "Strike", gave: [], from: 4, seconds: 4, fits: false }, { id: "c", words: "Shove", gave: [], from: 8, seconds: 1, fits: false }] };
test("a round in words: who's ready, who it waits for, who'll do nothing, and what won't fit", () => {
  assert.equal(roundWords(e), "Round 2 · 1 of 4 ready");
  assert.equal(waitingWords(e), "Waiting on Ben, Cy and Di.");
  assert.equal(anywayWords(e), "Ben and Di will do nothing this round. Cy will do what they've planned so far.");
  assert.equal(usedWords(e), "9 of 6 seconds planned");
  assert.deepEqual(e.plan.map((p) => tooLong(p, e)), ["", "Only 2 of its 4 seconds fit, so it will be abandoned.", "The round will be over before this begins."]);
  assert.equal(roundWords({ ...e, second: 3 }), "Round 2 · second 3 of 6");
  assert.equal(waitingWords({ ...e, second: 3, waits: true }), "Waiting for a roll or an answer.");
});
test("a draw in words: what the GM is asked, and what everyone else sees", () => {
  const on = (...names: string[]) => ({ id: "t", over: "the same spot", who: names.map((name) => ({ token: name, name, words: "Walk" })) });
  assert.equal(tieWords(on("Ada", "Ben")), "Ada and Ben both want the same spot in the same second. Who goes first?");
  assert.equal(tieWords(on("Ada", "Ben", "Cy")), "Ada, Ben and Cy all want the same spot in the same second. Who goes first?");
  assert.equal(roundWords({ ...e, round: 1, second: 0, seconds: 6, waits: true, deciding: true }), "Round 1 · second 1 of 6");
  assert.equal(waitingWords({ ...e, second: 1, waits: true, deciding: true }), "The GM is deciding who goes first.");
  assert.equal(waitingWords({ ...e, second: 1, waits: true, deciding: true, tie: on("Ada", "Ben") }), "It’s up to you who goes first.");
});
