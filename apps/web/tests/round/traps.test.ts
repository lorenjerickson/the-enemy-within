import { forRounds } from "@tew/engine/effects";
import { test } from "node:test";
import assert from "node:assert/strict";
import { anEffect, fighter, move, mover, resolve } from "./harness";
import { SaveNeeded, type RoundTrap } from "@/lib/resolveRound";

const pit = (t: Partial<RoundTrap> = {}): RoundTrap => ({
  id: 1, name: "Spike pit", area: { shape: "rect", x: 2, y: 0, w: 1, h: 1 }, firesWhen: ["enter"], who: "", often: "once", damage: "6", damageType: "piercing",
  saveAttr: "", saveDc: 12, saveHalf: true, effects: [], stops: false, findDc: 14, found: false, firedFor: [], given: [], ...t,
});

test("walking into a trap mid-round springs it in that second", () => {
  const r = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: fighter({ hp: 20 }) }, { traps: [pit()] });
  assert.equal(r.hp.get(1), 14);
  assert.match(r.at(2), /T1 activates Spike pit \(6 piercing damage; 14 left\)/);
  assert.deepEqual(r.trapsSprung, [{ trapId: 1, tokenId: 1 }]);
});

test("once means once: the second creature through walks over a spent trap", () => {
  const r = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)]), mover(2, { col: 0, row: 1 }, [move(1, 0, 5), move(4, 0, 15)])], { 1: fighter(), 2: fighter() }, { traps: [pit()] });
  assert.equal(r.trapsSprung.length, 1);
  const each = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)]), mover(2, { col: 0, row: 1 }, [move(1, 0, 5), move(4, 0, 15)])], { 1: fighter(), 2: fighter() }, { traps: [pit({ often: "each" })] });
  assert.equal(each.trapsSprung.length, 2);
  const spent = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: fighter() }, { traps: [pit({ firedFor: [9] })] });
  assert.equal(spent.trapsSprung.length, 0, "spent before the round");
});

test("who it's for: a party-only trap lets the GM's creatures through", () => {
  const r = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: fighter({ side: "hostile" }) }, { traps: [pit({ who: "party" })] });
  assert.equal(r.trapsSprung.length, 0);
});

test("a save for half; its effects hang off the damage: half lands them (no saves of their own), a save that stops it stops them", () => {
  const slow = anEffect(5, "Hobbled", [{ kind: "speed", factor: 0.5 }], { ...forRounds(2), applySaveAttr: "agility", applySaveDc: 1 }); // would always resist on its own
  const half = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: fighter({ hp: 20, save: 15 }) }, { traps: [pit({ saveAttr: "agility", given: [slow] })] });
  assert.equal(half.hp.get(1), 17);
  assert.ok(half.effectInstances.get(1)?.some((a) => a.effect.name === "Hobbled"), "half the damage landed, so Hobbled did");
  const none = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: fighter({ hp: 20, save: 15 }) }, { traps: [pit({ saveAttr: "agility", saveHalf: false, given: [slow] })] });
  assert.equal(none.hp.get(1), 20);
  assert.ok(!none.effectInstances.get(1)?.length);
  const failed = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: fighter({ hp: 20, save: 5 }) }, { traps: [pit({ saveAttr: "agility", given: [slow] })] });
  assert.equal(failed.hp.get(1), 14);
  assert.ok(failed.effectInstances.get(1)?.some((a) => a.effect.name === "Hobbled"));
});

test("a trap with no damage save (or no damage): each effect stands alone, rolling its own save as it lands (Enervate)", () => {
  const enervated = anEffect(7, "Enervated", [{ kind: "speed", factor: 0.5 }], { ...forRounds(2), applySaveAttr: "fortitude", applySaveDc: 12 });
  const tough = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: fighter({ hp: 20, save: 15 }) }, { traps: [pit({ damage: null, given: [enervated] })] });
  assert.ok(!tough.effectInstances.get(1)?.length, "beat DC 12 on its own save");
  const weak = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: fighter({ hp: 20, save: 5 }) }, { traps: [pit({ damage: null, given: [enervated] })] });
  assert.ok(weak.effectInstances.get(1)?.some((a) => a.effect.name === "Enervated"));
});

