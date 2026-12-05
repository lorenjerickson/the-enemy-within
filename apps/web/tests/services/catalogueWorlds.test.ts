import { test } from "node:test";
import assert from "node:assert/strict";
import type { WorldId } from "@tew/domain";
import { worldsService } from "@tew/services/worlds";
import { sqliteUsers } from "@/lib/db/usersRepository";
import { sqliteWorlds } from "@/lib/db/worldsRepository";
import { sqliteCreatures, sqliteEffects, sqliteItems, sqliteProfessions } from "@/lib/db/catalogRepository";
import { listLibraryScripts, saveLibraryScript } from "@/lib/scriptLibrary";
import { item, creature } from "../db/seed";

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
