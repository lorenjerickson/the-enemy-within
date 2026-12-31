import assert from "node:assert/strict";
import { test } from "node:test";
import type { HeldBlank, HeldList, WorldsOwn } from "@wanderlust/contracts";
import { goesToo } from "../lib/held";
import { crumbsTo, goesWith, locationsOf, pageOf, partsOf } from "../lib/locations";

const blank = (key: string, type: HeldBlank["type"], more: Partial<HeldBlank> = {}): HeldBlank => ({ key, label: key, type, holds: "", choices: [], many: false, keys: null, starts: null, from: [], of: [], ...more });
const thing = (id: string, is: string, name: string, values = {}) => ({ id, in: "*", is, name, what: is, revision: 1, values, onMaps: [] });
const words = ["public", "private", "revealed"].map((k) => blank(k, "text"));
const place = [blank("name", "text"), blank("levels", "pick", { many: true, of: ["level"], place: "levels" }), blank("locations", "pick", { many: true, of: ["place"] }), blank("description", "pick", { of: ["told"] }), blank("climate", "text")];
const can = [{ id: "place", name: "Location", onMap: false, blanks: place }, { id: "level", name: "Level", onMap: false, blanks: [blank("name", "text"), blank("backgroundImage", "media", { place: "picture" })] }, { id: "told", name: "Disclosed Description", onMap: false, blanks: words }];
const world = [blank("name", "text"), blank("location", "pick", { of: ["place"] })];
const has = (location: string | null, things: ReturnType<typeof thing>[]) => {
  const own = { of: { id: "world", name: "World", blanks: world }, thing: { ...thing("w", "world", "World", { location }), in: "" } } as unknown as NonNullable<WorldsOwn["own"]>;
  return { own, all: [{ key: "", label: "", can: [{ ...own.of, onMap: false }], things: [own.thing] }, { key: "*", label: "", can, things }] as HeldList[] };
};
const three = has("reach", [thing("reach", "place", "The Reach", { levels: ["valley"], locations: ["inn"] }), thing("inn", "place", "The Inn", { levels: ["ground", "cellar"], locations: ["shed"] }), thing("shed", "place", "The Shed"), thing("lost", "place", "Nowhere"), thing("valley", "level", "Valley"), thing("ground", "level", "Ground floor"), thing("cellar", "level", "Cellar")]);

test("a world's locations are its own and all of those in it, however deep, each once", () => {
  const l = locationsOf(three.all, three.own);
  assert.deepEqual([l.root?.key, l.first?.name, l.every.map((t) => t.name)], ["location", "The Reach", ["The Reach", "The Inn", "The Shed"]]);
  const none = has(null, []);
  assert.deepEqual([locationsOf(none.all, none.own).first, locationsOf(none.all, none.own).every], [null, []]);
  const round = has("a", [thing("a", "place", "A", { locations: ["b"] }), thing("b", "place", "B", { locations: ["a"] })]);
  assert.equal(locationsOf(round.all, round.own).every.length, 2, "two that are in each other end");
});

test("the way to a level is each location it's in, and each opens on its own page", () => {
  const l = locationsOf(three.all, three.own);
  assert.deepEqual(crumbsTo(l, three.all, "/w", "Olden Marches", "ground"), [{ name: "Olden Marches", href: "/w" }, { name: "The Reach", href: "/w/locations/reach" }, { name: "The Inn", href: "/w/locations/inn" }]);
  assert.deepEqual(crumbsTo(l, three.all, "/w", "Olden Marches", "inn", true).map((c) => c.name), ["Olden Marches", "The Reach", "The Inn"], "a new one in the inn");
  assert.deepEqual(crumbsTo(l, three.all, "/w", "Olden Marches", null).map((c) => c.name), ["Olden Marches"]);
  assert.deepEqual(["ground", "inn"].map((id) => pageOf(l, "/w", l.things.get(id)!)), ["/w/things/ground/map", "/w/locations/inn"]);
});

test("what's written about a location is apart from its other fields, and removing it says what goes too", () => {
  const l = locationsOf(three.all, three.own), parts = partsOf(l, "place");
  assert.deepEqual([parts.name, parts.levels?.key, parts.inner?.key, parts.written.map((w) => [w.b.key, w.of.id]), parts.rest.map((b) => b.key)], ["name", "levels", "locations", [["description", "told"]], ["climate"]]);
  assert.equal(goesWith(l, goesToo(three.all, "reach")), "The 2 locations and 3 levels in it go too. ");
  assert.equal(goesWith(l, goesToo(three.all, "shed")), "");
});
