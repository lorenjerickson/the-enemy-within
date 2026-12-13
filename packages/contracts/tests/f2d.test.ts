import { test } from "node:test";
import assert from "node:assert/strict";
import { ChangeCreature, CreateCreature, Kind, NEW_CREATURE } from "../src/index.ts";

const rat = { ...NEW_CREATURE, name: "Rat", type: "beast", height: 0.3, health: "1d4" } as const;
const sword = "01a26ca5-98fb-7780-89d5-034cea989890";

test("a creature with its equipment, copies and speeds reads; creature is a kind", () => {
  const r = CreateCreature.safeParse({ fields: { ...rat, equipment: { "main hand": sword, head: null }, effects: [{ from: "", effect: { name: "Keen nose", description: "", rules: [], duration: "permanent", applySaveAttr: "", applySaveDc: 0, applySaveOutcome: "negates", saveAttr: "", saveDc: 0, saveWhen: "end", saveAction: false, endsOnDamage: false, endsOnAttack: false, endsOnTrigger: false, concentration: false, reapply: "refresh", stackLimit: 0 } }] } });
  assert.ok(r.success, r.success ? "" : r.error.message);
  assert.equal(r.data!.fields.equipment["main hand"], sword);
  assert.ok(Kind.options.includes("creature"));
  assert.ok(ChangeCreature.safeParse({ fields: { height: 2 } }).success);
});

test("out of range, missing or unknown is refused", () => {
  assert.ok(!CreateCreature.safeParse({ fields: { ...rat, name: " " } }).success);
  assert.ok(!CreateCreature.safeParse({ fields: { ...rat, height: 0 } }).success);
  assert.ok(!CreateCreature.safeParse({ fields: { ...rat, attributes: { ...rat.attributes, might: 21 } } }).success);
  const { flying: _, ...noFlying } = rat.movement;
  assert.ok(!CreateCreature.safeParse({ fields: { ...rat, movement: noFlying } }).success);
  assert.ok(!CreateCreature.safeParse({ fields: { ...rat, equipment: { tail: sword } } }).success);
  assert.ok(!CreateCreature.safeParse({ fields: { ...rat, image: "a-path.png" } }).success);
});
