import assert from "node:assert/strict";
import { test } from "node:test";
import type { HeldBlank, HeldList } from "@wanderlust/contracts";
import { boardOf } from "../lib/level-board";
import { castOf, changedSince, insideOf, isPlayers, keyIn, nameOf, offered } from "../lib/level-tokens";

const blank = (key: string, type: HeldBlank["type"], more: Partial<HeldBlank> = {}): HeldBlank => ({ key, label: key, type, holds: "", from: [], of: [], choices: [], many: false, keys: null, starts: null, ...more });
const SLOTS = ["main hand", "armor"], beast = [blank("name", "text"), blank("token", "pick", { of: ["token"], token: "token" }), blank("health", "pick", { of: ["health"] }), blank("equipment", "pick", { of: ["item"], keys: SLOTS, from: [{ key: "items", label: "Items" }] })];
const can: HeldList["can"] = [{ id: "level", name: "Level", onMap: false, blanks: [blank("picture", "media", { place: "picture" }), blank("creatures", "pick", { of: ["beast", "pc"], many: true, place: "placed" })] },
  { id: "beast", name: "Creature", onMap: true, blanks: beast }, { id: "pc", name: "Character", onMap: true, blanks: [...beast, blank("control", "choice", { choices: ["game master", "player"], starts: "game master", token: "control" })] },
  { id: "token", name: "Token", onMap: false, blanks: [blank("position", "position", { token: "position" }), blank("art", "media", { token: "art" })] }, { id: "health", name: "Health", onMap: false, blanks: [blank("current", "number")] },
  { id: "item", name: "Item", onMap: false, blanks: [blank("name", "text"), blank("slot", "choice", { choices: [...SLOTS].reverse() })] }];
const t = (id: string, is: string, values = {}, more = {}) => ({ id, in: "*", is, what: is, name: id, revision: 1, values, onMaps: [], ...more }) as HeldList["things"][number];
const inn = t("Inn", "level", { creatures: ["b2", "Winston", "gone"] }), up = t("Upstairs", "level", { creatures: ["Mira"] });
const things = [inn, up, t("Bandit", "beast", { name: "Bandit", token: "t0" }, { in: "creatures", template: true }), t("t0", "token", { art: "face" }), t("b2", "beast", { name: "Bandit 2", token: "t2", health: "h2", equipment: { "main hand": "s2" } }, { template: true, source: { id: "Bandit", name: "Bandit" } }), t("t2", "token", { position: { x: 4, y: 5 }, art: "face" }), t("h2", "health", { current: 7 }), t("s2", "item", { slot: "main hand" }, { template: true, source: { id: "Sword", name: "Sword" } }),
  t("Winston", "pc", { name: "Winston", control: "player", token: "t3" }, { in: "characters" }), t("t3", "token", { position: { x: 1, y: 2 } }), t("Mira", "pc", { name: "Mira" }, { in: "characters" }), t("Sword", "item", { slot: "main hand" }, { in: "items", template: true }), t("Cloak", "item", {}, { in: "items", template: true })];
const lists: HeldList[] = [{ key: "items", label: "Items", can: [can[5]!], things: things.filter((x) => x.in === "items") }, { key: "*", label: "", can, things: things.filter((x) => x.in !== "items") }], cast = castOf(lists, can, inn);

test("who's on a level is there by their tokens, with what's theirs", () => {
  assert.deepEqual(cast.here.map((x) => [x.key, x.is, x.at, x.art, x.token?.id]), [["b2", "beast", { x: 4, y: 5 }, "face", "t2"], ["Winston", "pc", { x: 1, y: 2 }, null, "t3"]]);
  assert.deepEqual([Object.keys(cast.parts).sort(), cast.kin.map((k) => [k.is, k.field, k.token.position, k.token.art, k.control]), nameOf(cast.kin[0], {}), nameOf(cast.kin[0], { name: "Rat" })], [["h2", "s2"], [["beast", "creatures", "position", "art", null], ["pc", "creatures", "position", "art", "control"]], "Creature", "Rat"]);
});
test("only a creature to copy and a character can be put there, and a character says where they are", () => {
  assert.deepEqual(cast.offers.map((o) => [o.name, o.copies, o.character, o.player, o.on?.name ?? null, o.art]), [["Bandit", true, false, false, null, "face"], ["Mira", false, true, false, "Upstairs", null], ["Winston", false, true, true, "Inn", null]]);
  const names = (...a: Parameters<typeof offered>) => offered(...a).map((o) => o.name);
  assert.deepEqual([names(cast.offers, " MI"), names(cast.offers, "", "player"), names(cast.offers, "", "gm")], [["Mira"], ["Winston"], ["Bandit", "Mira"]]);
  assert.deepEqual([isPlayers(cast.kin[1], {}), isPlayers(cast.kin[1], { control: "player" }), isPlayers(cast.kin[0], { control: "player" })], [false, true, false]);
});
test("what they have of their own is filled in there, and what the world has is chosen, under the key it says", () => {
  const k = cast.kin[0]!, of = (key: string) => k.blanks.find((b) => b.key === key)!;
  assert.deepEqual([insideOf(of("health"), k), insideOf(of("equipment"), k), insideOf(of("token"), k), insideOf(of("name"), k)], ["fields", "choice", null, null]);
  assert.deepEqual([k.choices.equipment!.map((c) => [c.id, c.under]), keyIn(of("equipment"), can[5]!.blanks), keyIn(of("health"), can[5]!.blanks)], [[["Cloak", undefined], ["Sword", "main hand"]], "slot", undefined]);
});
test("a level's page shows them on its picture, and leaves them to the map", () => {
  const b = boardOf(lists, can, inn);
  assert.deepEqual([b.drawn, b.tools, b.placed.map((x) => [x.name, x.at, x.token])], [["creatures", "picture"], [], [["b2", { x: 4, y: 5 }, "creatures"], ["Winston", { x: 1, y: 2 }, "creatures"]]]);
});
test("what's changed while someone's being put down isn't lost, and what was copied for them is theirs", () => {
  const sent = { name: "Bandit", token: "t0", health: "h0" }, saved = { name: "Bandit 2", token: "t2", health: "h2" };
  assert.deepEqual([changedSince(sent, sent, saved), changedSince({ ...sent, name: "Joe" }, sent, saved)], [saved, { ...saved, name: "Joe" }]);
});
