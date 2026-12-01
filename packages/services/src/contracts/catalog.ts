import { test } from "node:test";
import assert from "node:assert/strict";
import type { ActionGrantor, CreatureKindId, EffectId, ItemId, RankId } from "@tew/domain";
import type { ActionFields, ActionRepository, EffectFields, EffectRepository, CreatureKindFields, CreatureKindRepository, ItemFields, ItemRepository, ProfessionRepository, RankGrantRepository } from "../catalog.ts";
import type { WorldScope } from "../scope.ts";

/** What every ItemRepository must do. Each test writes items of its own and finds them by id. */
export function itemsContract(name: string, repo: () => ItemRepository, scope: WorldScope): void {
  const sword = (more: Partial<ItemFields> = {}): ItemFields => ({
    name: "Arming sword", description: "A plain blade.", image: null, type: "weapon", weight: 1.2, value: 15, rarity: "common",
    durability: 80, defense: null, damage: "1d8", attack: "+1", maxStack: null, capacity: null, slots: ["main hand", "off hand"],
    rangeFt: 5, hands: 1, ...more,
  });

  test(`${name}: an item is saved and read back as written, then updated`, () => {
    const r = repo();
    const id = r.saveItem(scope, null, sword());
    assert.deepEqual(r.item(scope, id), { ...sword(), id });
    r.saveItem(scope, id, sword({ name: "Notched sword", durability: 40, slots: ["main hand"], image: "/img/sword.png" }));
    assert.deepEqual(r.item(scope, id), { ...sword({ name: "Notched sword", durability: 40, slots: ["main hand"], image: "/img/sword.png" }), id });
  });

  test(`${name}: what only some kinds of item have stays as written (armour's defense, a stack's size, a container's slots)`, () => {
    const r = repo();
    const shield = r.saveItem(scope, null, sword({ name: "Buckler", type: "armor", damage: null, attack: null, defense: "1d4", slots: ["off hand"] }));
    const arrows = r.saveItem(scope, null, sword({ name: "Arrows", type: "consumable", damage: null, attack: null, maxStack: 20, slots: [], hands: 0 }));
    const sack = r.saveItem(scope, null, sword({ name: "Sack", type: "container", damage: null, attack: null, capacity: 6, slots: ["container"], hands: 0 }));
    assert.equal(r.item(scope, shield)?.defense, "1d4");
    assert.deepEqual([r.item(scope, arrows)?.maxStack, r.item(scope, arrows)?.slots], [20, []]);
    assert.equal(r.item(scope, sack)?.capacity, 6);
  });

  test(`${name}: items are listed by name`, () => {
    const r = repo();
    const z = r.saveItem(scope, null, sword({ name: "Zz last" })), a = r.saveItem(scope, null, sword({ name: "Aa first" }));
    const ids = r.items(scope).map((i) => i.id);
    assert.ok(ids.indexOf(a) < ids.indexOf(z));
  });
}

/** What every CreatureKindRepository must do. Each test writes creature kinds of its own and finds them by id. */
export function creatureKindsContract(name: string, repo: () => CreatureKindRepository, scope: WorldScope): void {
  const ft = (value: number) => ({ value, dist: "ft" as const, per: "round" as const });
  const rat = (more: Partial<CreatureKindFields> = {}): CreatureKindFields => ({
    name: "Rat", description: "Small and hungry.", image: null, tokenOverhead: "/tokens/rat.png", tokenSide: null, height: 0.2, type: "beast",
    attributes: { might: 3, intellect: 2, wisdom: 10, charisma: 4, fortitude: 8, sanity: 10, agility: 14 }, equipment: { "main hand": null },
    health: "1d4", movement: { walking: ft(20), running: ft(40), swimming: ft(10), climbing: ft(10), crawling: ft(10), jumping: ft(5), flying: ft(0) },
    ...more,
  });

  test(`${name}: a creature kind is saved and read back as written (attributes, equipment, speeds), then updated`, () => {
    const r = repo();
    const id = r.saveCreatureKind(scope, null, rat());
    assert.deepEqual(r.creatureKind(scope, id), { ...rat(), id });
    r.saveCreatureKind(scope, id, rat({ name: "Giant rat", height: 0.6, health: "2d6", tokenSide: "/tokens/rat-side.png" }));
    assert.deepEqual(r.creatureKind(scope, id), { ...rat({ name: "Giant rat", height: 0.6, health: "2d6", tokenSide: "/tokens/rat-side.png" }), id });
  });

  test(`${name}: creature kinds are listed by name`, () => {
    const r = repo();
    const z = r.saveCreatureKind(scope, null, rat({ name: "Zz last" })), a = r.saveCreatureKind(scope, null, rat({ name: "Aa first" }));
    const ids = r.creatureKinds(scope).map((k) => k.id);
    assert.ok(ids.indexOf(a) < ids.indexOf(z));
  });
}

