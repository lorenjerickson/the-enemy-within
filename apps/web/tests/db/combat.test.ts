import { forRounds } from "@tew/engine/effects";
import { test } from "node:test";
import assert from "node:assert/strict";
import { character, creature, item, level } from "./seed";
import { addEffectInstance, setStandingEffects } from "@/lib/db/effects";
import { effectToApply, saveEffectDef } from "@/lib/db/effectCatalog";
import { addCreatureToken, placeCharacterToken } from "@/lib/db/tokens";
import { setCharacterRank } from "@/lib/db/catalog";
import { addRankModifier, saveRank, saveProfession } from "@/lib/db/professions";
import { fightersOn } from "@/lib/combat";
import { withSeed } from "@/lib/dice";

const lv = level();
const vest = item({ name: "Vest", type: "armor", defense: "2", slots: ["chest"] });
const club = item({ name: "Club", type: "weapon", damage: "1d6", attack: "+1", slots: ["main hand"], hands: 1 });
const hero = character("Hero", { health: "20", attributes: { agility: 14, might: 12 }, equipment: { chest: vest, "main hand": club } });
const heroTok = placeCharacterToken(lv, hero, 0, 0);
const rat = creature("Rat", { health: "5" });
const ratTok = addCreatureToken(lv, rat, 1, 0);

test("defense: 10 + agility modifier + armour", () => {
  const f = fightersOn(lv).get(heroTok)!;
  assert.equal(f.defense().total, 14);
  assert.match(f.defense().text, /\+2 armour/);
});

test("attack and damage use the main-hand weapon and might", () => {
  const f = fightersOn(lv).get(heroTok)!;
  for (let i = 0; i < 20; i++) {
    const a = f.attack();
    assert.ok(a.total >= 1 + 1 + 1 && a.total <= 20 + 1 + 1, `${a.total}`);
    const d = f.damage();
    assert.ok(d.total >= 2 && d.total <= 7, `${d.total}: ${d.text}`);
  }
  assert.match(fightersOn(lv).get(ratTok)!.damage().text, /1d4 unarmed/);
});

test("the same seed rolls a fighter's dice the same way", () => {
  const once = () => withSeed(5, () => { const f = fightersOn(lv).get(heroTok)!; return [f.attack().total, f.damage().total, f.save("agility").total]; });
  assert.deepEqual(once(), once());
});

test("sides default from the token: characters with the party, creatures hostile", () => {
  const all = fightersOn(lv);
  assert.equal(all.get(heroTok)!.allegiance, "party");
  assert.equal(all.get(ratTok)!.allegiance, "hostile");
});

test("profession modifiers always count", () => {
  const g = saveProfession(null, { name: "Military", description: "" });
  const grunt = saveRank(null, { name: "Grunt", description: "", professionId: g });
  addRankModifier({ rank_id: grunt, target: "defense", value: "+1" });
  setCharacterRank(hero, grunt);
  assert.equal(fightersOn(lv).get(heroTok)!.defense().total, 15);
  setCharacterRank(hero, null);
});

test("a creature's standing effects: resistances and restrictions", () => {
  const thick = saveEffectDef(null, { name: "Thick hide", description: "", modifiers: [{ kind: "resist", damageType: "slashing", level: "resistant" }] });
  setStandingEffects({ creature_id: rat }, [thick]);
  assert.deepEqual(fightersOn(lv).get(ratTok)!.resist, { slashing: ["resistant"] });
});

test("effects on a token count for its rolls and limits", () => {
  const cid = saveEffectDef(null, { name: "Dazed", description: "", modifiers: [{ kind: "forbid", what: "actions" }, { kind: "autofail", save: "agility" }, { kind: "boost", target: "defense", value: "-2" }], ...forRounds(2) });
  assert.equal(addEffectInstance(lv, heroTok, effectToApply(cid)!, null), true);
  const f = fightersOn(lv).get(heroTok)!;
  assert.equal(f.limits?.forbid.action, "Dazed");
  assert.equal(f.save("agility").total, -99);
  assert.equal(f.defense().total, 12);
  assert.equal(addEffectInstance(lv, heroTok, { ...effectToApply(cid)!, reapply: "ignore" }, null), false, "ignore: no change");
});
