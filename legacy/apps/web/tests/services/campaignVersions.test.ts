import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId, LevelId, StructureId, WorldId } from "@tew/domain";
import { mapsService } from "@tew/services/maps";
import { sqliteItems } from "@/lib/db/catalogRepository";
import { sqliteMaps } from "@/lib/db/mapsRepository";
import { sqliteStructures } from "@/lib/db/structuresRepository";
import { authoring } from "@/lib/db/runState";
import { runScope } from "@/lib/db/worldsRepository";
import { getItem } from "@/lib/db/items";
import { latestCampaignVersion, pinCampaign, pinRun, publishCampaign, publishWorld, runCampaignPin } from "@/lib/db/versions";
import { item } from "../db/seed";

const world = { worldId: 1 as WorldId }, camp = { worldId: 1 as WorldId, campaignId: 1 as CampaignId };

test("a run plays a published version of its campaign: campaign and world changes reach it only when its GM updates", () => {
  assert.throws(() => publishCampaign(1), /Publish a version of its world first/);
  item({ name: "Rope" });
  const rope = sqliteItems.items(world).find((i) => i.name === "Rope")!;
  pinCampaign(1, publishWorld(1));
  const run = runScope(1); // play's scope
  // The campaign adds an item and a location with a door, then publishes; the run plays that version.
  const lamp = sqliteItems.saveItem(camp, null, { ...rope, name: "Lamp" });
  const inn = mapsService(sqliteMaps).saveLocation(camp, null, { parentId: null, name: "Inn", description: "" });
  const room = sqliteMaps.addLevel(authoring(1), inn, "Room") as LevelId;
  const door = sqliteStructures.addStructure(authoring(1), room, { kind: "door", x1: 0, y1: 0, x2: 1, y2: 0, targetLevelId: null }) as StructureId;
  const v1 = publishCampaign(1);
  assert.equal(latestCampaignVersion(1), v1);
  pinRun(1, v1);
  assert.equal(runCampaignPin(1), v1);

  // The campaign's GM keeps working, and the world's GM publishes a new world version the campaign takes.
  sqliteItems.saveItem(camp, lamp, { ...rope, name: "Oil lamp" });
  sqliteItems.saveItem(camp, null, { ...rope, name: "Candle" });
  sqliteStructures.setEnds(authoring(1), door, { x1: 4, y1: 4, x2: 5, y2: 4 });
  sqliteItems.saveItem(world, rope.id, { ...rope, name: "Hemp rope" });
  pinCampaign(1, publishWorld(1));

  // The Campaign area sees it all; the run still plays campaign version 1 (and the world version that was built on).
  assert.ok(sqliteItems.items(camp).some((i) => i.name === "Oil lamp") && sqliteItems.items(camp).some((i) => i.name === "Hemp rope"));
  const played = sqliteItems.items(run).map((i) => i.name);
  assert.ok(played.includes("Lamp") && played.includes("Rope") && !played.includes("Candle") && !played.includes("Oil lamp") && !played.includes("Hemp rope"));
  assert.equal(getItem(lamp)?.name, "Lamp", "play's lookups too");
  assert.equal(sqliteStructures.structure(run, door)?.x1, 0);
  assert.ok(sqliteMaps.locations(run).some((l) => l.name === "Inn"));

  // Publishing doesn't move the run; updating does, all of it, the world's change included.
  const v2 = publishCampaign(1);
  assert.equal(runCampaignPin(1), v1);
  pinRun(1, v2);
  const now = sqliteItems.items(run).map((i) => i.name);
  assert.ok(now.includes("Oil lamp") && now.includes("Candle") && now.includes("Hemp rope") && !now.includes("Lamp"));
  assert.equal(sqliteStructures.structure(run, door)?.x1, 4);
  assert.throws(() => pinRun(1, 99), /No version 99/);
});