/** What every ProfessionRepository must do. Each test writes professions and ranks of its own. */
export function professionsContract(name: string, repo: () => ProfessionRepository, scope: WorldScope): void {
  const ids = (rs: { id: number }[]) => rs.map((r) => r.id).sort((a, b) => a - b);
  const setup = (r: ProfessionRepository, label: string) => {
    const law = r.saveProfession(scope, null, { name: `Law ${label}`, description: "Keeping the peace." });
    const rank = (n: string) => r.saveRank(scope, null, { professionId: law, name: `${n} ${label}`, description: "" });
    const cop = rank("Beat cop"), det = rank("Detective"), eye = rank("Private eye");
    r.link(scope, cop, det);
    r.link(scope, det, eye);
    return { law, cop, det, eye };
  };

  test(`${name}: a profession and its ranks are saved, listed by name, and updated (a rank keeps its profession)`, () => {
    const r = repo(), { law, cop, det, eye } = setup(r, "A");
    assert.deepEqual(r.profession(scope, law), { id: law, name: "Law A", description: "Keeping the peace." });
    assert.deepEqual(ids(r.ranks(scope, law)), ids([{ id: cop }, { id: det }, { id: eye }]));
    assert.ok(ids(r.ranks(scope)).includes(cop));
    const other = r.saveProfession(scope, null, { name: "Other A", description: "" });
    r.saveRank(scope, det, { professionId: other, name: "Inspector A", description: "Plain clothes." });
    assert.deepEqual(r.rank(scope, det), { id: det, professionId: law, name: "Inspector A", description: "Plain clothes." });
    r.saveProfession(scope, law, { name: "Law enforcement A", description: "" });
    assert.equal(r.profession(scope, law)?.name, "Law enforcement A");
  });

  test(`${name}: ranks lead on to others; a rank can't lead to itself; links can be removed`, () => {
    const r = repo(), { cop, det, eye } = setup(r, "B");
    assert.deepEqual(ids(r.nextRanks(scope, cop)), [det]);
    assert.deepEqual(ids(r.previousRanks(scope, eye)), [det]);
    r.link(scope, det, det);
    assert.deepEqual(ids(r.nextRanks(scope, det)), [eye]);
    r.unlink(scope, det, eye);
    assert.deepEqual(r.nextRanks(scope, det), []);
  });

  test(`${name}: moving a rank takes the ranks it leads to with it, and refuses to put it after itself or a later rank`, () => {
    const r = repo(), { law, cop, det, eye } = setup(r, "C");
    const army = r.saveProfession(scope, null, { name: "Army C", description: "" });
    r.moveRank(scope, det, null, army);
    assert.deepEqual([r.rank(scope, det)?.professionId, r.rank(scope, eye)?.professionId], [army, army]);
    assert.deepEqual(r.nextRanks(scope, cop), [], "the link from the rank left behind goes");
    assert.deepEqual(ids(r.nextRanks(scope, det)), [eye], "links within what moved stay");
    assert.throws(() => r.moveRank(scope, det, eye, army));
    r.moveRank(scope, det, cop, law);
    assert.deepEqual(ids(r.nextRanks(scope, cop)), [det]);
  });

  test(`${name}: deleting a rank joins the ranks before and after it; a profession goes only once its ranks have`, () => {
    const r = repo(), { law, cop, det, eye } = setup(r, "D");
    r.deleteRank(scope, det);
    assert.equal(r.rank(scope, det), undefined);
    assert.deepEqual(ids(r.nextRanks(scope, cop)), [eye]);
    assert.throws(() => r.deleteProfession(scope, law));
    r.deleteRank(scope, cop);
    r.deleteRank(scope, eye);
    r.deleteProfession(scope, law);
    assert.equal(r.profession(scope, law), undefined);
  });
}

