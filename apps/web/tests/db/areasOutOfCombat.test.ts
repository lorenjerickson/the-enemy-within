import { forRounds } from "@tew/engine/effects";
import { test } from "node:test";
import assert from "node:assert/strict";
import { character, level, RUN } from "./seed";
import { addVfx } from "./mapSetup";
import { addLastingArea, listHazards, spreadFire, getLastingArea, listLastingAreas } from "@/lib/levelHazards";
import { sqliteUsers } from "@/lib/db/usersRepository";
import { db } from "@/lib/db/connection";
import { listEffectInstances } from "@/lib/db/effects";
import { effectToApply, saveEffectDef } from "@/lib/db/effectCatalog";
import { getOpenRollRequest } from "@/lib/db/rolls";
import { getGameTime } from "@/lib/db/calendar";
import { placeCharacterToken } from "@/lib/tokens";
import { tokenHealth } from "@/lib/health";
import { walkRoute } from "@/app/(play)/play/walk";
import { catchInArea } from "@/app/(play)/play/areas";
import { fireTrigger } from "@/app/(play)/play/mapTriggers";
import { UNTIL_REMOVED, areaFromDrawn, inArea, playersSee, type LastingArea } from "@/lib/aoe";

const wall = (o: Partial<Omit<LastingArea, "id">> = {}): Omit<LastingArea, "id"> => ({ effectsWhenEnds: "ends",
  name: "Fire wall", look: "fire", area: { shape: "line", origin: { x: 3.5, y: -2 }, dir: Math.PI / 2, size: 10 }, damage: "6", dc: 40, save: "agility", half: true, ends: getGameTime(RUN) + 10, ...o,
});
const row = (y: number, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => ({ x: from + i, y }));

test("out of combat, walking into a lasting area (a fire wall left after a fight) burns: its save, damage, effects; told how bad", () => {
  const lv = level();
  const slowed = effectToApply(saveEffectDef(null, { name: "Scorched", description: "", modifiers: [{ kind: "speed", factor: 0.5 }], ...forRounds(3) }))!;
  addLastingArea(lv, wall({ effects: [slowed] }));
  const tok = placeCharacterToken(lv, character("Annis", { health: "20" }), 1, 1);
  const w = walkRoute(lv, tok, row(1, 1, 6));
  assert.equal(tokenHealth(tok)!.current, 14, "caught once crossing it (DC 40: no save)");
  assert.ok(w.told.some((t) => /You walk into Fire wall! You're hurt: moderate \(-6\), you're scorched/.test(t)), w.told.join(" | "));
  assert.ok(listEffectInstances(lv).get(tok)?.some((a) => a.effect.name === "Scorched"));
});

test("a save for half; starting inside it or walking along inside it isn't coming into it; an expired one does nothing", () => {
  const lv = level();
  addLastingArea(lv, wall({ dc: 1 })); // always saved: half of 6
  const a = placeCharacterToken(lv, character("Bram", { health: "20" }), 1, 1);
  walkRoute(lv, a, row(1, 1, 5));
  assert.equal(tokenHealth(a)!.current, 17);
  const b = placeCharacterToken(lv, character("Cole", { health: "20" }), 3, 0);
  walkRoute(lv, b, [{ x: 3, y: 0 }, { x: 3, y: 1 }, { x: 3, y: 2 }]);
  assert.equal(tokenHealth(b)!.current, 20, "already in it");
  const lv2 = level();
  addLastingArea(lv2, wall({ ends: getGameTime(RUN) - 1 }));
  const c = placeCharacterToken(lv2, character("Dee", { health: "20" }), 1, 1);
  walkRoute(lv2, c, row(1, 1, 5));
  assert.equal(tokenHealth(c)!.current, 20, "burnt out");
});


test("areas the GM draws: a rectangle, circle or line drawn as on the Traps layer; a rectangle catches what's inside it", () => {
  const r = areaFromDrawn({ shape: "rect", x: 2, y: 1, w: 3, h: 2 });
  assert.equal(inArea(r, { x: 2.5, y: 1.5 }), true);
  assert.equal(inArea(r, { x: 4.9, y: 2.9 }), true);
  assert.equal(inArea(r, { x: 5.5, y: 1.5 }), false);
  assert.equal(inArea(areaFromDrawn({ shape: "circle", x: 0, y: 0, r: 2 }), { x: 1, y: 1 }), true);
  assert.equal(inArea(areaFromDrawn({ shape: "line", x1: 0, y1: 0.5, x2: 6, y2: 0.5 }), { x: 3.5, y: 0.5 }), true);
  const lv = level();
  addLastingArea(lv, { effectsWhenEnds: "ends", name: "Acid pool", look: "fog", area: r, damage: "4", dc: 40, save: "agility", half: true, ends: UNTIL_REMOVED, fires: ["enter"], drawn: true });
  const tok = placeCharacterToken(lv, character("Eve", { health: "20" }), 0, 1);
  walkRoute(lv, tok, row(1, 0, 3));
  assert.equal(tokenHealth(tok)!.current, 16);
});

