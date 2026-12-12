import { test } from "node:test";
import assert from "node:assert/strict";
import { assemble, sourceName, strainPenalty } from "../src/assemble.ts";
import { usingDice } from "../src/dice.ts";
import { ada, BEAT_COP, CURSE, DETECTIVE, DOCK_WORKER, PRIVATE_EYE, WORN_REVOLVER } from "./samples.ts";

const names = (a: ReturnType<typeof assemble>) => a.actions.map((x) => x.action.name);

test("its kind alone: attributes, speeds and natural attacks, and Improvise, which every actor has", () => {
  const a = assemble(ada({ ranks: [] }));
  assert.equal(a.attributes.agility.value, 14);
  assert.deepEqual(a.attributes.agility.from, []);
  assert.equal(a.speeds.walking.value, 30);
  assert.deepEqual(names(a), ["Punch", "Improvise"]);
  assert.equal(a.actions[0].from.kind, "kind");
  assert.equal(a.hp, 11);
});

test("ranks are cumulative: a Private eye keeps what Beat cop and Detective gave", () => {
  const a = assemble(ada({ ranks: [BEAT_COP, DETECTIVE, PRIVATE_EYE] }));
  assert.deepEqual(names(a), ["Punch", "Cuff", "Read the room", "Tail", "Improvise"]);
  assert.deepEqual(a.modifiers.map((m) => `${m.value} ${m.target} from ${sourceName(m.from)}`), [
    "+1 skill:intimidation from Beat cop (Private eye)",
    "+2 skill:investigation from Detective (Private eye)",
    "+1 attribute:wisdom from Private eye (Private eye)",
    "+5 movement:walking from Private eye (Private eye)",
  ]);
  assert.equal(a.attributes.wisdom.value, 14, "13 and the Private eye's +1");
  assert.equal(a.speeds.walking.value, 35, "30 and the Private eye's +5 ft");
  assert.equal(a.senses?.darkvision, 30, "the Detective's Keen eye");
  assert.deepEqual(a.effects.map((e) => e.name), ["Keen eye"]);
});

test("equipment: the revolver's attack and action while worn, gone when it's taken off", () => {
  const unarmed = assemble(ada());
  const armed = assemble(ada({ worn: [WORN_REVOLVER] }));
  assert.ok(names(armed).includes("Aimed shot"));
  assert.ok(!names(unarmed).includes("Aimed shot"));
  usingDice([10], () => assert.equal(armed.attack().total, 10 + 1 + 2, "d20 10, might +1, revolver +2"));
  usingDice([10], () => assert.equal(unarmed.attack().total, 10 + 1));
  assert.deepEqual(names(assemble(ada({ worn: [] }))), names(unarmed), "taking it off gives back the same actions");
});

test("an effect on the character (a curse) shows in the next assembly; the actor before it is unchanged", () => {
  const before = assemble(ada());
  const after = assemble(ada({ effects: [{ effect: CURSE, roundsLeft: null, by: null }] }));
  assert.equal(before.attributes.sanity.value, 11);
  assert.equal(after.attributes.sanity.value, 9);
  assert.equal(after.attributes.sanity.from[0].source.name, "Curse of the drowned");
  assert.deepEqual(after.resist, { cold: ["vulnerable"] });
  assert.deepEqual(before.resist, {});
});

test("a background is one more source, and nothing else changes to allow it", () => {
  const a = assemble(ada({ background: DOCK_WORKER }));
  const m = a.modifiers.find((x) => x.from.kind === "background");
  assert.deepEqual(m && [m.target, m.value, m.from.name], ["skill:athletics", "+1", "Dock worker"]);
});

test("strain takes at most half an attribute, and says so", () => {
  assert.equal(strainPenalty(12, 3), 3);
  assert.equal(strainPenalty(12, 9), 6);
  const a = assemble(ada({ state: { ...ada().state, strain: { might: 2 } } }));
  assert.equal(a.attributes.might.value, 10);
  assert.equal(a.attributes.might.from[0].source.name, "Strain");
});

test("the same sources give the same actor, wherever and however often it's assembled", () => {
  const make = () => ada({ ranks: [BEAT_COP, DETECTIVE], worn: [WORN_REVOLVER], effects: [{ effect: CURSE, roundsLeft: null, by: null }], background: DOCK_WORKER });
  const sources = make();
  const inRunA = assemble(structuredClone(sources)), inRunB = assemble(structuredClone(sources));
  const sheet = (a: typeof inRunA) => JSON.stringify(a); // functions drop out: the sheet and every value
  assert.equal(sheet(inRunA), sheet(inRunB));
  assert.equal(inRunA.defense().total, inRunB.defense().total);
  assemble(sources);
  assert.deepEqual(sources, make(), "assembling changes no source");
});

test("presence: at most one token, carried as given", () => {
  assert.equal(assemble(ada()).token, null);
  assert.deepEqual(assemble(ada({ token: { id: 7 } })).token, { id: 7 });
});

test("a round plays on assembled actors: Ada shoots a thug beside her, with her revolver's dice", async () => {
  const { resolveMovement } = await import("../src/resolveRound.ts");
  const thug = assemble(ada({ characterId: "thug", name: "Thug", ranks: [], state: { ...ada().state, health: { current: 8, maximum: 8, temporary: 0 }, allegiance: "hostile" } }));
  const her = assemble(ada({ worn: [WORN_REVOLVER] }));
  const plans = [
    { tokenId: 1, name: "Ada Marsh", initiative: 2, start: { col: 0, row: 0 }, fps: 5, plan: [{ kind: "action" as const, action: "attack" as const, target: { id: 2, name: "Thug" } }] },
    { tokenId: 2, name: "Thug", initiative: 1, start: { col: 1, row: 0 }, fps: 5, plan: [] },
  ];
  // Her attack is rolled with her assembled rules: might +1 and the revolver's +2, against the thug's 10 + 2 agility.
  const r = resolveMovement(plans, [], [], false, new Map([[1, her], [2, thug]]));
  const line = r.log.find((l) => l.includes("Ada Marsh attacks Thug")) ?? "";
  assert.match(line, /\+1 \+2 Revolver\) vs defense 12/, r.log.join("\n"));
  assert.equal(r.hp.get(2)! < 8, /: hit|critical/.test(line), "a hit hurts the thug; a miss doesn't");
});
