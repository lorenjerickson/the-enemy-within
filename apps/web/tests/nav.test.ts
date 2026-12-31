import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignNav, currentItem, destinations, setupNav, worldNav } from "../lib/nav.ts";

const lists = [{ key: "characters", label: "Characters" }, { key: "foes", label: "Foes" }];

test("a world's navigation is the world, each list its World has, its media and its campaigns", () => {
  const nav = worldNav("w1", lists);
  assert.deepEqual(nav.map((i) => [i.label, i.href]), [["World", "/worlds/w1"], ["Characters", "/worlds/w1/holds/characters"], ["Foes", "/worlds/w1/holds/foes"], ["Media", "/worlds/w1/media"], ["Campaigns", "/worlds/w1/campaigns"]]);
  assert.deepEqual(worldNav("w1").map((i) => i.label), ["World", "Media", "Campaigns"]);
  const located = worldNav("w1", lists, true);
  assert.deepEqual(located.slice(0, 3).map((i) => i.label), ["World", "Locations", "Characters"], "its locations come first, when its World has one");
  for (const p of ["", "/l1", "/new"]) assert.equal(currentItem(located, "/worlds/w1/locations" + p)?.key, "locations");
});

test("a campaign's is the campaign, its lists, then its copy of the world's", () => {
  const nav = campaignNav("w", "c", [{ key: "campaign:characters", label: "Characters" }, { key: "structures", label: "Structures" }]);
  assert.deepEqual(nav.map((i) => i.label), ["Campaign", "Characters", "Structures"]);
  assert.equal(currentItem(nav, "/worlds/w/campaigns/c/holds/campaign:characters/x1")?.key, "holds-campaign:characters");
  assert.equal(currentItem(nav, "/worlds/w/campaigns/c/own")?.key, "home");
  assert.deepEqual(setupNav().map((i) => i.href), ["/users", "/invite"]);
});

test("the current item is the one the path is under; the world's own things and fields are the world's", () => {
  const nav = worldNav("w1", lists);
  assert.equal(currentItem(nav, "/worlds/w1/holds/characters/x1")?.key, "holds-characters");
  for (const p of ["", "/fields", "/things/t1"]) assert.equal(currentItem(nav, "/worlds/w1" + p)?.key, "home");
  assert.equal(currentItem(nav, "/worlds/w1/mediaX"), undefined, "a route's prefix alone isn't under it");
  assert.equal(currentItem(nav, "/worlds/w1/versions"), undefined);
});

test("the app bar: Home for everyone, Setup for those who manage, Worlds for GMs (Q1, Q2)", () => {
  assert.deepEqual(destinations(["player"], "/").map((d) => d.label), ["Home"]);
  assert.deepEqual(destinations(["admin"], "/users").map((d) => [d.label, d.current]), [["Home", false], ["Setup", true]]);
  assert.deepEqual(destinations(["gm"], "/worlds/w/items").map((d) => [d.label, d.current]), [["Home", false], ["Setup", false], ["Worlds", true]]);
});
