/**
 * F2f's contracts: the scripts library in the store. Names are unique case aside across the whole world (D14, B7):
 * the world's scripts and every campaign's own together, so a campaign can't take a name the world or another
 * campaign has. Both stores run them: services in memory, packages/db on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Repositories } from "./g1.ts";

export type MakeScripts = () => Promise<Repositories & { close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);

export function scriptsContract(make: MakeScripts) {
  let repos: Awaited<ReturnType<MakeScripts>> | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    return { ...r, gm, wa: await r.scopes.createWorld(gm, `World ${unique()}`) };
  };
  const script = (name: string, source = "") => ({ name, description: "", source });

  test("a campaign's own script can't take a name the world or another campaign has, case aside", async () => {
    const { authoring, scopes, wa } = await setUp();
    await authoring.create(wa, { kind: "script", fields: script("Open the vault", "game.doors['vault'].open = true") });
    await authoring.publish(wa);
    const one = await scopes.createCampaign(wa, "One");
    const two = await scopes.createCampaign(wa, "Two");
    await assert.rejects(authoring.create(one, { kind: "script", fields: script("open the VAULT") }));
    const alarm = await authoring.create(one, { kind: "script", fields: script("Sound the alarm") });
    assert.equal(alarm.origin, "campaign");
    await assert.rejects(authoring.create(two, { kind: "script", fields: script("Sound the Alarm") }));
    assert.deepEqual((await authoring.list(two, "script")).map((s) => s.fields.name), ["Open the vault"]);
  });

  test("a removed script's name is free again", async () => {
    const { authoring, wa } = await setUp();
    const s = await authoring.create(wa, { kind: "script", fields: script("Open the vault") });
    await authoring.remove(wa, "script", s.id, s.base);
    assert.equal((await authoring.create(wa, { kind: "script", fields: script("Open the vault") })).fields.name, "Open the vault");
  });
}
