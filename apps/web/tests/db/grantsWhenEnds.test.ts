import { test } from "node:test";
import assert from "node:assert/strict";
import { creature, item } from "./seed";
import { getStandingUses, setStandingEffects } from "@/lib/db/effects";
import { saveEffectDef } from "@/lib/db/effectCatalog";

const warded = saveEffectDef(null, { name: "Warded", description: "", modifiers: [{ kind: "boost", target: "defense", value: "+1" }], duration: "permanent" });

test("an item's effect says what happens when it's unequipped: a new one 'ends', a kept one keeps its answer; a creature's says nothing (innate) (E6-4b)", () => {
  const ring = item({ name: "Ring", type: "utility" }), rat = creature("Grant rat");
  setStandingEffects({ item_id: ring }, [warded]);
  assert.equal(getStandingUses({ item_id: ring })[0].whenEnds, "ends");
  setStandingEffects({ item_id: ring }, [{ id: warded, whenEnds: "runs" }]);
  setStandingEffects({ item_id: ring }, [warded]);
  assert.equal(getStandingUses({ item_id: ring })[0].whenEnds, "runs", "kept");
  setStandingEffects({ creature_id: rat }, [warded]);
  assert.equal(getStandingUses({ creature_id: rat })[0].whenEnds, undefined);
});

test("unequipping an item: its effects that say 'runs' go on the token with their own duration; 'ends' ones don't (E6-5d)", async () => {
  const { level } = await import("./seed");
  const { addCreatureToken } = await import("@/lib/db/tokens");
  const { listEffectInstances } = await import("@/lib/db/effects");
  const { afterUnequipping } = await import("@/lib/unequipping");
  const smoky = saveEffectDef(null, { name: "Smoky", description: "", modifiers: [{ kind: "boost", target: "defense", value: "+1" }], duration: { n: 3, unit: "minutes" } });
  const pipe = item({ name: "Pipe", type: "utility" }), cane = item({ name: "Cane", type: "utility" });
  setStandingEffects({ item_id: pipe }, [{ id: smoky, whenEnds: "runs" }]);
  setStandingEffects({ item_id: cane }, [{ id: warded, whenEnds: "ends" }]);
  const lv = level("Unequip"), tok = addCreatureToken(lv, creature("Smoker"), 0, 0);
  assert.deepEqual(afterUnequipping([tok], { "main hand": pipe, "off hand": cane }, {}), ["Smoky"]);
  assert.deepEqual(listEffectInstances(lv).get(tok)?.map((a) => [a.effect.name, a.roundsLeft]), [["Smoky", 30]]);
});

test("a creature token's refit or used-up item goes through saveRefit: its 'runs' effects stay on (E6-5d-2)", async () => {
  const { level } = await import("./seed");
  const { addCreatureToken } = await import("@/lib/db/tokens");
  const { listEffectInstances } = await import("@/lib/db/effects");
  const { saveRefit } = await import("@/lib/combat");
  const { db } = await import("@/lib/db/connection");
  const glow = saveEffectDef(null, { name: "Afterglow", description: "", modifiers: [{ kind: "boost", target: "defense", value: "+1" }], duration: { n: 2, unit: "rounds" } });
  const lamp = item({ name: "Lamp", type: "utility" });
  setStandingEffects({ item_id: lamp }, [{ id: glow, whenEnds: "runs" }]);
  const lv = level("Refit"), tok = addCreatureToken(lv, creature("Lamplighter"), 0, 0);
  db.prepare("UPDATE map_tokens SET equipment = ? WHERE id = ?").run(JSON.stringify({ "main hand": lamp }), tok);
  saveRefit(tok, { "main hand": null });
  assert.deepEqual(listEffectInstances(lv).get(tok)?.map((a) => [a.effect.name, a.roundsLeft]), [["Afterglow", 2]]);
});

test("switching a hazard off or removing it ends its effects on whoever is inside as if they'd left: 'runs' ones stay (E6-5)", async () => {
  const { level } = await import("./seed");
  const { addCreatureToken } = await import("@/lib/db/tokens");
  const { addEffectInstance, listEffectInstances } = await import("@/lib/db/effects");
  const { addLastingArea, removeLastingArea, setLastingAreaOff } = await import("@/lib/levelHazards");
  const { areaFromDrawn, UNTIL_REMOVED } = await import("@/lib/aoe");
  const { getEffectDef } = await import("@/lib/db/effectCatalog");
  const choke = saveEffectDef(null, { name: "Choking", description: "", modifiers: [{ kind: "boost", target: "defense", value: "-1" }], duration: { n: 3, unit: "rounds" } });
  const lv = level("Hazard off"), tok = addCreatureToken(lv, creature("Breather"), 0, 0);
  const fog = (whenEnds: "ends" | "runs") => addLastingArea(lv, { effectsWhenEnds: whenEnds, name: "Fog", look: "fog", area: areaFromDrawn({ shape: "rect", x: 0, y: 0, w: 2, h: 2 }), damage: null, dc: 99, save: "agility", half: false, ends: UNTIL_REMOVED, fires: ["inside"] });
  const ends = fog("ends"), runs = fog("runs");
  addEffectInstance(lv, tok, getEffectDef(choke)!, null, { area: ends, whenEnds: "ends" });
  setLastingAreaOff(ends, true);
  assert.deepEqual(listEffectInstances(lv).get(tok) ?? [], [], "switched off: it ends");
  addEffectInstance(lv, tok, getEffectDef(choke)!, null, { area: runs, whenEnds: "runs" });
  removeLastingArea(runs);
  assert.deepEqual(listEffectInstances(lv).get(tok)?.map((a) => [a.effect.name, a.area, a.roundsLeft]), [["Choking", undefined, 3]], "removed: it runs its own duration");
});
