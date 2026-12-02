import { test } from "node:test";
import assert from "node:assert/strict";
import { character, creatureKind, item, level } from "./seed";
import { addCreatureToken, placeCharacterToken } from "@/lib/db/tokens";
import { saveAction } from "@/lib/db/catalog";
import { getRoundPlan } from "@/lib/db/rounds";
import { saveEncounter } from "@/lib/db/encounters";
import { gearActions } from "@/lib/combat";
import { addPlanStep, tokenPlanner } from "@/lib/roundPlanServer";

const act = (name: string, o: object) => ({ name, description: "", roll: "normal", attack: "+2", damage: "1d4", damageType: "", radius: 0, split: false, boosts: [], rollGrants: [], durationAmount: 1, durationUnit: "", seconds: 2, rangeFt: 5, areaShape: "", areaFt: 0, saveDc: 12, saveAttr: "agility", saveHalf: true, areaLasts: false, areaFires: "end", targets: "anyone", targetWho: "", targetCount: "one", targetN: 1, effects: [], kind: "action", ...o }) as never;
const torch = item({ name: "Torch", slots: ["main hand"], hands: 1 });
saveAction(null, { item_id: torch }, act("Throw torch", { rangeFt: 30, damageType: "fire" }));
saveAction(null, { item_id: torch }, act("Bash", {}));

test("a ranged attack can be aimed at a spot (in range); a melee one can't", () => {
  const lv = level("Cellar"), id = character("Ada", { equipment: { "main hand": torch } });
  const me = placeCharacterToken(lv, id, 0, 0), rat = addCreatureToken(lv, creatureKind("Rat"), 9, 0);
  saveEncounter(lv, { round: 1, turn: 0, order: [{ token_id: me, initiative: 15 }, { token_id: rat, initiative: 8 }] });
  const use = (n: string) => gearActions(me).find((g) => g.name === n)!.id, p = () => tokenPlanner(me)!;
  assert.equal(addPlanStep(p(), { kind: "action", action: "attack", use: use("Bash"), aim: { col: 1.2, row: 0.7 } }), "Only a ranged attack can be aimed at a spot");
  assert.equal(addPlanStep(p(), { kind: "action", action: "attack", use: use("Throw torch"), aim: { col: 8.2, row: 0.3 } }), "Out of range (30 ft)");
  assert.equal(addPlanStep(p(), { kind: "action", action: "attack", use: use("Throw torch"), aim: { col: 4.2, row: 0.3 } }), null);
  const step = getRoundPlan(lv, me).plan.at(-1)!;
  assert.ok(step.kind === "action" && !step.target && step.aim?.col === 4.5 && step.aim.row === 0.5, JSON.stringify(step));
});
