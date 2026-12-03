import { test } from "node:test";
import assert from "node:assert/strict";
import { creature, level } from "./seed";
import { addLastingArea, getLastingArea } from "@/lib/levelHazards";
import { addCreatureToken } from "@/lib/db/tokens";
import { tokenHealth } from "@/lib/health";
import { tryGameScript } from "@/lib/game";
import { UNTIL_REMOVED, areaFromDrawn } from "@/lib/aoe";
import type { Hazard } from "@/lib/hazards";
import "@/app/(play)/play/mapTriggers"; // how hazards play out (registered for scripts)

const fire = (o: Partial<Hazard> = {}): Omit<Hazard, "id"> => ({ effectsWhenEnds: "ends",
  name: "Fire wall", look: "fire", area: areaFromDrawn({ shape: "rect", x: 2, y: 0, w: 2, h: 1 }), drawn: true, ends: UNTIL_REMOVED,
  damage: "5", damageType: "fire", save: "agility", dc: 99, half: false, fires: ["inside"], deactivated: true, ...o,
});

test("scripts: game.locations.current.hazards switches one on (catching whoever is in it), reads who's inside, activates one", () => {
  const lv = level(), rat = addCreatureToken(lv, creature("Rat", { health: "20" }), 2, 0), hp = tokenHealth(rat)!.current;
  const id = addLastingArea(lv, fire());
  const here = "game.locations.current.hazards['fire wall']";
  const r = tryGameScript(`${here}.on = true\n${here}.inside.count`, lv);
  assert.equal(r.ok && r.value, "1", JSON.stringify(r));
  assert.equal(!!(getLastingArea(id) as Hazard).deactivated, false);
  assert.equal(tokenHealth(rat)!.current, hp - 5, "caught as it came on");
  assert.equal(tryGameScript(`${here}.on = false`, lv).ok, true);
  assert.equal(!!(getLastingArea(id) as Hazard).deactivated, true);
  const trap = addLastingArea(lv, fire({ name: "Dart trap", deactivated: false, activation: "dormant", activatedBy: ["enter"], activeFor: "instant", often: "always", damage: "3", damageType: "piercing" }));
  assert.equal(tryGameScript("game.locations.current.hazards['dart trap'].activate()", lv).ok, true);
  assert.equal(tokenHealth(rat)!.current, hp - 8, "set off: the darts");
  assert.ok(getLastingArea(trap));
  const offTrap = addLastingArea(lv, fire({ name: "Spikes", deactivated: true, activation: "dormant", activatedBy: ["enter"], activeFor: "instant", often: "always", damage: "2", damageType: "piercing" }));
  assert.equal(tryGameScript("game.locations.current.hazards['spikes'].activate()", lv).ok, true);
  assert.equal(!!(getLastingArea(offTrap) as Hazard).deactivated, false, "activate() switches it on");
  assert.equal(tokenHealth(rat)!.current, hp - 10, "and the trap springs");
});
