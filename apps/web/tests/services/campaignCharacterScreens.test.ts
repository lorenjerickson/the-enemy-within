import { test } from "node:test";
import assert from "node:assert/strict";
import type { CampaignId, CharacterId, RunId, UserId, WorldId } from "@tew/domain";
import type { CampaignScope, RunScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { sqliteCharacters } from "@/lib/db/charactersRepository";
import { campaignCharacter, campaignCharacters, saveCampaignCharacter } from "@/lib/db/campaignCharacters";
import { createPlayerCharacter, joinRun } from "@/lib/db/playerCharacters";
import { characterLayers, dropOwn, setOwn } from "@/lib/db/runCharacters";
import { pinCampaign, pinRun, publishCampaign, publishWorld } from "@/lib/db/versions";
import { creature, RUN } from "../db/seed";

const CAMPAIGN = { worldId: 1 as WorldId, campaignId: 1 as CampaignId } as CampaignScope;
const sheet = (name: string, o: Record<string, unknown> = {}) => ({ name, description: "", image: null, tokenOverhead: null, tokenSide: null, height: 1.8,
  type: "humanoid", attributes: {}, equipment: {}, health: "9d9", movement: {}, ...o }) as never;

test("the campaign's characters: what differs from the creature it's based on is its own; it can be based on another", () => {
  const human = creature("Human", { health: "1d10" }), construct = creature("Construct", { health: "2d12" });
  const mother = saveCampaignCharacter(CAMPAIGN, null, human, sheet('"Mother"', { description: "an ancient machine" }));
  const own = JSON.parse(db.prepare<[number], { own: string }>("SELECT own FROM campaign_characters WHERE id = ?").get(mother)!.own);
  assert.deepEqual([own.name, own.description, "health" in own, "type" in own], ['"Mother"', "an ancient machine", false, false], "its hit dice and type aren't its own: they're Human's");
  saveCampaignCharacter(CAMPAIGN, mother, construct, sheet('"Mother"', { description: "an ancient machine" }));
  const c = campaignCharacter(CAMPAIGN, mother)!;
  assert.deepEqual([c.name, c.health, c.basedOnName], ['"Mother"', "2d12", "Construct"], "based on Construct now");
  assert.deepEqual(campaignCharacters(CAMPAIGN).map((x) => x.name), ['"Mother"']);
  assert.throws(() => saveCampaignCharacter({ ...CAMPAIGN, campaignId: 99 as CampaignId }, mother, construct, sheet("x")), /campaign/);
});

test("a run's characters say what they are; a field changed in the run goes back to the campaign's", () => {
  const human = creature("Human", { health: "1d10" });
  const finch = saveCampaignCharacter(CAMPAIGN, null, human, sheet("Reginald Finch"));
  pinCampaign(1, publishWorld(1));
  const run = { ...RUN, runId: Number(db.prepare("INSERT INTO runs (campaign_id, name) VALUES (1, 'Five')").run().lastInsertRowid) as RunId } as RunScope;
  pinRun(run.runId, publishCampaign(1));
  const copy = db.prepare<[number, number], { id: number }>("SELECT id FROM run_characters WHERE run_id = ? AND campaign_character_id = ?").get(run.runId, finch)!.id as CharacterId;
  setOwn("run_characters", "id = ?", [copy], { name: "Reggie", height: 1.6 });
  const ann = Number(db.prepare("INSERT INTO users (name, username, password_hash) VALUES ('Ann', 'ann5', 'x')").run().lastInsertRowid) as UserId;
  const milo = joinRun(run, createPlayerCharacter(ann, human as never, { name: "Milo" }));
  const loner = sqliteCharacters.saveCharacter(run, null, human as never, sheet("Stranger"));

  const layers = characterLayers(run.runId);
  assert.deepEqual(layers.get(copy), { kind: "campaign", campaignCharacterId: finch, changed: ["name", "height"] });
  assert.deepEqual([layers.get(milo), layers.get(loner)], [{ kind: "player", player: "Ann" }, { kind: "run" }]);

  dropOwn(run.runId, copy, "name");
  assert.equal(sqliteCharacters.character(run, copy)?.name, "Reginald Finch", "back to the campaign's");
  assert.deepEqual((characterLayers(run.runId).get(copy) as { changed: string[] }).changed, ["height"]);
  dropOwn(RUN.runId, copy, "height");
  assert.equal(sqliteCharacters.character(run, copy)?.height, 1.6, "another run can't touch it");
});
