import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_WORLD, progress, spineGuide, worldBuilt, worldGuide, worldMissing, type WorldFacts } from "../src/index.ts";

const statuses = (steps: { key: string; status: string }[]) => Object.fromEntries(steps.map((s) => [s.key, s.status]));
const fresh: WorldFacts = { ...NO_WORLD, hasSystem: true };

test("W1: a GM with no world is on \"A system to play\"; the table is already on the platform", () => {
  assert.deepEqual(statuses(spineGuide(null)), { table: "done", system: "current", world: "todo", campaign: "todo", seat: "todo", sessionZero: "todo" });
});

test("W1: a new world on a system: \"A system to play\" is done, \"Build the world\" is current", () => {
  assert.deepEqual(statuses(spineGuide(fresh)).system, "done");
  assert.deepEqual(statuses(spineGuide(fresh)).world, "current");
});

test("W1: Build a world, before the world exists, is on naming it on a system", () => {
  const s = statuses(worldGuide(NO_WORLD));
  assert.equal(s.system, "current");
  assert.ok(Object.entries(s).filter(([k]) => k !== "system").every(([, v]) => v === "todo"));
});

test("W1: Build a world follows the data: a location with no map isn't done; one with a map is", () => {
  assert.equal(statuses(worldGuide(fresh)).location, "current");
  assert.equal(statuses(worldGuide({ ...fresh, locations: 1, locationsWithoutMap: 1 })).location, "current");
  const mapped = statuses(worldGuide({ ...fresh, locations: 2, locationsWithoutMap: 1 }));
  assert.equal(mapped.location, "done");
  assert.equal(mapped.illumination, "current", "W2: lighting comes next, once a map is measured");
});

test("W1: optional steps passed over are skipped; the world is built without them", () => {
  const w: WorldFacts = { ...fresh, locations: 1, locationsWithoutMap: 0, locationsLit: 1, charactersAndCreatures: 3, characterCreation: 1 };
  const s = statuses(worldGuide(w));
  assert.deepEqual([s.items, s.lore, s.characterCreation], ["skipped", "skipped", "done"]);
  assert.ok(worldBuilt(w));
  assert.equal(statuses(spineGuide(w)).world, "done");
  assert.equal(statuses(spineGuide(w)).campaign, "current");
  assert.ok(!worldBuilt({ ...w, characterCreation: 0 }), "character creation isn't optional");
});

test("W1: an optional step is never current while a required step is unfinished; the guide agrees with World home", () => {
  const w = { ...fresh, locations: 1, locationsLit: 1, charactersAndCreatures: 1 };
  const s = statuses(worldGuide(w));
  assert.equal(s.characterCreation, "current");
  assert.deepEqual([s.items, s.lore], ["todo", "todo"]);
  assert.deepEqual(worldMissing(w), ["characterCreation"]);
});

test("W1: once every required step is done, the first optional step not done is current", () => {
  const s = statuses(worldGuide({ ...fresh, locations: 1, locationsLit: 1, charactersAndCreatures: 1, characterCreation: 1, discoveries: 1 }));
  assert.equal(s.items, "skipped");
  assert.equal(s.lore, "done");
  const t = statuses(worldGuide({ ...fresh, locations: 1, locationsLit: 1, charactersAndCreatures: 1, characterCreation: 1 }));
  assert.equal(t.items, "skipped", "passed over: character creation, later, is done");
});

test("W1: progress has one current step at most, and none when everything is done", () => {
  assert.deepEqual(progress([{ key: "a", done: true }, { key: "b", done: true }]).map((s) => s.status), ["done", "done"]);
  assert.equal(progress([{ key: "a", done: false }, { key: "b", done: false }]).filter((s) => s.status === "current").length, 1);
});

test("W1: World home names the first missing thing first", () => {
  assert.deepEqual(worldMissing(fresh), ["location", "inhabitants", "characterCreation"]);
  assert.deepEqual(worldMissing({ ...fresh, locations: 1, locationsWithoutMap: 1 })[0], "map");
  assert.deepEqual(worldMissing({ ...fresh, locations: 2, locationsWithoutMap: 1, locationsLit: 1, charactersAndCreatures: 1, characterCreation: 1 }), []);
});

test("W2: a measured map with no light yet: \"Add illumination\" is current, and World home names the lighting next", () => {
  const mapped = { ...fresh, locations: 1 };
  const s = statuses(worldGuide(mapped));
  assert.deepEqual([s.location, s.illumination], ["done", "current"]);
  assert.deepEqual(worldMissing(mapped), ["lighting", "inhabitants", "characterCreation"]);
  assert.equal(statuses(worldGuide({ ...mapped, locationsLit: 1 })).illumination, "done");
  assert.ok(!worldMissing({ ...fresh, locations: 1, locationsWithoutMap: 1 }).includes("lighting"), "no map, no lighting asked for yet");
});

test("a world on a system of the designer's own isn't asked for Turn of the Century's creatures, items or professions", () => {
  const own = { ...fresh, ownSystem: true }, lit = { ...own, locations: 1, locationsLit: 1 };
  assert.deepEqual(worldGuide(own).map((s) => s.key), ["system", "location", "illumination", "lore"]);
  assert.deepEqual([worldMissing(own), worldMissing({ ...own, locations: 1 }), worldMissing(lit)], [["location"], ["lighting"], []]);
  assert.ok(worldBuilt(lit) && !worldBuilt({ ...lit, ownSystem: false }));
});
