import assert from "node:assert/strict";
import test from "node:test";
import { anywayWords, roundWords, tooLong, usedWords, waitingWords } from "../lib/encounter";

const who = (name: string, ready: boolean, planned = 0) => ({ token: name, name, ready, planned, mine: false, order: null });
const e = { round: 2, seconds: 6, second: null, waits: false, who: [who("Ada", true, 3), who("Ben", false), who("Cy", false, 2), who("Di", false)],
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
