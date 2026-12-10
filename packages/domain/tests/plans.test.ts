import { test } from "node:test";
import assert from "node:assert/strict";
import { u } from "./u.ts";
import { Improvisation, PlanStep, RoundPlan, UsableAction } from "../src/index.ts";

test("round plans: steps (a move, an action with what it needs), a plan, an improvisation", () => {
  const bow = UsableAction.parse({ id: u(1), name: "Lit arrow", seconds: 2, range: 12, attack: "+3", damage: "1d8", roll: "normal", damageType: "fire" });
  const steps = [PlanStep.parse({ kind: "move", to: { col: 3, row: 4 }, feet: 15 }), PlanStep.parse({ kind: "action", action: "attack", use: bow, aim: { col: 8.5, row: 4.5 } })];
  assert.equal(PlanStep.safeParse({ kind: "action", action: "fly" }).success, false, "only the actions there are");
  assert.equal(RoundPlan.parse({ campaignId: u(1), levelId: u(2), tokenId: u(3), steps, ready: false, rolled: 0 }).steps.length, 2);
  const i = Improvisation.parse({ id: u(4), campaignId: u(1), levelId: u(2), tokenId: u(3), intent: "throw the oil flask", status: "agreed",
    agreed: { name: "Throw oil", cost: "action", seconds: 2, roll: { type: "check", skill: "athletics", dc: 12 }, success: { kind: "narrative", text: "It smashes." },
      failure: { kind: "area", template: { shape: "circle", ft: 5 }, settings: { name: "Spilt oil", look: "oil", minutes: 0, flammable: true } } } });
  assert.equal(i.agreed?.failure?.kind, "area");
});