test("a player's character rolls their own save against a trap: the round waits for it", () => {
  let key = "";
  assert.throws(() => resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: fighter() }, { traps: [pit({ saveAttr: "agility" })], rollers: [1] }), (e: unknown) => {
    assert.ok(e instanceof SaveNeeded);
    assert.equal(e.save.effectName, "Spike pit");
    key = e.save.key;
    return true;
  });
  const r = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: fighter({ hp: 20 }) }, { traps: [pit({ saveAttr: "agility" })], rollers: [1], decisions: { [key]: 20 } });
  assert.equal(r.hp.get(1), 17);
});

test("traps that catch whoever starts or ends the round in them", () => {
  const start = resolve([mover(1, { col: 2, row: 0 }, [move(4, 0, 10)])], { 1: fighter({ hp: 20 }) }, { traps: [pit({ firesWhen: ["start"] })] });
  assert.match(start.at(1), /activates Spike pit/);
  const end = resolve([mover(1, { col: 0, row: 0 }, [move(2, 0, 10)])], { 1: fighter({ hp: 20 }) }, { traps: [pit({ firesWhen: ["end"] })] });
  assert.equal(end.at(2), "", "not on the way in");
  assert.match(end.at(6), /activates Spike pit/);
});

test("a trap's damage can put someone down", () => {
  const r = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: fighter({ hp: 4 }) }, { traps: [pit()] });
  assert.equal(r.hp.get(1), 0);
  assert.match(r.text, /T1 is down/);
  assert.deepEqual(r.final.get(1), { col: 2, row: 0 }, "the down stop where they fall");
});

test("a trap that stops the mover ends their movement for the round; their actions still happen", () => {
  const r = resolve([mover(1, { col: 0, row: 0 }, [move(5, 0, 25)])], { 1: fighter({ hp: 20 }) }, { traps: [pit({ stops: true })] });
  assert.deepEqual(r.final.get(1), { col: 2, row: 0 });
  assert.match(r.at(2), /stopped where they are/);
  const free = resolve([mover(1, { col: 0, row: 0 }, [move(5, 0, 25)])], { 1: fighter({ hp: 20 }) }, { traps: [pit({ stops: false })] });
  assert.deepEqual(free.final.get(1), { col: 5, row: 0 });
});

test("round stories: whoever set it off learns how bad (and their own damage); the GM gets it all", async () => {
  const { storyFor, gmStory } = await import("@/lib/roundStory");
  const r = resolve([mover(1, { col: 0, row: 0 }, [move(5, 0, 25)])], { 1: fighter({ hp: 20 }) }, { traps: [pit({ stops: true })] });
  const mine = [...storyFor(r.story, 1, () => "Ann").values()].flat();
  assert.deepEqual(mine, ["You activated a trap (Spike pit): moderate (-6), and it stops you in your tracks."]);
  assert.deepEqual(gmStory(r.story, () => "Ann").flatMap((x) => x.lines), ["Ann activates Spike pit: moderate damage (6); it stops them."]);
  const saved = resolve([mover(1, { col: 0, row: 0 }, [move(5, 0, 25)])], { 1: fighter({ hp: 20, save: 15 }) }, { traps: [pit({ saveAttr: "agility", saveHalf: false, stops: false })] });
  assert.deepEqual([...storyFor(saved.story, 1, () => "Ann").values()].flat(), ["You activated a trap (Spike pit): you get clear."]);
});

