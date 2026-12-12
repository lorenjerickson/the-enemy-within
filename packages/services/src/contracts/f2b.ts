/**
 * F2b's contracts: actions in the store like any authored kind. Both stores run them: services in memory, packages/db
 * on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignPreview } from "../rebase.ts";
import type { Repositories } from "./g1.ts";

export type MakeActions = () => Promise<Repositories & { close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);

export function actionsContract(make: MakeActions) {
  let repos: Awaited<ReturnType<MakeActions>> | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    return { ...r, gm, wa: await r.scopes.createWorld(gm, `World ${unique()}`) };
  };
  const bolt = {
    name: "Fire bolt", description: "A mote of flame.", kind: "action", seconds: 2, attack: "+4", damage: "1d10", damageType: "fire",
    rangeFt: 120, targetWho: "enemy", effects: [{ name: "Burning", on: "target" as const }],
  };

  test("an action is drafted, changed in a campaign, published and carried by an update", async () => {
    const { authoring, scopes, wa } = await setUp();
    const a = await authoring.create(wa, { kind: "action", fields: bolt });
    assert.deepEqual(a.fields.effects, bolt.effects);
    const w1 = await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    await authoring.revise(ca, "action", a.id, 0, { fields: { damage: "2d10" } });
    const seen = await authoring.get(ca, "action", a.id);
    assert.deepEqual([seen?.fields.damage, seen?.fields.name], ["2d10", "Fire bolt"]);
    const now = (await authoring.get(wa, "action", a.id))!;
    await authoring.revise(wa, "action", a.id, now.base, { fields: { rangeFt: 60 } });
    const w2 = await authoring.publish(wa);
    const preview = await campaignPreview(authoring, ca, w1.id, w2.id);
    assert.deepEqual(preview.changes.map((c) => [c.kind, c.name, c.change]), [["action", "Fire bolt", "changed"]]);
  });

  test("an action's effects are named, never an identity", async () => {
    const { authoring, wa } = await setUp();
    await assert.rejects(authoring.create(wa, { kind: "action", fields: { ...bolt, effects: [{ name: "", on: "target" }] } }));
    await assert.rejects(authoring.create(wa, { kind: "action", fields: { ...bolt, effects: [{ name: "Burning", on: "everyone" }] } } as never));
  });
}
