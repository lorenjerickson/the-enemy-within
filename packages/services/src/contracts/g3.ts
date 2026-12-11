/**
 * G3's additions to the contracts: what the authoring screens need (versions with dates, a campaign's pin by number,
 * "changed here" and reverting it). Both stores run them: services in memory, packages/db on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isServiceError, type ServiceErrorKind } from "../errors.ts";
import type { Make, Repositories } from "./g1.ts";

const unique = () => Math.random().toString(36).slice(2, 10);

async function rejects(p: Promise<unknown>, kind: ServiceErrorKind, reason?: string) {
  await assert.rejects(p, (e: unknown) => {
    assert.ok(isServiceError(e, kind), `expected ${kind}, got ${e instanceof Error ? e.message : String(e)}`);
    if (reason) assert.equal((e as { reason?: string }).reason, reason);
    return true;
  });
}

export function authoringScreensContract(make: Make) {
  let repos: (Repositories & { close(): Promise<void> }) | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    return { ...r, wa: await r.scopes.createWorld(gm, `World ${unique()}`) };
  };
  const lamp = { name: "Lamp", type: "utility", description: "Burns for six hours.", image: null, weight: 1, value: 10, rarity: "mundane", quality: "common" } as const;

  test("items keep G3's fields: type, description and picture", async () => {
    const { authoring, wa } = await setUp();
    const made = await authoring.create(wa, { kind: "item", fields: lamp });
    assert.deepEqual(made.fields, lamp);
    await rejects(authoring.create(wa, { kind: "item", fields: { ...lamp, type: "wand" as never } }), "invalid");
  });

  test("versions: listed newest first, numbered, with when they were published", async () => {
    const { authoring, wa } = await setUp();
    assert.deepEqual(await authoring.versions(wa), []);
    const before = Date.now() - 1000;
    await authoring.create(wa, { kind: "item", fields: lamp });
    const v1 = await authoring.publish(wa);
    const v2 = await authoring.publish(wa);
    const list = await authoring.versions(wa);
    assert.deepEqual(list.map((v) => [v.id, v.number]), [[v2.id, 2], [v1.id, 1]]);
    assert.ok(list[0]!.publishedAt instanceof Date && list[0]!.publishedAt.getTime() >= before);
    assert.equal(v1.publishedAt.getTime(), list[1]!.publishedAt.getTime());
  });

  test("campaigns: the summary carries the pinned version's number; pinning moves it", async () => {
    const { authoring, scopes, wa } = await setUp();
    const early = await scopes.createCampaign(wa, "Early");
    assert.equal((await scopes.campaign(early)).pinnedWorldVersionNumber, null, "nothing published yet");
    await authoring.publish(wa);
    const v2 = await authoring.publish(wa);
    const late = await scopes.createCampaign(wa, "Late");
    assert.equal((await scopes.campaign(late)).pinnedWorldVersionNumber, 2, "a new campaign takes the latest");
    await authoring.pin(early, v2.id);
    const all = await scopes.campaigns(wa);
    assert.deepEqual(all.map((c) => [c.name, c.pinnedWorldVersionNumber]), [["Early", 2], ["Late", 2]]);
  });

  test("changed here: a campaign's overlay is marked, and reverting it reads as the world's again", async () => {
    const { authoring, scopes, wa } = await setUp();
    const item = await authoring.create(wa, { kind: "item", fields: lamp });
    assert.equal(item.overlaid, false);
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    assert.equal((await authoring.get(ca, "item", item.id))?.overlaid, false);
    const own = await authoring.create(ca, { kind: "item", fields: { ...lamp, name: "Campaign lamp" } });
    assert.deepEqual([own.origin, own.overlaid], ["campaign", false]);
    const changed = await authoring.revise(ca, "item", item.id, 0, { fields: { weight: 2 } });
    assert.deepEqual([changed.origin, changed.overlaid, changed.fields.weight], ["world", true, 2]);
    await rejects(authoring.revert(ca, "item", item.id, 0), "conflict");
    const back = await authoring.revert(ca, "item", item.id, 1);
    assert.deepEqual([back.overlaid, back.fields.weight, back.base], [false, 1, 2]);
    assert.deepEqual((await authoring.list(ca, "item")).map((i) => [i.fields.name, i.overlaid]), [["Campaign lamp", false], ["Lamp", false]]);
    await rejects(authoring.revert(ca, "item", own.id, 1), "refused", "not-overlaid");
    const again = await authoring.revise(ca, "item", item.id, 2, { fields: { description: "Smoky." } });
    assert.deepEqual([again.overlaid, again.fields.weight, again.fields.description], [true, 1, "Smoky."], "a later change starts from the world's");
  });
}
