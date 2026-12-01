import { test } from "node:test";
import assert from "node:assert/strict";
import { creatureKind, item } from "./seed";
import { db } from "@/lib/db/connection";
import { getEffectDef, getStandingEffects, listAfflictions, listAuraPasses, listEffectDefs, removeEffectDef, saveEffectDef, settleEffects, setStandingEffects } from "@/lib/db/effects";
import { listActions, saveAction } from "@/lib/db/catalog";
import { BUILTIN_EFFECTS, BUILTIN_PIECES } from "@/lib/builtinConditions";
import type { Modifier } from "@/lib/conditions";

const json = (v: unknown) => JSON.stringify(v);
const insertEffect = (name: string, modifiers: Modifier[], builtin = "") => Number(db.prepare("INSERT INTO effects (name, description, modifiers, builtin) VALUES (?, '', ?, ?)").run(name, json(modifiers), builtin).lastInsertRowid);
const action = (conditions: { id: number; on: "self" | "target" }[]) => {
  saveAction(null, { item_id: lantern }, { name: "Flash", description: "", roll: "normal", attack: null, damage: null, damage_type: "", radius: 0, split: 0, boosts: [], roll_grants: [], duration_amount: 1, duration_unit: "", seconds: 2, range_ft: 5, area_shape: "", area_ft: 0, save_dc: 12, save_attr: "agility", save_half: 1, area_lasts: 0, area_fires: "end", targets: "anyone", target_who: "", target_count: "one", target_n: 1, conditions, kind: "action" } as never);
  return listActions({ item_id: lantern }).at(-1)!.id;
};
const lantern = item({ name: "Lantern", slots: ["off hand"] });

/** A catalog as it was before effects had lifecycles: built-ins made of shared pieces, and the GM's own conditions. */
test("every built-in is seeded once, as a single effect lasting rounds", () => {
  for (const b of BUILTIN_EFFECTS) {
    const found = listEffectDefs().filter((e) => e.builtin === b.key);
    assert.equal(found.length, 1, b.key);
    assert.equal(found[0].duration, "rounds");
  }
});

test("saving an effect keeps lifecycle fields it isn't given; removing one from the catalog: uses with a copy keep it, older ones without lose it", () => {
  const id = saveEffectDef(null, { name: "Hasted", description: "", modifiers: [{ kind: "speed", factor: 2 }], rounds: 10, concentration: true });
  saveEffectDef(id, { name: "Hasted!", description: "Quick", modifiers: [{ kind: "speed", factor: 2 }] });
  const e = getEffectDef(id)!;
  assert.deepEqual([e.name, e.rounds, e.concentration, e.duration], ["Hasted!", 10, true, "rounds"]);
  const a = action([{ id, on: "self" }]);
  setStandingEffects({ item_id: lantern }, [...getStandingEffects({ item_id: lantern }), id]);
  removeEffectDef(id);
  assert.deepEqual(listActions({ item_id: lantern }).find((x) => x.id === a)!.conditions, [], "saved before copies: no copy to keep");
  assert.ok(getStandingEffects({ item_id: lantern }).includes(id), "the lantern's own copy stays (backlog W)");
});
