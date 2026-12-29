import { test } from "node:test";
import assert from "node:assert/strict";
import { Diagram } from "@wanderlust/contracts/diagram";
import { entity, isaChoices, prune, row, step, takenProblem } from "../lib/diagram.ts";

test("what a block gives follows what's connected: dice, numbers, two lists, and an entity's kinds", () => {
  const item = entity("Item", 0, 0), armor = { ...entity("Armor", 0, 0, [{ ...row("Fields", "defense", "Dice formula"), fieldType: { kind: "primitive" as const, name: "Dice formula" as const } }]), kindOf: item.id }, rock = entity("Rock", 0, 0);
  const source = (type: string) => { const c = step("Constant", 0, 0); c.operation = "Read property"; c.rows[0].type = type; delete c.number; return c; };
  const one = source("Item"), list = source("Dice formula[]"), numbers = source("Number[]"), dice = { ...step("Constant", 0, 0), dice: "1d6 + 2" }, number = step("Constant", 0, 0);
  const isa = { ...step("Is a", 0, 0), isa: armor.id }, total = step("Total", 0, 0), join = step("Join lists", 0, 0), calc = step("Calculate", 0, 0);
  const to = (s: typeof one, t: typeof one, i = 0) => ({ id: s.id + t.id + i, source: s.id, sourceHandle: s.rows.find((r) => r.group === "Outputs")!.id, target: t.id, targetHandle: t.rows[i].id });
  const doc: Diagram = { version: 1, cards: [item, armor, rock, one, list, numbers, dice, number, isa, total, join, calc], wires: [to(one, isa), to(list, join), to(join, total), to(dice, calc), to(number, calc, 1)] };
  prune(doc);
  const type = (c: { id: string }) => doc.cards.find((x) => x.id === c.id)!.rows.filter((r) => r.name !== "false").at(-1)!.type;
  assert.deepEqual([type(isa), type(join), type(total), type(dice), type(calc)], ["Armor", "Dice formula[]", "Dice formula", "Dice formula", "Dice formula"]);
  assert.deepEqual(isaChoices(doc, isa).map((c) => c.name), ["Armor"]);
  assert.equal(Diagram.safeParse(doc).success, true, "it can be saved");
  assert.match(takenProblem(doc, numbers.rows[0], join, join.rows[1])!, /same thing/);
  assert.match(takenProblem(doc, one.rows[0], total, total.rows[0])!, /adds up a list/);
  assert.match(takenProblem(doc, one.rows[0], calc, calc.rows[0])!, /can't be calculated/);
  assert.equal(takenProblem(doc, numbers.rows[0], total, total.rows[0]), undefined);
});
