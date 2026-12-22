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