test("one d20 per interaction: a trap's two effects with saves of different kinds share one throw; the player is asked once", () => {
  const net = anEffect(6, "Netted", [{ kind: "speed", factor: 0.5 }], { ...forRounds(2), applySaveAttr: "agility", applySaveDc: 12 });
  const venom = anEffect(9, "Poisoned", [{ kind: "boost", target: "attack", value: "-2" }], { ...forRounds(2), applySaveAttr: "fortitude", applySaveDc: 12 });
  const mods: Record<string, number> = { agility: 2, fortitude: -1 };
  const me = () => fighter({ hp: 20 }, { saveMod: (a) => mods[a] ?? 0 });
  const run = (decisions: Record<string, number> = {}) => resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: me() }, { traps: [pit({ damage: null, given: [net, venom] })], rollers: [1], decisions });
  let key = "";
  assert.throws(() => run(), (e: unknown) => { assert.ok(e instanceof SaveNeeded); assert.equal(e.save.attr, "agility"); key = e.save.key; return true; });
  const r = run({ [key]: 13 }); // asked once: 13 with Agility +2, so 10 with Fortitude −1
  const on = r.effectInstances.get(1) ?? [];
  assert.ok(!on.some((a) => a.effect.name === "Netted"), "13 vs 12: resisted");
  assert.ok(on.some((a) => a.effect.name === "Poisoned"), "the same throw, 10 vs 12: not");
  assert.ok(r.log.some((l) => /fails to resist Poisoned \(fortitude 10 vs DC 12\)/.test(l)), r.log.join("\n"));
});

test("one d20 per interaction for the GM's creatures too: rolled once, each save its own modifier", () => {
  let rolls = 0;
  const net = anEffect(6, "Netted", [{ kind: "speed", factor: 0.5 }], { ...forRounds(2), applySaveAttr: "agility", applySaveDc: 12 });
  const venom = anEffect(9, "Poisoned", [{ kind: "boost", target: "attack", value: "-2" }], { ...forRounds(2), applySaveAttr: "fortitude", applySaveDc: 12 });
  const rat = fighter({ hp: 20 }, { save: () => { rolls++; return { total: 12, text: "rolled" }; }, saveMod: (a) => (a === "agility" ? 0 : -3) });
  const r = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: rat }, { traps: [pit({ damage: null, given: [net, venom] })] });
  assert.equal(rolls, 1);
  assert.ok(!r.effectInstances.get(1)?.some((a) => a.effect.name === "Netted"));
  assert.ok(r.effectInstances.get(1)?.some((a) => a.effect.name === "Poisoned"), "12 − 3 = 9");
});

test("a dormant hazard springs in a round like the trap it was: damage, stopped, once per creature; it goes back to its hazard (negative id)", async () => {
  const { asRoundTrap, hazardFromTrap, trapAreaOf } = await import("@/lib/hazards");
  const { areaFromDrawn } = await import("@/lib/aoe");
  for (const a of [{ shape: "rect" as const, x: 2, y: 0, w: 1, h: 1 }, { shape: "circle" as const, x: 4, y: 4, r: 1.5 }, { shape: "line" as const, x1: 0, y1: 0, x2: 3, y2: 4 }]) {
    const back = trapAreaOf(areaFromDrawn(a)) as unknown as Record<string, number>;
    for (const [k, v] of Object.entries(a)) if (k !== "shape") assert.ok(Math.abs(back[k] - (v as number)) < 1e-9, `${a.shape} ${k}`);
  }
  const h = { id: 5, ...hazardFromTrap({ ...pit({ stops: true, often: "each" }), effects: [] }, () => undefined)! };
  const t = asRoundTrap(h);
  assert.equal(t.id, -5);
  const r = resolve([mover(1, { col: 0, row: 0 }, [move(4, 0, 20)])], { 1: fighter({ hp: 20 }) }, { traps: [t] });
  assert.equal(r.hp.get(1), 14);
  assert.deepEqual(r.trapsSprung, [{ trapId: -5, tokenId: 1 }]);
  assert.equal(r.final.get(1)?.col, 2, "stopped in it");
});
