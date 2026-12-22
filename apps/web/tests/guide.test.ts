import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_WORLD } from "@wanderlust/domain";
import { missingWords, spineSteps, worldPart, worldSteps } from "../lib/guide.ts";

test("W1: the guides' steps carry the spine's words, in order", () => {
  assert.deepEqual(spineSteps(null).map((s) => [s.label, s.status]).slice(0, 3),
    [["The table is on the platform", "done"], ["A system to play", "current"], ["Build the world", "todo"]]);
  assert.equal(worldSteps(NO_WORLD)[0]!.label, "Name it, on a system");
  assert.equal(worldSteps({ ...NO_WORLD, hasSystem: true })[1]!.status, "current");
  assert.equal(worldPart, 'Part of "From nothing to your first session" · step 2 of 6');
});

test("W1: a new world's first missing thing is a location, and its action opens the new location screen", () => {
  assert.deepEqual(missingWords("location", "w1"), { title: "No locations yet", line: "A first campaign needs a location the party can see.", action: "Add a location", href: "/worlds/w1/maps/new" });
});

test("W1: a location with no map is named, and Add the map opens it; the others open their create views", () => {
  const m = missingWords("map", "w1", { id: "loc1", name: "Harbour Ward" });
  assert.deepEqual([m.title, m.action, m.href], ["Harbour Ward has no map yet", "Add the map", "/worlds/w1/maps/loc1"]);
  assert.equal(missingWords("inhabitants", "w1").href, "/worlds/w1/creatures/new");
  assert.equal(missingWords("characterCreation", "w1").href, "/worlds/w1/professions/new");
});

test("W2: a measured map with no light is named, and Add illumination opens its level", () => {
  const m = missingWords("lighting", "w1", null, { id: "loc1", name: "Harbour Ward", level: "lv1" });
  assert.deepEqual([m.title, m.line, m.action, m.href], ["Harbour Ward has no lighting yet", "So every token sees all of it.", "Add illumination", "/worlds/w1/maps/levels/lv1/edit"]);
});

test("W2: an uploaded map with no scale says so, and opens its scale step", () => {
  const m = missingWords("map", "w1", { id: "loc1", name: "Harbour Ward", level: "lv1" });
  assert.deepEqual([m.title, m.action, m.href], ["Harbour Ward's map has no scale yet", "Set the scale", "/worlds/w1/maps/levels/lv1/scale"]);
});
