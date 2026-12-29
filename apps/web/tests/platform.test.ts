/** Platform: the one entity every system has, and the entities chosen on it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Diagram } from "@wanderlust/contracts";
import { PICKS, picked, withPlatform } from "@wanderlust/engine/system/platform";
import { addRule, entity, handleEvent, implement, pick, prune, renameCard, row } from "../lib/diagram";
import { removalProblem, removeCard } from "../lib/field-types";

const [users, , worlds] = PICKS;
function start() {
  const world = entity("World", 0, 0, [row("Commands", "Ask for a check")]), user = entity("User", 0, 0);
  const doc = withPlatform({ version: 1, cards: [world, user], wires: [] } as unknown as Diagram), platform = doc.cards.find((c) => c.app === "platform")!;
  const says = (name: string) => platform.rows.find((r) => r.name === name)!.type;
  return { doc, world, user, platform, says };
}

test("Platform is there once, beside what's drawn, and takes nobody's name", () => {
  const { doc, says } = start();
  assert.equal(withPlatform(doc), doc);
  assert.deepEqual(doc.cards.at(-1)!.rows.map((r) => r.name), ["users", "admin", "systems", "worlds", "worldReady", "createWorld", "startWorld"]);
  // An entity called World isn't taken for one until it's chosen.
  assert.deepEqual([picked(doc, "World"), says("worldReady"), says("createWorld"), says("startWorld")], [undefined, "", "system:System, gmUser:User", "world:World"]);
  assert.equal(withPlatform({ cards: [entity("Platform", 0, 0)] }).cards.at(-1)!.name, "Platform 2");
});

test("what's chosen is what its fields, event and commands are of, and stays so when it's renamed", () => {
  const { doc, world, user, platform, says } = start();
  pick(doc, worlds, world.id); pick(doc, users, user.id);
  assert.deepEqual([says("worlds"), says("users"), says("admin"), says("worldReady")], ["List of World", "List of User", "User", "world:World, gmUser:User"]);
  assert.equal(handleEvent(doc, platform, platform.rows.find((r) => r.name === "worldReady")!, world), undefined);
  const rule = addRule(doc, world.rows.at(-1)!.id)!;
  assert.deepEqual(rule.rows.filter((r) => r.group === "Outputs").map((r) => [r.name, r.type]).filter(([n]) => ["world", "gmUser"].includes(n!)), [["world", "World"], ["gmUser", "User"]]);
  renameCard(doc, world, "Realm"); prune(doc);
  assert.deepEqual([says("worlds"), says("startWorld"), says("worldReady")], ["List of Realm", "world:Realm", "world:Realm, gmUser:User"]);
  assert.equal(rule.rows.find((r) => r.name === "world")!.type, "Realm");
});

test("who gives a command is a User, once one is chosen", () => {
  const { doc, world, user } = start(), does = implement(doc, world, world.rows[0]!), given = () => does.rows.find((r) => r.name === "player")!.type;
  assert.equal(given(), "Any");
  pick(doc, users, user.id);
  assert.equal(given(), "User");
});

test("an entity that's chosen can still be removed, and then nothing is chosen", () => {
  const { doc, world, says } = start();
  pick(doc, worlds, world.id);
  assert.equal(removalProblem(doc, world), undefined);
  removeCard(doc, world); prune(doc);
  assert.deepEqual([picked(doc, "World"), says("worlds"), says("worldReady")], [undefined, "World[]", ""]);
});
