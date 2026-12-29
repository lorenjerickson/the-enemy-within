/** Platform: the one entity every system has, and the entities chosen on it. */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Diagram } from "@wanderlust/contracts";
import { INSTANCES, joinedEvent, PICKS, picked, withPlatform } from "@wanderlust/engine/system/platform";
import { addRule, entity, handleEvent, implement, notOfJoining, pick, pickJoined, prune, renameCard, row } from "../lib/diagram";
import { removalProblem, removeCard } from "../lib/field-types";

const [users, , worlds, instances] = PICKS;
function start() {
  const world = entity("World", 0, 0, [row("Commands", "Ask for a check")]), user = entity("User", 0, 0);
  const doc = withPlatform({ version: 1, cards: [world, user], wires: [] } as unknown as Diagram), platform = doc.cards.find((c) => c.app === "platform")!;
  const says = (name: string) => platform.rows.find((r) => r.name === name)!.type;
  return { doc, world, user, platform, says };
}

test("Platform is there once, beside what's drawn, and takes nobody's name", () => {
  const { doc, says } = start();
  assert.equal(withPlatform(doc), doc);
  assert.deepEqual(doc.cards.at(-1)!.rows.map((r) => r.name), ["users", "admin", "systems", "worlds", "campaignInstances", "worldReady", "createWorld", "startWorld"]);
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

test("a campaign instance is chosen, and which of its events says a character joined; either goes when it's removed", () => {
  const { doc, says, platform } = start(), joined = { ...row("Publishes", "characterJoined"), type: "character:Character" }, game = entity("Campaign Instance", 0, 0, [joined]), character = entity("Character", 0, 0);
  character.stands = "characters"; doc.cards.push(game, character);
  pick(doc, instances, game.id);
  // Its name says nothing: no event is taken until it's chosen.
  assert.deepEqual([says("campaignInstances"), joinedEvent(doc)], ["List of Campaign Instance", undefined]);
  pickJoined(doc, joined.id);
  assert.deepEqual([joinedEvent(doc), notOfJoining(doc, joined)], [joined.id, undefined]);
  assert.equal(notOfJoining(doc, { type: "character:Character, luck:Number" }), "luck");
  game.rows = []; prune(doc);
  assert.deepEqual([joinedEvent(doc), platform.rows.find((r) => r.id === INSTANCES)!.event], [undefined, undefined]);
  game.rows.push(joined); pickJoined(doc, joined.id); removeCard(doc, game); prune(doc);
  assert.deepEqual([picked(doc, "Campaign Instance"), says("campaignInstances"), platform.rows.find((r) => r.id === INSTANCES)!.event], [undefined, "Campaign Instance[]", undefined]);
});

test("a system from before gets the campaign instance on its Platform, and keeps what it had chosen", () => {
  const { doc, world, platform } = start();
  pick(doc, worlds, world.id); platform.rows = platform.rows.filter((r) => r.id !== INSTANCES);
  const now = withPlatform(doc);
  assert.deepEqual(now.cards.find((c) => c.app === "platform")!.rows.map((r) => r.name), ["users", "admin", "systems", "worlds", "campaignInstances", "worldReady", "createWorld", "startWorld"]);
  assert.equal(picked(now, "World"), world.id);
});