test("out of combat: a 'stays in it' area's effects come off as they walk out; a 'leaves it' area catches them leaving, not coming in", () => {
  const lv = level();
  const slippery = effectToApply(saveEffectDef(null, { name: "Slippery", description: "", modifiers: [{ kind: "speed", factor: 0.5 }], ...forRounds(5) }))!;
  addLastingArea(lv, { effectsWhenEnds: "ends", name: "Oil slick", look: "fog", area: areaFromDrawn({ shape: "rect", x: 2, y: 0, w: 2, h: 3 }), damage: null, dc: 40, save: "agility", half: true, ends: UNTIL_REMOVED, fires: ["inside"], effects: [slippery], drawn: true });
  const tok = placeCharacterToken(lv, character("Finn", { health: "20" }), 0, 1);
  walkRoute(lv, tok, row(1, 0, 2));
  assert.ok(listEffectInstances(lv).get(tok)?.some((a) => a.effect.name === "Slippery" && a.area != null), "in it: slippery");
  const w = walkRoute(lv, tok, row(1, 2, 5));
  assert.ok(!listEffectInstances(lv).get(tok)?.some((a) => a.effect.name === "Slippery"), "out of it: not");
  assert.ok(w.told.some((t) => /Out of Oil slick, you're no longer slippery/.test(t)), w.told.join(" | "));
  const lv2 = level();
  addLastingArea(lv2, { effectsWhenEnds: "ends", name: "Thorns", look: "fog", area: areaFromDrawn({ shape: "rect", x: 2, y: 0, w: 2, h: 3 }), damage: "4", dc: 40, save: "agility", half: true, ends: UNTIL_REMOVED, fires: ["leave"], drawn: true });
  const t2 = placeCharacterToken(lv2, character("Gil", { health: "20" }), 0, 1);
  walkRoute(lv2, t2, row(1, 0, 2));
  assert.equal(tokenHealth(t2)!.current, 20, "coming in: nothing");
  walkRoute(lv2, t2, row(1, 2, 5));
  assert.equal(tokenHealth(t2)!.current, 16, "leaving: caught");
});

test("out of combat, lingering harm lands every 6 s walked: after walking out of the fire it keeps hurting, less each time, until it fades", () => {
  const lv = level();
  addLastingArea(lv, { effectsWhenEnds: "ends", name: "Burning hall", look: "fire", area: areaFromDrawn({ shape: "rect", x: 2, y: 0, w: 1, h: 3 }), damage: "4", damageType: "fire", dc: 40, save: "agility", half: true, ends: UNTIL_REMOVED, fires: ["inside"], lingers: true, drawn: true });
  const hal = character("Hal", { health: "20" });
  db.prepare("UPDATE creatures SET movement = ? WHERE id = (SELECT creature_id FROM run_characters WHERE id = ?)").run(JSON.stringify({ walking: { value: 5, dist: "ft", per: "s" } }), hal);
  const tok = placeCharacterToken(lv, hal, 0, 1);
  const w = walkRoute(lv, tok, row(1, 0, 12)); // 60 ft at 5 ft/s: two 6 s marks, both out of the fire
  assert.equal(tokenHealth(tok)!.current, 14, "4 walking through it, then 2 as it fades");
  assert.ok(w.told.some((t) => /Burning hall still hurts: .*\(-2\), and it fades/.test(t)), w.told.join(" | "));
});

test("a player's character rolls its own save against an area: asked as they walk in; it lands when the roll comes in", () => {
  sqliteUsers.create({ name: "areaP", username: "areaP", contact: "", roles: ["player"] }, "pw");
  const pid = db.prepare<[string], { id: number }>("SELECT id FROM users WHERE username = ?").get("areaP")!.id;
  const lv = level();
  const id = addLastingArea(lv, wall({ dc: 15 }));
  const ivy = character("Ivy", { health: "20" });
  db.prepare("UPDATE run_characters SET player_id = ? WHERE id = ?").run(pid, ivy);
  const tok = placeCharacterToken(lv, ivy, 1, 1);
  const w = walkRoute(lv, tok, row(1, 1, 5));
  assert.ok(w.told.some((t) => /You walk into Fire wall! Roll your agility save\./.test(t)), w.told.join(" | "));
  assert.equal(tokenHealth(tok)!.current, 20, "nothing yet");
  const req = getOpenRollRequest(pid)!;
  assert.deepEqual(req.action, { kind: "hazardSave", levelId: lv, hazardId: id, tokenId: tok, when: "enter" });
  assert.match(catchInArea(lv, getLastingArea(id)!, tok, false, false, 16), /You walk into Fire wall! You partly get clear but are hurt/);
  assert.equal(tokenHealth(tok)!.current, 17, "saved (16 vs 15): half of 6");
});

test("visibility: players see shown areas; hidden ones once found (walking into one finds it); GM-only ones never", () => {
  const lv = level();
  const gas = addLastingArea(lv, wall({ name: "Sewer gas", visibility: "hidden", damage: "1" }));
  const ward = addLastingArea(lv, wall({ name: "Ward", visibility: "gm", damage: null, area: areaFromDrawn({ shape: "rect", x: 8, y: 0, w: 1, h: 3 }) }));
  const seen = () => listLastingAreas(lv).filter(playersSee).map((l) => l.name);
  assert.deepEqual(seen(), []);
  const tok = placeCharacterToken(lv, character("Jo", { health: "20" }), 1, 1);
  walkRoute(lv, tok, row(1, 1, 9));
  assert.equal(getLastingArea(gas)!.found, true);
  assert.deepEqual(seen(), ["Sewer gas"], "found; the ward still never shown");
  assert.equal(getLastingArea(ward)!.found, undefined);
});

test("a fire map effect burns whoever walks through it (no save); switched off, it doesn't", () => {
  const lv = level();
  addVfx(lv, { kind: "fire", x: 2, y: 0, w: 2, h: 2, intensity: 0.5 });
  const tok = placeCharacterToken(lv, character("Kit", { health: "40" }), 0, 1);
  const w = walkRoute(lv, tok, row(1, 0, 6));
  assert.ok(tokenHealth(tok)!.current < 40);
  assert.ok(w.told.some((t) => /You walk into Fire 1! You're hurt/.test(t)), w.told.join(" | "));
  assert.ok(w.told.some((t) => /Fire 1/.test(t)), "it keeps burning after (how long depends on the 1d6)");
  const lv2 = level();
  addVfx(lv2, { kind: "fire", x: 2, y: 0, w: 2, h: 2, intensity: 0.5 });
  db.prepare("UPDATE map_vfx SET enabled = 0 WHERE level_id = ?").run(lv2);
  const t2 = placeCharacterToken(lv2, character("Lu", { health: "40" }), 0, 1);
  walkRoute(lv2, t2, row(1, 0, 6));
  assert.equal(tokenHealth(t2)!.current, 40);
});

test("out of a round: a fire map effect (or a fire area) touching a flammable area sets it burning for 3 rounds; then it burns whoever walks in", () => {
  const lv = level();
  const oil = addLastingArea(lv, { effectsWhenEnds: "ends", name: "Oil slick", look: "oil", area: areaFromDrawn({ shape: "rect", x: 2, y: 0, w: 2, h: 3 }), damage: null, dc: 12, save: "agility", half: true, ends: UNTIL_REMOVED, fires: ["inside"], flammable: true, drawn: true });
  spreadFire(lv);
  assert.equal(getLastingArea(oil)!.flammable, true, "nothing burning yet");
  addVfx(lv, { kind: "fire", x: 3, y: 0, w: 2, h: 2, intensity: 0.5 });
  spreadFire(lv);
  const lit = getLastingArea(oil)!;
  assert.equal(lit.name, "Oil slick (burning)");
  assert.equal(lit.damageType, "fire");
  assert.ok(lit.ends < UNTIL_REMOVED && lit.ends > getGameTime(RUN));
});

test("a trigger outcome sets an area off (it catches whoever is in it now) or switches it off and on (the lever and the trap door)", () => {
  const lv = level();
  const pit = addLastingArea(lv, { effectsWhenEnds: "ends", name: "Trap door", look: "fog", area: areaFromDrawn({ shape: "rect", x: 4, y: 0, w: 2, h: 2 }), damage: "5", dc: 40, save: "agility", half: true, ends: UNTIL_REMOVED, fires: ["leave"], drawn: true, visibility: "hidden" });
  const tok = placeCharacterToken(lv, character("Max", { health: "20" }), 4, 0);
  const lever = (to: "activate" | "deactivate") => fireTrigger(lv, { id: 0, name: "Lever", area: { shape: "rect", x: 0, y: 0, w: 1, h: 1 }, firesWhen: [], who: "", often: "always", outcomes: [{ kind: "hazard", hazard: pit, to }], firedFor: [], interact: false, visibility: "gm", findDc: 14, found: false }, null);
  const f = lever("activate");
  assert.equal(tokenHealth(tok)!.current, 15, "it caught them where they stood");
  assert.ok(f.told.get(tok)?.some((t) => /Trap door/.test(t)));
  lever("deactivate");
  assert.equal(listHazards(lv).some((l) => l.id === pit), false, "off: it does nothing");
  assert.equal(listLastingAreas(lv).filter(playersSee).length, 0);
  lever("activate");
  assert.equal(tokenHealth(tok)!.current, 10, "switched on: catches whoever is in it");
});

test("an effect a lasting area puts on rolls its own save as it lands, out of combat", () => {
  const lv = level();
  const nimble = character("Esme", { health: "20", attributes: { agility: 30 } }); // always beats DC 5
  const choke = effectToApply(saveEffectDef(null, { name: "Choking", description: "", modifiers: [{ kind: "speed", factor: 0.5 }], ...forRounds(3), applySaveAttr: "agility", applySaveDc: 5 }))!;
  const id = addLastingArea(lv, wall({ damage: null, dc: 99, effects: [choke] }));
  const tok = placeCharacterToken(lv, nimble, 1, 1);
  const told = catchInArea(lv, getLastingArea(id)!, tok);
  assert.ok(!listEffectInstances(lv).get(tok)?.some((a) => a.effect.name === "Choking"));
  assert.match(told, /shake off choking/i);
});
