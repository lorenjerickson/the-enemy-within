import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { character, item } from "./seed";
import { db } from "@/lib/db/connection";
import { getCharacter, listCharacters } from "@/lib/characters";
import { listItems } from "@/lib/db/items";
import { exportCampaign, importCampaignFile } from "@/lib/campaignArchive";
import { IMAGE_DIR } from "@/lib/images";
import { unzipSync, zipSync, strToU8 } from "fflate";

const zipAt = (name: string, bytes: Uint8Array) => {
  const p = path.join(process.env.DATA_DIR!, name);
  fs.writeFileSync(p, bytes);
  return p;
};

test("export then import gives back the same campaign, media included", async () => {
  const id = character("Annis", { attributes: { might: 15 } });
  item({ name: "Lantern" });
  fs.mkdirSync(IMAGE_DIR, { recursive: true });
  fs.writeFileSync(path.join(IMAGE_DIR, "portrait.png"), "not really a png");
  const zip = zipAt("campaign.zip", exportCampaign());

  // Change everything afterwards, then bring the export back.
  db.prepare("DELETE FROM run_characters").run();
  item({ name: "Crowbar" });
  fs.rmSync(path.join(IMAGE_DIR, "portrait.png"));
  const r = await importCampaignFile(zip);
  assert.ok(r.tables > 10 && r.rows > 0);
  assert.equal(r.files, 1);
  assert.equal(getCharacter(id)?.attributes.might, 15);
  assert.deepEqual(listItems({ worldId: 1 }).map((i) => i.name), ["Lantern"]);
  assert.equal(fs.readFileSync(path.join(IMAGE_DIR, "portrait.png"), "utf8"), "not really a png");
});

test("session data stays out of the export", () => {
  const json = JSON.parse(new TextDecoder().decode(unzipSync(exportCampaign())["campaign.json"]));
  for (const t of ["logins", "run_roll_requests", "run_round_plans", "run_effect_instances", "run_pings"]) assert.ok(!(t in json.tables), t);
  assert.ok("run_characters" in json.tables);
});

test("an import with extra or missing columns still loads; other formats are refused", async () => {
  const json = JSON.parse(new TextDecoder().decode(unzipSync(exportCampaign())["campaign.json"]));
  json.tables.run_characters = json.tables.run_characters.map((c: Record<string, unknown>) => ({ ...c, from_the_future: 1, in_party: undefined }));
  const ok = zipAt("odd.zip", zipSync({ "campaign.json": strToU8(JSON.stringify(json)) }));
  await importCampaignFile(ok);
  assert.equal(listCharacters().length, json.tables.run_characters.length);

  const wrong = zipAt("wrong.zip", zipSync({ "campaign.json": strToU8(JSON.stringify({ ...json, format: "someone-else/1" })) }));
  await assert.rejects(importCampaignFile(wrong), /incompatible with the current application version/);
  const empty = zipAt("empty.zip", zipSync({ "readme.txt": strToU8("hi") }));
  await assert.rejects(importCampaignFile(empty), /campaign.json is missing/);
});

test("an older export's lasting_areas come back as hazards (the table was renamed)", async () => {
  const files = unzipSync(exportCampaign());
  const json = JSON.parse(new TextDecoder().decode(files["campaign.json"]));
  delete json.tables.hazards;
  json.tables.lasting_areas = [{ id: 41, level_id: 1, name: "Old smoke", ends: 1e9, spec: JSON.stringify({ name: "Old smoke", look: "fog" }) }];
  files["campaign.json"] = strToU8(JSON.stringify(json));
  await importCampaignFile(zipAt("old.zip", zipSync(files)));
  assert.equal(db.prepare<[], { name: string }>("SELECT name FROM hazards WHERE id = 41").get()?.name, "Old smoke");
});

test("an archive from before E6 (format 1) is refused with a clear message, and nothing changes: no tables, no media", async () => {
  const before = listItems({ worldId: 1 }).length;
  const zip = zipAt("old.zip", zipSync({ "campaign.json": strToU8(JSON.stringify({ format: "the-enemy-within/campaign/1", exported: "2026-11-30", tables: { items: [] } })), "images/old-only.png": strToU8("x") }));
  await assert.rejects(importCampaignFile(zip), /cannot be imported because it is incompatible with the current application version/);
  assert.equal(listItems({ worldId: 1 }).length, before, "tables untouched");
  assert.ok(!fs.existsSync(path.join(IMAGE_DIR, "old-only.png")), "no media written");
});

test("an archive from before D1b (format 2) is refused with a clear message, and nothing changes", async () => {
  const before = listItems({ worldId: 1 }).length;
  const zip = zipAt("old2.zip", zipSync({ "campaign.json": strToU8(JSON.stringify({ format: "the-enemy-within/campaign/2", exported: "2026-12-02", tables: { items: [] } })) }));
  await assert.rejects(importCampaignFile(zip), /cannot be imported because it is incompatible with the current application version/);
  assert.equal(listItems({ worldId: 1 }).length, before, "tables untouched");
});

test("an archive from before E2b (format 3) is refused, and nothing changes", async () => {
  const before = listItems({ worldId: 1 }).length;
  const zip = zipAt("old3.zip", zipSync({ "campaign.json": strToU8(JSON.stringify({ format: "the-enemy-within/campaign/3", exported: "2026-12-03", tables: { items: [] } })) }));
  await assert.rejects(importCampaignFile(zip), /incompatible with the current application version/);
  assert.equal(listItems({ worldId: 1 }).length, before, "tables untouched");
});
