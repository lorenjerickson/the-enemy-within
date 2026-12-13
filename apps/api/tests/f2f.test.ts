/**
 * F2f's API: the scripts library, in a world and in a campaign: scripts checked with the game's script language and
 * never run; run('…') listed and flagged when missing; names unique case aside across the world. In memory and on
 * PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Script } from "@wanderlust/contracts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

type Stores = () => Promise<{ repos?: Parameters<typeof setUp>[2]; drop: () => Promise<void> }>;
const inMemory: Stores = async () => ({ drop: async () => {} });
const onPostgres: Stores = async () => {
  const db = await freshDatabase();
  return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() };
};

const script = (name: string, source: string) => ({ name, description: "", source });

for (const [where, stores] of [["in memory", inMemory], ["on PostgreSQL", onPostgres]] as const) {
  async function world() {
    const s = await stores();
    const t0 = await setUp([], undefined, s.repos);
    const t = { ...t0, app: { close: async () => { await t0.app.close(); await s.drop(); } } };
    const loren = await t.token("email|loren", "loren@example.test");
    await t.call("/me", loren);
    const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
    return { ...t, loren, at: `/worlds/${w}` };
  }

  test(`${where}: a script reads back with what it runs, flagging what's missing; a taken name or a mistake is refused, saying which`, async () => {
    const t = await world();
    try {
      const made = await t.call(`${t.at}/scripts`, t.loren, { method: "POST", json: { fields: script("Open the vault", "game.doors['vault'].open = true\nrun('Sound the alarm')") } });
      assert.equal(made.status, 201, JSON.stringify(made.body));
      const vault = made.body as Script;
      assert.deepEqual([vault.runs, vault.missing, vault.card], [["Sound the alarm"], ["Sound the alarm"], "Runs: Sound the alarm (not in the library)."]);
      await t.call(`${t.at}/scripts`, t.loren, { method: "POST", json: { fields: script("Sound the alarm", "game.alarm = true") } });
      assert.equal(((await t.call(`${t.at}/scripts/${vault.id}`, t.loren)).body as Script).card, "Runs: Sound the alarm.");

      const taken = await t.call(`${t.at}/scripts`, t.loren, { method: "POST", json: { fields: script("open the VAULT", "") } });
      assert.deepEqual([taken.status, taken.body.message], [400, "There's already a script called Open the vault."]);
      const broken = await t.call(`${t.at}/scripts/${vault.id}`, t.loren, { method: "PATCH", ifMatch: vault.revision, json: { fields: { source: "x = 1\nIF player.health < 5\n  run('Heal')" } } });
      assert.equal(broken.status, 400);
      assert.match(broken.body.message, /^The script has a mistake on line 2: expected THEN/);
    } finally {
      await t.app.close();
    }
  });

  test(`${where}: a campaign's own script can't take another campaign's name; a world script renamed there reverts`, async () => {
    const t = await world();
    try {
      const vault = (await t.call(`${t.at}/scripts`, t.loren, { method: "POST", json: { fields: script("Open the vault", "") } })).body as Script;
      await t.call(`${t.at}/versions`, t.loren, { method: "POST", json: {} });
      const one = `${t.at}/campaigns/${(await t.call(`${t.at}/campaigns`, t.loren, { method: "POST", json: { name: "One" } })).body.id}`;
      const two = `${t.at}/campaigns/${(await t.call(`${t.at}/campaigns`, t.loren, { method: "POST", json: { name: "Two" } })).body.id}`;
      const own = await t.call(`${one}/scripts`, t.loren, { method: "POST", json: { fields: script("Hide the body", "") } });
      assert.deepEqual([own.status, own.body.origin], [201, "campaign"]);
      const clash = await t.call(`${two}/scripts`, t.loren, { method: "POST", json: { fields: script("hide the body", "") } });
      assert.deepEqual([clash.status, clash.body.message], [400, "There's already a script called hide the body in this world."]);

      const here = (await t.call(`${one}/scripts/${vault.id}`, t.loren)).body as Script;
      const renamed = await t.call(`${one}/scripts/${vault.id}`, t.loren, { method: "PATCH", ifMatch: here.revision, json: { fields: { name: "Crack the vault" } } });
      assert.deepEqual([renamed.status, renamed.body.fields.name, renamed.body.origin], [200, "Crack the vault", "changed-here"]);
      const back = await t.call(`${one}/scripts/${vault.id}/overlay`, t.loren, { method: "DELETE", ifMatch: renamed.body.revision });
      assert.deepEqual([back.body.fields.name, back.body.origin], ["Open the vault", "world"]);
    } finally {
      await t.app.close();
    }
  });
}
