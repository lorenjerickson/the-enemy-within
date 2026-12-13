/**
 * F2e's contracts: professions and ranks in the store, a campaign's own and the world's. A rank's profession, the
 * ranks it follows and its starting items are links ("profession", "follows", "starts-with"), resolved in the scope,
 * so a campaign's own rank can follow a world rank and start with a campaign item. Both stores run them: services in
 * memory, packages/db on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Repositories } from "./g1.ts";

export type MakeProfessions = () => Promise<Repositories & { close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);

export function professionsContract(make: MakeProfessions) {
  let repos: Awaited<ReturnType<MakeProfessions>> | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    return { ...r, gm, wa: await r.scopes.createWorld(gm, `World ${unique()}`) };
  };
  const rank = (name: string) => ({ name, description: "", modifiers: [{ target: "attribute:intellect", value: "+1" }], actions: [] as never[] });
  const pick = (l: { kind: string; to: string }[], kind: string) => l.filter((x) => x.kind === kind).map((x) => x.to);

  test("a world's chain of ranks: each rank links its profession, the ranks it follows and its starting items", async () => {
    const { authoring, wa } = await setUp();
    const law = await authoring.create(wa, { kind: "profession", fields: { name: "Law Enforcement", description: "" } });
    const badge = await authoring.create(wa, { kind: "item", fields: { name: "Badge" } });
    const cop = await authoring.create(wa, { kind: "rank", fields: rank("Beat Cop"), links: [{ kind: "profession", to: law.id }] });
    const det = await authoring.create(wa, { kind: "rank", fields: rank("Detective"), links: [{ kind: "profession", to: law.id }, { kind: "follows", to: cop.id }, { kind: "starts-with", to: badge.id }] });
    assert.deepEqual([pick(det.links, "profession"), pick(det.links, "follows"), pick(det.links, "starts-with")], [[law.id], [cop.id], [badge.id]]);
    assert.deepEqual((await authoring.list(wa, "rank")).map((r) => r.fields.name).sort(), ["Beat Cop", "Detective"]);
  });

  test("a campaign's own rank follows a world rank and starts with a campaign item; changing a world rank's chain there reverts", async () => {
    const { authoring, scopes, wa } = await setUp();
    const law = await authoring.create(wa, { kind: "profession", fields: { name: "Law Enforcement", description: "" } });
    const cop = await authoring.create(wa, { kind: "rank", fields: rank("Beat Cop"), links: [{ kind: "profession", to: law.id }] });
    const det = await authoring.create(wa, { kind: "rank", fields: rank("Detective"), links: [{ kind: "profession", to: law.id }, { kind: "follows", to: cop.id }] });
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    const whistle = await authoring.create(ca, { kind: "item", fields: { name: "Whistle" } });
    const sgt = await authoring.create(ca, { kind: "rank", fields: rank("Sergeant"), links: [{ kind: "profession", to: law.id }, { kind: "follows", to: cop.id }, { kind: "starts-with", to: whistle.id }] });
    assert.deepEqual([sgt.origin, pick(sgt.links, "follows"), pick(sgt.links, "starts-with")], ["campaign", [cop.id], [whistle.id]]);
    assert.deepEqual((await authoring.list(wa, "rank")).map((r) => r.fields.name).sort(), ["Beat Cop", "Detective"]);
    await assert.rejects(authoring.create(wa, { kind: "rank", fields: rank("Sergeant"), links: [{ kind: "starts-with", to: whistle.id }] }));
    // The world's Detective, moved in the campaign to follow its own Sergeant, then back.
    const seen = (await authoring.get(ca, "rank", det.id))!;
    const moved = await authoring.revise(ca, "rank", det.id, seen.base, { links: [{ kind: "profession", to: law.id }, { kind: "follows", to: sgt.id }] });
    assert.deepEqual([pick(moved.links, "follows"), moved.overlaid], [[sgt.id], true]);
    const back = await authoring.revert(ca, "rank", det.id, moved.base);
    assert.deepEqual([pick(back.links, "follows"), back.overlaid], [[cop.id], false]);
  });

  test("a rank without a name, or a modifier without a target, is refused", async () => {
    const { authoring, wa } = await setUp();
    await assert.rejects(authoring.create(wa, { kind: "rank", fields: { ...rank("Beat Cop"), name: "" } }));
    await assert.rejects(authoring.create(wa, { kind: "rank", fields: { ...rank("Beat Cop"), modifiers: [{ target: "", value: "+1" }] } }));
  });
}
