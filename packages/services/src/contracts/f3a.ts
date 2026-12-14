/**
 * F3a's contracts: a campaign's characters in the store (D17). A character is the campaign's own artifact; its
 * creature and rank are links resolved in the campaign; its own values sit under the creature's field names, and null
 * gives one back to the creature. Both stores run them: services in memory, packages/db on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Repositories } from "./g1.ts";

export type MakeCharacters = () => Promise<Repositories & { close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);

export function charactersContract(make: MakeCharacters) {
  let repos: Awaited<ReturnType<MakeCharacters>> | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    return { ...r, gm, wa: await r.scopes.createWorld(gm, `World ${unique()}`) };
  };

  test("a campaign's character links the world's creature; its own values change and give back; the world doesn't see it", async () => {
    const { authoring, scopes, wa } = await setUp();
    const rat = await authoring.create(wa, { kind: "creature", fields: { name: "Cave rat", health: "1d4" } });
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "Undercity");
    const whiskers = await authoring.create(ca, { kind: "character", fields: { name: "Old Whiskers", health: "2d4" }, links: [{ kind: "creature", to: rat.id }] });
    assert.deepEqual([whiskers.origin, whiskers.links.map((l) => [l.kind, l.to])], ["campaign", [["creature", rat.id]]]);
    const back = await authoring.revise(ca, "character", whiskers.id, whiskers.base, { fields: { health: null, height: 0.5 } });
    assert.deepEqual([back.fields.health, back.fields.height], [null, 0.5]);
    assert.deepEqual((await authoring.list(ca, "character")).map((c) => c.fields.name), ["Old Whiskers"]);
    assert.deepEqual(await authoring.list(wa, "character"), []);
  });

  test("a character can't link a creature the campaign can't see", async () => {
    const { authoring, scopes, wa } = await setUp();
    const draft = await authoring.create(wa, { kind: "creature", fields: { name: "Unpublished" } });
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "Undercity");
    const late = await authoring.create(wa, { kind: "creature", fields: { name: "Later" } });
    await assert.rejects(authoring.create(ca, { kind: "character", fields: { name: "Nobody" }, links: [{ kind: "creature", to: late.id }] }));
    assert.ok(draft.id);
  });
}
