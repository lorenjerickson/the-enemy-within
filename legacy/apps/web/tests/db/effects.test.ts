import { test } from "node:test";
import assert from "node:assert/strict";
import { creature, item } from "./seed";
import { db } from "@/lib/db/connection";
import { getStandingEffects, listEffectInstances, listAuraPasses, removeEffectDef, setStandingEffects } from "@/lib/db/effects";
import { getEffectDef, listEffectDefs, saveEffectDef, settleEffects } from "@/lib/db/effectCatalog";
import { listActions, saveAction } from "@/lib/db/actions";
import { BUILTIN_EFFECTS, BUILTIN_PIECES } from "@tew/engine/builtinEffects";
import type { Modifier } from "@tew/engine/effects";
import { forRounds } from "@tew/engine/effects";

const json = (v: unknown) => JSON.stringify(v);
const insertEffect = (name: string, modifiers: Modifier[], builtin = "") => Number(db.prepare("INSERT INTO effects (name, description, modifiers, builtin) VALUES (?, '', ?, ?)").run(name, json(modifiers), builtin).lastInsertRowid);
const action = (effects: { id: number; on: "self" | "target" }[]) => {
  saveAction(null, { item_id: lantern }, { name: "Flash", description: "", roll: "normal", attack: null, damage: null, damageType: "", radius: 0, split: false, boosts: [], rollGrants: [], durationAmount: 1, durationUnit: "", seconds: 2, rangeFt: 5, areaShape: "", areaFt: 0, saveDc: 12, saveAttr: "agility", saveHalf: true, areaLasts: false, areaFires: "end", targets: "anyone", targetWho: "", targetCount: "one", targetN: 1, effects, kind: "action" } as never);
  return listActions({ item_id: lantern }).at(-1)!.id;
};
const lantern = item({ name: "Lantern", slots: ["off hand"] });

test("every built-in is seeded once, as a single effect lasting rounds", () => {
  for (const b of BUILTIN_EFFECTS) {
    const found = listEffectDefs({ worldId: 1 }).filter((e) => e.builtin === b.key);
    assert.equal(found.length, 1, b.key);
    assert.notEqual(found[0].duration, "permanent");
  }
});

test("saving an effect keeps lifecycle fields it isn't given; removing one from the catalog: uses with a copy keep it, older ones without lose it", () => {
  const id = saveEffectDef(null, { name: "Hasted", description: "", modifiers: [{ kind: "speed", factor: 2 }], ...forRounds(10), concentration: true });
  saveEffectDef(id, { name: "Hasted!", description: "Quick", modifiers: [{ kind: "speed", factor: 2 }] });
  const e = getEffectDef(id)!;
  assert.deepEqual([e.name, e.concentration, e.duration], ["Hasted!", true, { n: 10, unit: "rounds" }]);
  const a = action([{ id, on: "self" }]);
  setStandingEffects({ item_id: lantern }, [...getStandingEffects({ item_id: lantern }), id]);
  removeEffectDef(id);
  assert.deepEqual(listActions({ item_id: lantern }).find((x) => x.id === a)!.effects, [], "saved before copies: no copy to keep");
  assert.ok(getStandingEffects({ item_id: lantern }).includes(id), "the lantern's own copy stays (backlog W)");
});
