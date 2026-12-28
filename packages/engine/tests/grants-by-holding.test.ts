/** What a thing's own fields hold gives it its actions; what's inside that doesn't, and neither does anyone who acts for themselves. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { declarable, usedBy } from "../src/system/on-the-map.ts";

const action = (id: string) => ({ name: id, fields: { seconds: { type: "int" } } });
const b = { lists: {}, kinds: {
  item: { name: "Item", fields: {} }, bow: { name: "Bow", kindOf: "item", grants: ["shoot"], fields: {} }, pack: { name: "Pack", kindOf: "item", fields: { items: { type: "item", many: true } } },
  creature: { name: "Creature", stands: "creatures", grants: ["move"], fields: { hand: { type: "item" }, target: { type: "creature" }, allies: { type: "creature", many: true }, player: { type: "player" }, encounter: { type: "encounter" }, wants: { type: "item", link: true } } },
  rat: { name: "Rat", kindOf: "creature", grants: ["gnaw"], fields: {} },
  player: { name: "Player", fields: { creature: { type: "creature" } } }, encounter: { name: "Encounter", fields: { creatures: { type: "creature", many: true } } },
  move: action("move"), shoot: action("shoot"), gnaw: action("gnaw"),
}, events: Object.fromEntries(["move", "shoot", "gnaw"].map((k) => [k + "ing", { drawn: true, on: k, comes: "second", lasts: "seconds", phrase: k, roles: { what: { kind: k, count: "one" } }, fields: {} }])) };
const bow = { $is: "bow", $id: "b", name: "Bow" }, rat = { $is: "rat", $id: "r", name: "Rat" }, pack = { $is: "pack", $id: "p", name: "Pack", items: [bow] };
const can = (thing: object) => declarable(b, thing as never, []).map((d) => d.action?.kind ?? d.event).sort();
const uses = (thing: object) => usedBy(b, thing as never).map(([at, x]) => at.join(".") + ":" + x.name);

test("a bow in hand gives its action and is in use; in a pack it isn't, and the pack is", () => {
  assert.deepEqual([can({ $is: "creature", hand: bow }).length, uses({ $is: "creature", hand: bow })], [2, ["hand:Bow"]]);
  assert.deepEqual([can({ $is: "creature", hand: pack }).length, uses({ $is: "creature", hand: pack })], [1, ["hand:Pack"]]);
});
test("someone who acts for themselves keeps their actions: a target, a list of them, and what a player or an encounter holds; and so does what's only pointed at", () => {
  const me = { $is: "creature", target: rat, allies: [rat], player: { $is: "player", creature: rat }, encounter: { $is: "encounter", creatures: [rat] }, wants: bow };
  assert.deepEqual([can(me).length, uses(me)], [1, ["player:", "encounter:"].map((x) => x + "undefined")]);
  assert.deepEqual([can({ $is: "player", creature: rat }), can({ $is: "encounter", creatures: [rat] })], [[], []]);
});
