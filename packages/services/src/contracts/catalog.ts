import { test } from "node:test";
import assert from "node:assert/strict";
import type { CreatureKindFields, CreatureKindRepository, ItemFields, ItemRepository } from "../catalog.ts";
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
