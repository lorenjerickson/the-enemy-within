import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId, WorldId } from "@tew/domain";
import { sqliteActions, sqliteCreatures, sqliteEffects, sqliteItems, sqliteProfessions, sqliteRankGrants } from "@/lib/db/catalogRepository";
import { getRank } from "@/lib/db/professions";
import { campaignPin, latestWorldVersion, pinCampaign, pinOf, publishWorld } from "@/lib/db/versions";
import { getItem } from "@/lib/db/items";
import { getStandingUses, setStandingEffects } from "@/lib/db/effects";
import { listLibraryScripts, saveLibraryScript } from "@/lib/scriptLibrary";
import type { ActionFields } from "@tew/services/catalog";
import { item, creature } from "../db/seed";

const world = { worldId: 1 as WorldId }, camp = { worldId: 1 as WorldId, campaignId: 1 as CampaignId };
const poke: ActionFields = {
  name: "Poke", description: "", roll: "normal", attack: "", damage: "1d2", damageType: "piercing", radius: 0, split: false, boosts: [], rollGrants: [],
  durationAmount: 0, durationUnit: "", seconds: 2, rangeFt: 5, areaShape: "", areaFt: 0, saveDc: 12, saveAttr: "agility", saveHalf: false, areaLasts: false,
  areaAt: "", areaFires: "end", targetWho: "enemy", targetCount: "one", targetN: 1, targets: "others", effects: [], kind: "action",
};

test("a campaign is built on a published version of its world: later world edits reach it only when its GM updates", () => {
  assert.equal(campaignPin(1), undefined, "an empty database's campaign isn't pinned: it reads the working state");
  item({ name: "Spoon" }); creature("Moth"); saveLibraryScript(null, { name: "hum", description: "", source: "1" });
  const spoon = sqliteItems.items(world).find((i) => i.name === "Spoon")!, moth = sqliteCreatures.creatures(world).find((c) => c.name === "Moth")!;
  sqliteActions.saveAction(world, null, { kind: "item", id: spoon.id }, poke);
  const singed = sqliteEffects.effects(world)[0].id;
  setStandingEffects({ item_id: spoon.id }, [singed]);

  const v1 = publishWorld(1);
  assert.equal(latestWorldVersion(1), v1);
  pinCampaign(1, v1);
  assert.deepEqual(pinOf(camp), { worldId: 1, campaignId: 1, version: v1 });

  // The world's GM keeps working: renames, a new item, an action changed, an effect while equipped removed, a script added.
  sqliteItems.saveItem(world, spoon.id, { ...spoon, name: "Ladle" });
  item({ name: "Fork" });
  sqliteActions.saveAction(world, null, { kind: "item", id: spoon.id }, { ...poke, name: "Scoop" });
  setStandingEffects({ item_id: spoon.id }, []);
  saveLibraryScript(null, { name: "buzz", description: "", source: "2" });
  sqliteCreatures.saveCreature(world, moth.id, { ...moth, name: "Big moth" });

  // The World area sees it all; the campaign (and play, Run 1's) still has version 1.
  assert.ok(sqliteItems.items(world).some((i) => i.name === "Ladle") && sqliteItems.items(world).some((i) => i.name === "Fork"));
  const campItems = sqliteItems.items(camp).map((i) => i.name);
  assert.ok(campItems.includes("Spoon") && !campItems.includes("Ladle") && !campItems.includes("Fork"));
  assert.equal(sqliteItems.item(camp, spoon.id)?.name, "Spoon");
  assert.equal(getItem(spoon.id)?.name, "Spoon", "play reads the run's pin");
  assert.deepEqual(sqliteActions.actions(camp, { kind: "item", id: spoon.id }).map((a) => a.name), ["Poke"]);
  assert.deepEqual(getStandingUses({ item_id: spoon.id }).map((u) => u.id), [singed]);
  assert.deepEqual(listLibraryScripts(pinOf(camp)).map((s) => s.name), ["hum"]);
  assert.equal(sqliteCreatures.creature(camp, moth.id)?.name, "Moth");

  // The campaign's own additions are seen as they are now.
  const cup = sqliteItems.saveItem(camp, null, { ...spoon, name: "Cup" });
  assert.ok(sqliteItems.items(camp).some((i) => i.id === cup));

  // Publishing doesn't move the campaign; updating does, all of it.
  const v2 = publishWorld(1);
  assert.equal(campaignPin(1), v1);
  pinCampaign(1, v2);
  const now = sqliteItems.items(camp).map((i) => i.name);
  assert.ok(now.includes("Ladle") && now.includes("Fork") && now.includes("Cup") && !now.includes("Spoon"));
  assert.deepEqual(sqliteActions.actions(camp, { kind: "item", id: spoon.id }).map((a) => a.name).sort(), ["Poke", "Scoop"]);
  assert.deepEqual(getStandingUses({ item_id: spoon.id }), []);
  assert.deepEqual(listLibraryScripts(pinOf(camp)).map((s) => s.name).sort(), ["buzz", "hum"]);
  assert.equal(sqliteCreatures.creature(camp, moth.id)?.name, "Big moth");
  assert.throws(() => pinCampaign(1, 99), /No version 99/);
});

