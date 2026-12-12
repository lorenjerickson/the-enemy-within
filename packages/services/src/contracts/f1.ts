/**
 * F1's additions to the contracts: version notes and what a campaign version pinned, a layer's contents, and the
 * rebase preview built on them. Both stores run them: services in memory, packages/db on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignPreview, rebaseCampaign, rebaseRun, runPreview } from "../rebase.ts";
import { createRun, rebuildCheck, type RunsRepository } from "../runs.ts";
import { isServiceError } from "../errors.ts";
import type { Repositories } from "./g1.ts";

/** F1's contract needs the runs store too (a run's update is an event in its history). */
export type MakeVersions = () => Promise<Repositories & { runs: RunsRepository; close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);

export function versionsAndPinsContract(make: MakeVersions) {
  let repos: Awaited<ReturnType<MakeVersions>> | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    return { ...r, wa: await r.scopes.createWorld(gm, `World ${unique()}`) };
  };
  const lamp = { name: "Lamp", type: "utility", description: "Burns for six hours.", image: null, weight: 1, value: 10, rarity: "mundane", quality: "common" } as const;
  const rope = { ...lamp, name: "Rope", description: "Fifty feet." };

  test("a version keeps its note; a campaign's records the world version it pinned", async () => {
    const { authoring, scopes, wa } = await setUp();
    const w1 = await authoring.publish(wa, "First light");
    assert.deepEqual([w1.note, w1.base], ["First light", null]);
    const ca = await scopes.createCampaign(wa, "C");
    const c1 = await authoring.publish(ca);
    assert.deepEqual([c1.number, c1.note, c1.base], [1, null, 1]);
    assert.deepEqual((await authoring.versions(ca)).map((v) => [v.number, v.base]), [[1, 1]]);
    assert.equal((await authoring.versions(wa))[0]!.note, "First light");
  });

  test("contents: a version's artifacts as published, and the layer's draft as it is now", async () => {
    const { authoring, wa } = await setUp();
    const a = await authoring.create(wa, { kind: "item", fields: lamp });
    const v1 = await authoring.publish(wa);
    await authoring.revise(wa, "item", a.id, a.base, { fields: { weight: 3 } });
    const b = await authoring.create(wa, { kind: "item", fields: rope });
    const at1 = await authoring.contents(wa, v1.id);
    assert.deepEqual([...at1.keys()], [a.id]);
    assert.deepEqual([at1.get(a.id)!.kind, at1.get(a.id)!.fields.weight, at1.get(a.id)!.removed], ["item", 1, false]);
    const draft = await authoring.contents(wa, null);
    assert.equal(draft.get(a.id)!.fields.weight, 3);
    assert.ok(draft.has(b.id));
  });

  test("a campaign's preview: what the world changed, and what the campaign changed too", async () => {
    const { authoring, scopes, wa } = await setUp();
    const a = await authoring.create(wa, { kind: "item", fields: lamp });
    const gone = await authoring.create(wa, { kind: "item", fields: rope });
    const v1 = await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    await authoring.revise(ca, "item", a.id, 0, { fields: { value: 99 } });
    await authoring.revise(ca, "item", gone.id, 0, { fields: { weight: 9 } });
    const wl = (await authoring.get(wa, "item", a.id))!;
    await authoring.revise(wa, "item", a.id, wl.base, { fields: { value: 20, weight: 2 } });
    await authoring.remove(wa, "item", gone.id, (await authoring.get(wa, "item", gone.id))!.base);
    const added = await authoring.create(wa, { kind: "item", fields: { ...lamp, name: "Hook" } });
    const v2 = await authoring.publish(wa);
    const p = await campaignPreview(authoring, ca, v1.id, v2.id);
    assert.deepEqual(p.changes.map((c) => [c.name, c.change, c.fields]), [["Hook", "added", []], ["Lamp", "changed", ["value", "weight"]], ["Rope", "removed", []]]);
    assert.deepEqual(p.conflicts.map((c) => [c.name, c.reason, c.fields]), [["Lamp", "changed-both", ["value"]], ["Rope", "removed-upstream", []]]);
    assert.equal(p.changes[0]!.id, added.id);
    assert.deepEqual(await campaignPreview(authoring, ca, v2.id, v2.id), { changes: [], conflicts: [] });
  });

  test("a run's preview: between two campaign versions, each over the world version it pinned", async () => {
    const { authoring, scopes, wa } = await setUp();
    const a = await authoring.create(wa, { kind: "item", fields: lamp });
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    const c1 = await authoring.publish(ca);
    await authoring.revise(wa, "item", a.id, a.base, { fields: { value: 20 } });
    const w2 = await authoring.publish(wa);
    await authoring.pin(ca, w2.id);
    await authoring.create(ca, { kind: "item", fields: { ...lamp, name: "Map of the keep" } });
    const c2 = await authoring.publish(ca);
    const p = await runPreview(authoring, ca, await authoring.versions(wa), c1, c2);
    assert.deepEqual(p.changes.map((c) => [c.name, c.change, c.fields]), [["Lamp", "changed", ["value"]], ["Map of the keep", "added", []]]);
    assert.deepEqual(p.conflicts, []);
  });

  test("renaming: the world's GM renames a world, a campaign and a run; nobody else can", async () => {
    const { accounts, scopes, wa } = await setUp();
    const ca = await scopes.createCampaign(wa, "C");
    const ra = await scopes.createRun(ca, "R");
    await scopes.rename(wa, "Valdris");
    await scopes.rename(ca, "The Enemy Within");
    await scopes.rename(ra, "Tuesday group");
    assert.equal((await scopes.world(wa)).name, "Valdris");
    assert.equal((await scopes.campaign(ca)).name, "The Enemy Within");
    assert.deepEqual((await scopes.runs(ca)).map((r) => r.name), ["Tuesday group"]);
    const other = (await accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    await assert.rejects(scopes.rename({ ...wa, userId: other } as typeof wa, "Mine"));
  });

  test("a run's pin moves to another of its campaign's versions, and to nothing else", async () => {
    const { authoring, scopes, wa } = await setUp();
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    const c1 = await authoring.publish(ca);
    const ra = await scopes.createRun(ca, "R");
    assert.equal((await scopes.runs(ca))[0]!.pinnedCampaignVersionId, c1.id);
    const c2 = await authoring.publish(ca);
    await scopes.repin(ra, c2.id);
    assert.equal((await scopes.runs(ca))[0]!.pinnedCampaignVersionId, c2.id);
    const w = (await authoring.versions(wa))[0]!;
    await assert.rejects(scopes.repin(ra, w.id), "a world version isn't the campaign's");
  });

  test("last opened: each level is kept until another of its level is opened", async () => {
    const { scopes, wa } = await setUp();
    const ca = await scopes.createCampaign(wa, "C");
    const ra = await scopes.createRun(ca, "R");
    assert.deepEqual(await scopes.openedLast(wa.userId), { worldId: null, campaignId: null, runId: null });
    await scopes.open(wa.userId, { worldId: wa.worldId, campaignId: ca.campaignId, runId: ra.runId });
    await scopes.open(wa.userId, { worldId: wa.worldId });
    assert.deepEqual(await scopes.openedLast(wa.userId), { worldId: wa.worldId, campaignId: ca.campaignId, runId: ra.runId });
  });

  test("updating a campaign: the pin moves to a newer world version, the campaign's own changes kept", async () => {
    const { authoring, scopes, wa } = await setUp();
    const a = await authoring.create(wa, { kind: "item", fields: lamp });
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    await authoring.revise(ca, "item", a.id, 0, { fields: { value: 99 } });
    await authoring.revise(wa, "item", a.id, a.base, { fields: { value: 20, weight: 2 } });
    await authoring.publish(wa);
    const done = await rebaseCampaign({ authoring, scopes }, ca, wa, 2);
    assert.deepEqual(done.comparison.conflicts.map((c) => c.fields), [["value"]]);
    assert.equal((await scopes.campaign(ca)).pinnedWorldVersionNumber, 2);
    const seen = (await authoring.get(ca, "item", a.id))!;
    assert.deepEqual([seen.fields.value, seen.fields.weight], [99, 2], "own value kept; the world's other change came in");
    await assert.rejects(rebaseCampaign({ authoring, scopes }, ca, wa, 2), (e) => isServiceError(e, "refused"));
  });

  test("updating a run: a RunRebased event in its history, the pin moved, and a rebuild agrees", async () => {
    const { authoring, scopes, runs, wa } = await setUp();
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    await authoring.publish(ca);
    const { scope: ra } = await createRun(runs, ca, "R");
    await authoring.create(ca, { kind: "item", fields: { ...lamp, name: "Map of the keep" } });
    const c2 = await authoring.publish(ca);
    const done = await rebaseRun({ authoring, scopes, runs }, ra, ca, wa, 2, "rebase-1");
    assert.deepEqual(done.comparison.changes.map((c) => [c.name, c.change]), [["Map of the keep", "added"]]);
    const last = (await runs.read(ra)).at(-1)!;
    assert.deepEqual(last.event, { type: "RunRebased", from: 1, to: 2, conflicts: [], choices: [] });
    assert.equal(last.gmOnly, true);
    assert.equal((await scopes.runs(ca))[0]!.pinnedCampaignVersionId, c2.id);
    assert.equal((await rebuildCheck(runs, ra)).same, true);
    await assert.rejects(rebaseRun({ authoring, scopes, runs }, ra, ca, wa, 1, "rebase-2"), (e) => isServiceError(e, "refused"));
  });
}