/** A rank and two items that exist (named "Badge …" and "Notebook …"), fresh for each test. */
export type RankGrantFixtures = { rank: RankId; badge: ItemId; notebook: ItemId };

/** What every RankGrantRepository must do. `fixtures` gives each test a rank and items of its own. */
export function rankGrantsContract(name: string, repo: () => RankGrantRepository, scope: WorldScope, fixtures: () => RankGrantFixtures): void {
  test(`${name}: a rank's modifiers are kept in the order added, and removed one by one`, () => {
    const r = repo(), { rank } = fixtures();
    const a = r.addModifier(scope, rank, { target: "skill:investigation", value: "+2" });
    const b = r.addModifier(scope, rank, { target: "health", value: "1d4" });
    assert.deepEqual(r.modifiers(scope, rank), [
      { id: a, rankId: rank, target: "skill:investigation", value: "+2" },
      { id: b, rankId: rank, target: "health", value: "1d4" },
    ]);
    r.removeModifier(scope, a);
    assert.deepEqual(r.modifiers(scope, rank).map((m) => m.id), [b]);
  });

  test(`${name}: a rank's starting items, by name; granting twice keeps one; revoking removes it`, () => {
    const r = repo(), { rank, badge, notebook } = fixtures();
    r.grantItem(scope, rank, notebook);
    r.grantItem(scope, rank, badge);
    r.grantItem(scope, rank, badge);
    assert.deepEqual(r.startingItems(scope, rank).map((i) => i.id), [badge, notebook]);
    r.revokeItem(scope, rank, badge);
    assert.deepEqual(r.startingItems(scope, rank).map((i) => i.id), [notebook]);
  });
}

/** One grantor of each kind that exists (actions refer to them), fresh for each test. */
export type ActionFixtures = { rank: RankId; item: ItemId; creatureKind: CreatureKindId };

