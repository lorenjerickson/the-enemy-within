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
