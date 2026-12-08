import { test } from "node:test";
import assert from "node:assert/strict";
import type { CharacterId, RunId } from "@tew/domain";
import type { RunScope } from "@tew/services/scope";
import { db } from "@/lib/db/connection";
import { sqliteCharacters } from "@/lib/db/charactersRepository";
import { campaignCharacters } from "@/lib/db/campaignCharacters";
import { setOwn } from "@/lib/db/runCharacters";
import { pinCampaign, pinRun, publishCampaign, publishWorld } from "@/lib/db/versions";
import { creature, RUN } from "../db/seed";

/** One of the campaign's characters: an instance of `kind` with its own values. */
const define = (kind: number, own: Record<string, unknown>) =>
  Number(db.prepare("INSERT INTO campaign_characters (campaign_id, creature_id, own) VALUES (1, ?, ?)").run(kind, JSON.stringify(own)).lastInsertRowid);
const newRun = (name: string) => ({ ...RUN, runId: Number(db.prepare("INSERT INTO runs (campaign_id, name) VALUES (1, ?)").run(name).lastInsertRowid) as RunId }) as RunScope;
const copyOf = (run: RunScope, def: number) => db.prepare<[number, number], { id: CharacterId }>("SELECT id FROM run_characters WHERE run_id = ? AND campaign_character_id = ?").get(run.runId, def)!.id;
const ownOf = (id: number) => JSON.parse(db.prepare<[number], { own: string }>("SELECT own FROM run_characters WHERE id = ?").get(id)!.own);

test("each run gets its own copy of the campaign's characters; what happens to one in a run stays there", () => {
  const human = creature("Human", { health: "1d10" });
  const holmes = define(human, { name: "Sherlock Holmes", description: "a detective" });
  pinCampaign(1, publishWorld(1));
  const v1 = publishCampaign(1);
  const one = newRun("One"), two = newRun("Two");
  pinRun(one.runId, v1);
  pinRun(two.runId, v1);
  const a = copyOf(one, holmes), b = copyOf(two, holmes);
  assert.deepEqual([sqliteCharacters.character(one, a)?.name, sqliteCharacters.character(one, a)?.health], ["Sherlock Holmes", "1d10"], "the campaign's values over the template's");
  assert.deepEqual(campaignCharacters({ worldId: 1, campaignId: 1 } as never).map((c) => c.name), ["Sherlock Holmes"]);

  sqliteCharacters.saveHealth(one, a, { current: 2, maximum: 9, temporary: 0 });
  sqliteCharacters.setRank(one, a, null);
  const sheet = sqliteCharacters.character(one, a)!;
  sqliteCharacters.saveCharacter(one, a, null, { ...sheet, name: "Mr. Sigerson", health: "9d9" } as never); // a disguise; hit dice aren't his to change
  assert.deepEqual(ownOf(a), { name: "Mr. Sigerson" }, "only what differs is the run's own");
  assert.equal(sqliteCharacters.character(one, a)?.health, "1d10", "the template's hit dice");
  assert.deepEqual([sqliteCharacters.character(two, b)?.name, sqliteCharacters.character(two, b)?.currentHealth], ["Sherlock Holmes", null], "the other run's copy is untouched");
  assert.throws(() => setOwn("run_characters", "id = ?", [a], { health: "2d6" }), /from its template/);
});

test("updating a run to a new campaign version: new characters come in, the run's changes stay, a dropped one stays as it was", () => {
  const human = creature("Human", { health: "1d10" });
  const finch = define(human, { name: "Reginald Finch", description: "a clerk" });
  const agnes = define(human, { name: "Agnes Dolittle" });
  pinCampaign(1, publishWorld(1));
  const run = newRun("Three");
  pinRun(run.runId, publishCampaign(1));
  const f = copyOf(run, finch), a = copyOf(run, agnes);
  setOwn("run_characters", "id = ?", [f], { name: "Reggie" });

  // The campaign fixes a description, drops Agnes and adds O'Malley.
  setOwn("campaign_characters", "id = ?", [finch], { description: "a law clerk" });
  db.prepare("DELETE FROM campaign_characters WHERE id = ?").run(agnes);
  const omalley = define(human, { name: "Sergeant O'Malley" });
  pinRun(run.runId, publishCampaign(1));

  const c = sqliteCharacters.character(run, f)!;
  assert.deepEqual([c.name, c.description], ["Reggie", "a law clerk"], "the run's own name stays; the campaign's fix comes in");
  assert.equal(sqliteCharacters.character(run, a)?.name, "Agnes Dolittle", "dropped from the campaign, she stays in the run with what she had");
  assert.deepEqual(ownOf(a), { name: "Agnes Dolittle" });
  assert.ok(copyOf(run, omalley), "a new character is copied in");
  assert.equal(db.prepare<[number], { n: number }>("SELECT COUNT(*) AS n FROM run_characters WHERE run_id = ? GROUP BY campaign_character_id HAVING n > 1").get(run.runId), undefined, "nobody is copied twice");
});
