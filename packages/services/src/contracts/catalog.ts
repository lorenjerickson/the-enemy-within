import { test } from "node:test";
import assert from "node:assert/strict";
import type { ItemFields, ItemRepository } from "../catalog.ts";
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
