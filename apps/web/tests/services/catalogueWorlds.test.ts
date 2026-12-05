import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId, WorldId } from "@tew/domain";
import { worldsService } from "@tew/services/worlds";
import { sqliteUsers } from "@/lib/db/usersRepository";
import { sqliteWorlds } from "@/lib/db/worldsRepository";
import { sqliteCreatures, sqliteEffects, sqliteItems, sqliteProfessions } from "@/lib/db/catalogRepository";
import { deleteLibraryScript, listLibraryScripts, saveLibraryScript } from "@/lib/scriptLibrary";
import { item, creature } from "../db/seed";
import { mapsService } from "@tew/services/maps";
import { sqliteMaps } from "@/lib/db/mapsRepository";

test("a GM starts a world of their own, alone; its catalogue starts empty and keeps to itself", () => {
  const gm = sqliteUsers.create({ name: "Gwen", username: "gwen", contact: "", roles: ["gm"] }, "pw");
  const player = sqliteUsers.create({ name: "Pat", username: "pat", contact: "", roles: ["player"] }, "pw");
  const worlds = worldsService(sqliteWorlds);
  assert.throws(() => worlds.createWorld(player, { name: "Nope", description: "" }));
  const two = worlds.createWorld(gm, { name: "Lankhmar", description: "" });
  assert.deepEqual(worlds.dashboard(gm).filter((w) => w.world.id === two).map((w) => [w.world.name, w.campaigns.length]), [["Lankhmar", 0]], "no campaign comes with it");
  const one = { worldId: 1 as WorldId }, other = { worldId: two };
  item({ name: "Lantern" }); creature("Rat"); saveLibraryScript(null, { name: "greet", description: "", source: "1" });
  assert.deepEqual([sqliteItems.items(other), sqliteCreatures.creatures(other), sqliteEffects.effects(other), sqliteProfessions.professions(other), listLibraryScripts(two)].map((l) => l.length), [0, 0, 0, 0, 0]);
  const sword = sqliteItems.saveItem(other, null, { ...sqliteItems.items(one)[0], name: "Sword" });
  sqliteProfessions.saveProfession(other, null, { name: "Thief", description: "" });
  saveLibraryScript(null, { name: "greet", description: "", source: "2" }, two); // the same name in another world is fine
  assert.deepEqual(sqliteItems.items(other).map((i) => i.id), [sword]);
  assert.ok(!sqliteItems.items(one).some((i) => i.id === sword), "World 1 doesn't see it");
  assert.deepEqual(sqliteProfessions.professions(other).map((p) => p.name), ["Thief"]);
  assert.deepEqual([listLibraryScripts(1).length, listLibraryScripts(two).length], [1, 1]);
  assert.throws(() => sqliteItems.items({ worldId: 999 as WorldId }), /No world/);
});

test("a world's locations keep to themselves: listing, opening and parents", () => {
  const gm = sqliteUsers.create({ name: "Lou", username: "lou", contact: "", roles: ["gm"] }, "pw");
  const two = worldsService(sqliteWorlds).createWorld(gm, { name: "Nehwon", description: "" });
  const maps = mapsService(sqliteMaps), one = { worldId: 1 as WorldId }, other = { worldId: two };
  const keep = maps.saveLocation(one, null, { parentId: null, name: "Keep", description: "" });
  assert.deepEqual(maps.locations(other), [], "a new world's Locations starts empty");
  const city = maps.saveLocation(other, null, { parentId: null, name: "City", description: "" });
  assert.deepEqual(maps.locations(other).map((l) => l.name), ["City"]);
  assert.ok(!maps.locations(one).some((l) => l.id === city), "World 1 doesn't see it");
  assert.equal(maps.location(other, keep), undefined, "nor can another world open World 1's");
  assert.throws(() => maps.saveLocation(other, null, { parentId: keep, name: "Cellar", description: "" }), /Unknown parent/);
});

test("a campaign adds to its world's catalogue: it sees the world's, can't change them, and the world doesn't see its own", () => {
  const world = { worldId: 1 as WorldId }, camp = { worldId: 1 as WorldId, campaignId: 1 as CampaignId };
  item({ name: "Rope" }); creature("Bat"); saveLibraryScript(null, { name: "toll", description: "", source: "1" });
  const rope = sqliteItems.items(world).find((i) => i.name === "Rope")!, bat = sqliteCreatures.creatures(world).find((c) => c.name === "Bat")!;
  const fire = sqliteEffects.saveEffect(world, null, { ...sqliteEffects.effects(world)[0], name: "Singed" } as never);
  const toll = listLibraryScripts(1).find((s) => s.name === "toll")!;
  // The campaign sees the world's, and adds its own.
  assert.ok(sqliteItems.items(camp).some((i) => i.id === rope.id));
  const hook = sqliteItems.saveItem(camp, null, { ...rope, name: "Grappling hook" });
  const imp = sqliteCreatures.saveCreature(camp, null, { ...bat, name: "Imp" });
  const curse = sqliteEffects.saveEffect(camp, null, { ...sqliteEffects.effect(world, fire)!, name: "Cursed" } as never);
  const bell = saveLibraryScript(null, { name: "bell", description: "", source: "2" }, 1, 1);
  assert.ok("id" in bell);
  assert.deepEqual([sqliteItems.items(camp).some((i) => i.id === hook), sqliteCreatures.creatures(camp).some((c) => c.id === imp), sqliteEffects.effects(camp).some((e) => e.id === curse), listLibraryScripts(1, 1).some((s) => s.name === "bell")], [true, true, true, true]);
  // The world doesn't see the campaign's own.
  assert.deepEqual([sqliteItems.items(world).some((i) => i.id === hook), sqliteCreatures.creatures(world).some((c) => c.id === imp), sqliteEffects.effects(world).some((e) => e.id === curse), listLibraryScripts(1).some((s) => s.name === "bell")], [false, false, false, false]);
  // The campaign can't change the world's; it changes its own; the world can't change the campaign's.
  assert.throws(() => sqliteItems.saveItem(camp, rope.id, { ...rope, name: "Frayed rope" }), /From the world: read-only here/);
  assert.throws(() => sqliteCreatures.saveCreature(camp, bat.id, { ...bat, name: "Big bat" }), /read-only/);
  assert.throws(() => sqliteEffects.removeEffect(camp, fire), /read-only/);
  assert.throws(() => saveLibraryScript(toll.id, { ...toll, source: "3" }, 1, 1), /read-only/);
  assert.throws(() => deleteLibraryScript(toll.id, 1), /read-only/);
  sqliteItems.saveItem(camp, hook, { ...rope, name: "Hook" });
  assert.equal(sqliteItems.items(camp).find((i) => i.id === hook)?.name, "Hook");
  assert.throws(() => sqliteItems.saveItem(world, hook, { ...rope, name: "Mine now" }), /read-only/);
});