test("professions and ranks are versioned too: how they advance, what they grant, their actions", () => {
  const watch = sqliteProfessions.saveProfession(world, null, { name: "Watch", description: "" });
  const recruit = sqliteProfessions.saveRank(world, null, { name: "Recruit", description: "", professionId: watch });
  const guard = sqliteProfessions.saveRank(world, null, { name: "Guard", description: "", professionId: watch });
  sqliteProfessions.link(world, recruit, guard);
  sqliteRankGrants.addModifier(world, recruit, { target: "might", value: "+1" } as never);
  item({ name: "Badge" });
  const badge = sqliteItems.items(world).find((i) => i.name === "Badge")!;
  sqliteRankGrants.grantItem(world, recruit, badge.id);
  sqliteActions.saveAction(world, null, { kind: "rank", id: recruit }, { ...poke, name: "Arrest" });
  pinCampaign(1, publishWorld(1));

  // The world's GM reworks it after publishing.
  sqliteProfessions.saveProfession(world, watch, { name: "City watch", description: "" });
  sqliteProfessions.saveRank(world, recruit, { name: "Cadet", description: "", professionId: watch });
  const captain = sqliteProfessions.saveRank(world, null, { name: "Captain", description: "", professionId: watch });
  sqliteProfessions.link(world, guard, captain);
  sqliteRankGrants.addModifier(world, recruit, { target: "agility", value: "+1" } as never);
  sqliteRankGrants.revokeItem(world, recruit, badge.id);
  sqliteActions.saveAction(world, null, { kind: "rank", id: recruit }, { ...poke, name: "Chase" });

  // The campaign (and play) still has the published version.
  assert.equal(sqliteProfessions.profession(camp, watch)?.name, "Watch");
  assert.equal(sqliteProfessions.rank(camp, recruit)?.name, "Recruit");
  assert.equal(getRank(recruit)?.name, "Recruit", "play reads the run's pin");
  assert.deepEqual(sqliteProfessions.ranks(camp, watch).map((r) => r.name).sort(), ["Guard", "Recruit"]);
  assert.deepEqual(sqliteProfessions.nextRanks(camp, guard), []);
  assert.deepEqual(sqliteRankGrants.modifiers(camp, recruit).map((m) => m.target), ["might"]);
  assert.deepEqual(sqliteRankGrants.startingItems(camp, recruit).map((i) => i.name), ["Badge"]);
  assert.deepEqual(sqliteActions.actions(camp, { kind: "rank", id: recruit }).map((a) => a.name), ["Arrest"]);
  // The World area has the rework; updating brings it in.
  assert.equal(sqliteProfessions.rank(world, recruit)?.name, "Cadet");
  pinCampaign(1, publishWorld(1));
  assert.equal(sqliteProfessions.profession(camp, watch)?.name, "City watch");
  assert.deepEqual(sqliteProfessions.nextRanks(camp, guard).map((r) => r.name), ["Captain"]);
  assert.deepEqual(sqliteRankGrants.modifiers(camp, recruit).map((m) => m.target).sort(), ["agility", "might"]);
  assert.deepEqual(sqliteRankGrants.startingItems(camp, recruit), []);
  assert.deepEqual(sqliteActions.actions(camp, { kind: "rank", id: recruit }).map((a) => a.name).sort(), ["Arrest", "Chase"]);
});
