import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignNav, currentItem, destinations, runNav, setupNav, worldNav } from "../lib/nav.ts";

test("a world's navigation is U0's, in its order, on today's routes", () => {
  const nav = worldNav("w1");
  assert.deepEqual(nav.map((i) => i.label), ["Atlas", "Bestiary", "Items", "Characters", "Professions", "Effects", "Rules", "Discoveries", "Objectives", "Media", "Campaigns"]);
  assert.equal(nav[0]!.href, "/worlds/w1/maps");
  // C1a: the world's characters, and Professions as its own entry (ranks are under it).
  assert.deepEqual(nav.filter((i) => ["characters", "professions"].includes(i.key)).map((i) => [i.href, i.tabs]), [["/worlds/w1/characters", undefined], ["/worlds/w1/professions", undefined]]);
  assert.equal(currentItem(nav, "/worlds/w1/professions/ranks/r1")?.key, "professions");
  assert.equal(nav[1]!.href, "/worlds/w1/creatures");
  assert.deepEqual(nav.find((i) => i.key === "rules")!.tabs, [{ label: "Actions", href: "/worlds/w1/actions" }, { label: "Scripts", href: "/worlds/w1/scripts" }]);
});

test("a campaign's navigation has its own areas, Players and Runs; a run's has Map, Characters, Discoveries, Objectives", () => {
  assert.deepEqual(campaignNav("w", "c").map((i) => i.label), ["Atlas", "Bestiary", "Items", "Characters", "Players", "Effects", "Rules", "Discoveries", "Objectives", "Runs"]);
  assert.deepEqual(campaignNav("w", "c").find((i) => i.key === "characters")!.tabs!.map((t) => t.label), ["Catalog", "Professions"]);
  assert.deepEqual(runNav("w", "c", "r").map((i) => [i.label, i.href]), [
    ["Map", "/worlds/w/campaigns/c/runs/r/map"], ["Characters", "/worlds/w/campaigns/c/runs/r/characters"],
    ["Discoveries", "/worlds/w/campaigns/c/runs/r/discoveries"], ["Objectives", "/worlds/w/campaigns/c/runs/r/objectives"],
  ]);
  assert.deepEqual(setupNav().map((i) => i.href), ["/users", "/invite"]);
});

test("the current item is the one the path is under, tabs included", () => {
  const nav = worldNav("w1");
  assert.equal(currentItem(nav, "/worlds/w1/items/abc")?.key, "items");
  assert.equal(currentItem(nav, "/worlds/w1/scripts/s1")?.key, "rules");
  assert.equal(currentItem(nav, "/worlds/w1/itemsX"), undefined, "a route's prefix alone isn't under it");
  assert.equal(currentItem(nav, "/worlds/w1/versions"), undefined);
});

test("the app bar: Home for everyone, Setup for those who manage, Worlds for GMs (Q1, Q2)", () => {
  assert.deepEqual(destinations(["player"], "/").map((d) => d.label), ["Home"]);
  assert.deepEqual(destinations(["admin"], "/users").map((d) => [d.label, d.current]), [["Home", false], ["Setup", true]]);
  assert.deepEqual(destinations(["gm"], "/worlds/w/items").map((d) => [d.label, d.current]), [["Home", false], ["Setup", false], ["Worlds", true]]);
});

test("a world on a system of the designer's own has only the app's own areas, not Turn of the Century's", () => {
  assert.deepEqual(worldNav("w1", true).map((i) => i.label), ["Atlas", "Discoveries", "Objectives", "Media", "Campaigns"]);
});

test("in a world on the designer's own system, each list its World has is an area after Atlas", () => {
  const nav = worldNav("w1", true, [{ key: "characters", label: "Characters" }, { key: "foes", label: "Foes" }]);
  assert.deepEqual(nav.map((i) => i.label), ["Atlas", "Characters", "Foes", "Discoveries", "Objectives", "Media", "Campaigns"]);
  assert.equal(currentItem(nav, "/worlds/w1/holds/characters/x1")?.key, "holds-characters");
});

test("what a system's Campaign has comes before the world's in a campaign; with characters among it, those the players made are with the players", () => {
  const nav = campaignNav("w", "c", [{ key: "campaign:characters", label: "Characters", characters: true }, { key: "structures", label: "Structures" }]);
  assert.deepEqual(nav.map((i) => i.label), ["Atlas", "Characters", "Structures", "Bestiary", "Items", "Players", "Effects", "Rules", "Discoveries", "Objectives", "Runs"]);
  assert.equal(currentItem(nav, "/worlds/w/campaigns/c/holds/campaign:characters/x1")?.key, "holds-campaign:characters");
  assert.equal(currentItem(nav, "/worlds/w/campaigns/c/characters/x1")?.key, "players");
});
