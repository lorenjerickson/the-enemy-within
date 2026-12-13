import { test } from "node:test";
import assert from "node:assert/strict";
import { ChangeRank, CreateProfession, CreateRank, Kind } from "../src/index.ts";

const prof = "01a26ca5-98fb-7780-89d5-034cea989890";
const beatCop = "01a26ca5-98fb-7780-89d5-034cea989891";
const badge = "01a26ca5-98fb-7780-89d5-034cea989892";
const detective = { name: "Detective", description: "", profession: prof, follows: [beatCop], modifiers: [{ target: "attribute:intellect", value: "+1" }, { target: "damage", value: "1d4" }], startsWith: [badge], actions: [] };

test("a profession comes with its first rank; a rank with its chain, modifiers and items reads; both are kinds", () => {
  assert.ok(CreateProfession.safeParse({ fields: { name: "Law Enforcement", description: "" }, firstRank: "Beat Cop" }).success);
  const r = CreateRank.safeParse({ fields: detective });
  assert.ok(r.success, r.success ? "" : r.error.message);
  assert.deepEqual(r.data!.fields.follows, [beatCop]);
  assert.ok(Kind.options.includes("profession") && Kind.options.includes("rank"));
  assert.ok(ChangeRank.safeParse({ fields: { follows: [] } }).success);
});

test("a missing first rank, an unknown target or a bad reference is refused", () => {
  assert.ok(!CreateProfession.safeParse({ fields: { name: "Law Enforcement", description: "" }, firstRank: " " }).success);
  assert.ok(!CreateRank.safeParse({ fields: { ...detective, modifiers: [{ target: "luck", value: "+1" }] } }).success);
  assert.ok(!CreateRank.safeParse({ fields: { ...detective, modifiers: [{ target: "attribute:luck", value: "+1" }] } }).success);
  assert.ok(!CreateRank.safeParse({ fields: { ...detective, follows: ["beat-cop"] } }).success);
  assert.ok(!CreateRank.safeParse({ fields: { ...detective, profession: undefined } }).success);
});
