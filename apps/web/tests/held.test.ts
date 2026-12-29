import assert from "node:assert/strict";
import { test } from "node:test";
import type { HeldBlank } from "@wanderlust/contracts";
import { typedFrom, valuesFrom } from "../lib/held.ts";

const blank = (key: string, type: HeldBlank["type"], more: Partial<HeldBlank> = {}): HeldBlank => ({ key, label: key, type, holds: "", choices: [], many: false, keys: null, starts: null, ...more });
const blanks = [blank("name", "text"), blank("strength", "number", { starts: 10 }), blank("inspired", "yes-no"), blank("scores", "number", { keys: ["STR", "DEX"], starts: { STR: 10 } }), blank("tongues", "text", { many: true }), blank("skills", null)];

test("a new one's form shows what its entity starts as", () => {
  assert.deepEqual(typedFrom(blanks, {}), { name: "", strength: "10", inspired: "", scores: { STR: "10", DEX: "" }, tongues: [] });
});

test("everything on the form is saved: cleared is nothing, no and 0 are values, an empty place in a list isn't there", () => {
  const values = valuesFrom(blanks, { name: "Annika", strength: "", inspired: "no", scores: { STR: "0", DEX: "" }, tongues: ["Elvish", ""] });
  assert.deepEqual(values, { name: "Annika", strength: null, inspired: false, scores: { STR: 0, DEX: null }, tongues: ["Elvish"] });
  assert.deepEqual(typedFrom(blanks, values), { name: "Annika", strength: "", inspired: "no", scores: { STR: "0", DEX: "" }, tongues: ["Elvish"] }, "what was cleared stays cleared");
});
