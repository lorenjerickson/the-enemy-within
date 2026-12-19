import { test } from "node:test";
import assert from "node:assert/strict";
import { holdReason, logLine, pingWords } from "../lib/runWords.ts";

test("F6b3: why a walk was held, and the log's lines for holds and how the GM settled them", () => {
  assert.equal(holdReason({ kind: "trigger", name: "Pressure plate" }), "set off the trigger Pressure plate");
  assert.equal(holdReason({ kind: "hazard", name: "Spike pit" }), "entered the hazard Spike pit");
  assert.equal(holdReason({ kind: "link", name: "Cellar" }), "reached the way to Cellar");
  assert.equal(holdReason({ kind: "seen", name: "Guard and Guard 2" }), "saw Guard and Guard 2");
  const line = (what: unknown) => logLine({ what } as never);
  assert.equal(line({ type: "held", name: "Wren", cause: { kind: "trigger", name: "Pressure plate" } }), "Wren was held for you: set off the trigger Pressure plate");
  assert.equal(line({ type: "settled", name: "Wren", how: "carry-on", note: "" }), "Wren carried on");
  assert.equal(line({ type: "settled", name: "Wren", how: "stop", note: "" }), "Wren stopped there");
  assert.equal(line({ type: "settled", name: "Guard", how: "step-in", note: "The guard falls in." }), "You stepped in for Guard: The guard falls in.");
});

test("F6b4a: the log's lines for a level link reached, and Go or Stay", () => {
  const line = (what: unknown) => logLine({ what } as never);
  assert.equal(line({ type: "level-link", name: "Wren", how: "reached", to: "Cellar" }), "Wren reached the way to Cellar");
  assert.equal(line({ type: "level-link", name: "Wren", how: "went", to: "Cellar" }), "Wren went to Cellar");
  assert.equal(line({ type: "level-link", name: "Wren", how: "stayed", to: "Cellar" }), "Wren stayed");
});

test("F6b4b: a ping in the log, and as a screen reader says it on the map", () => {
  assert.equal(logLine({ what: { type: "pinged", name: "Wren" } } as never), "Wren pinged a spot");
  assert.equal(pingWords("GM"), "GM pinged here");
});