/** What every ActionRepository must do. `fixtures` gives each test a rank, an item and a creature kind of its own. */
export function actionsContract(name: string, repo: () => ActionRepository, scope: WorldScope, fixtures: () => ActionFixtures): void {
  const bite = (more: Partial<ActionFields> = {}): ActionFields => ({
    name: "Bite", description: "Sharp teeth.", roll: "advantage", attack: "+2", damage: "1d4", damageType: "piercing", radius: 0, split: false,
    boosts: [{ target: "health", value: "+1", on: "self" }], rollGrants: [], durationAmount: 0, durationUnit: "", seconds: 2, rangeFt: 5,
    areaShape: "", areaFt: 0, saveDc: 12, saveAttr: "fortitude", saveHalf: false, areaLasts: false, areaAt: "", areaFires: "end",
    targetWho: "enemy", targetCount: "one", targetN: 1, targets: "others", conditions: [], kind: "action", ...more,
  });

  test(`${name}: an action is saved under who grants it and read back as written, then updated (its grantor stays)`, () => {
    const r = repo(), { creatureKind } = fixtures();
    const by: ActionGrantor = { kind: "creatureKind", id: creatureKind };
    const id = r.saveAction(scope, null, by, bite());
    assert.deepEqual(r.actions(scope, by), [{ ...bite(), id, grantedBy: by }]);
    r.saveAction(scope, id, by, bite({ name: "Gnaw", split: true, saveHalf: true, areaLasts: true, areaShape: "circle", areaFt: 10, rollGrants: [{ roll: "attack", mode: "disadvantage" }] }));
    assert.deepEqual(r.actions(scope, by), [{ ...bite({ name: "Gnaw", split: true, saveHalf: true, areaLasts: true, areaShape: "circle", areaFt: 10, rollGrants: [{ roll: "attack", mode: "disadvantage" }] }), id, grantedBy: by }]);
  });

  test(`${name}: an action's effects keep their own copy of the effect exactly (its lifecycle and modifiers)`, () => {
    const r = repo(), { item } = fixtures();
    const by: ActionGrantor = { kind: "item", id: item };
    const dazed = {
      id: 7 as EffectId, name: "Dazed", description: "Seeing stars.", modifiers: [{ kind: "boost" as const, target: "attack" as const, value: "-2" }],
      duration: "rounds" as const, rounds: 2, saveAttr: "fortitude" as const, saveDc: 13, applySaveAttr: "" as const, applySaveDc: 12,
      applySaveOutcome: "negates" as const, saveWhen: "end" as const, saveAction: true, endsOnDamage: false, endsOnAttack: false,
      endsOnTrigger: false, concentration: false, reapply: "refresh" as const, stackLimit: 0,
    };
    const conditions: ActionFields["conditions"] = [{ id: 7 as EffectId, on: "target", copy: dazed }, { id: 8 as EffectId, on: "self" }];
    const id = r.saveAction(scope, null, by, bite({ name: "Bonk", conditions }));
    assert.deepEqual(r.actions(scope, by).find((a) => a.id === id)?.conditions, conditions);
  });

  test(`${name}: each grantor sees only its own actions, by name; removing takes one away`, () => {
    const r = repo(), { rank, item, creatureKind } = fixtures();
    const byRank: ActionGrantor = { kind: "rank", id: rank }, byItem: ActionGrantor = { kind: "item", id: item }, byKind: ActionGrantor = { kind: "creatureKind", id: creatureKind };
    const arrest = r.saveAction(scope, null, byRank, bite({ name: "Arrest" })), cuff = r.saveAction(scope, null, byRank, bite({ name: "Apprehend" }));
    const swing = r.saveAction(scope, null, byItem, bite({ name: "Swing" }));
    assert.deepEqual(r.actions(scope, byRank).map((a) => a.id), [cuff, arrest]);
    assert.deepEqual(r.actions(scope, byItem).map((a) => a.id), [swing]);
    assert.deepEqual(r.actions(scope, byKind), []);
    r.removeAction(scope, cuff);
    assert.deepEqual(r.actions(scope, byRank).map((a) => a.id), [arrest]);
  });
}

/** What every EffectRepository must do. Each test writes effects of its own and finds them by id. */
export function effectsContract(name: string, repo: () => EffectRepository, scope: WorldScope): void {
  const poisoned = (more: Partial<EffectFields> = {}): EffectFields => ({
    name: "Poisoned", description: "Sick to the stomach.",
    modifiers: [{ kind: "boost", target: "attack", value: "-2" }, { kind: "boost", target: "save:fortitude", value: "-1" }],
    duration: "rounds", rounds: 3, saveAttr: "fortitude", saveDc: 12, applySaveAttr: "fortitude", applySaveDc: 11, applySaveOutcome: "halves",
    saveWhen: "start", saveAction: true, endsOnDamage: false, endsOnAttack: false, endsOnTrigger: false, concentration: false,
    reapply: "stack", stackLimit: 3, ...more,
  });

  test(`${name}: an effect is saved and read back as written (rules, duration, lifecycle), then updated`, () => {
    const r = repo();
    const id = r.saveEffect(scope, null, poisoned());
    assert.deepEqual(r.effect(scope, id), { ...poisoned(), id });
    r.saveEffect(scope, id, poisoned({ name: "Badly poisoned", rounds: 6, endsOnDamage: true, duration: "always" }));
    assert.deepEqual(r.effect(scope, id), { ...poisoned({ name: "Badly poisoned", rounds: 6, endsOnDamage: true, duration: "always" }), id });
  });

  test(`${name}: effects are listed by name, and removed`, () => {
    const r = repo();
    const z = r.saveEffect(scope, null, poisoned({ name: "Zz last" })), a = r.saveEffect(scope, null, poisoned({ name: "Aa first" }));
    const ids = r.effects(scope).map((e) => e.id);
    assert.ok(ids.indexOf(a) < ids.indexOf(z));
    r.removeEffect(scope, z);
    assert.equal(r.effect(scope, z), undefined);
  });
}
