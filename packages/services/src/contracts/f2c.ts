/**
 * F2c's contracts: an item with its gear and its own copies of effects and actions, in the store like any item. Both
 * stores run them: services in memory, packages/db on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignPreview } from "../rebase.ts";
import type { Repositories } from "./g1.ts";

export type MakeItems = () => Promise<Repositories & { close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);

export function itemCopiesContract(make: MakeItems) {
  let repos: Awaited<ReturnType<MakeItems>> | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    return { ...r, gm, wa: await r.scopes.createWorld(gm, `World ${unique()}`) };
  };
  const burning = { name: "Burning", description: "", rules: [], duration: { n: 3, unit: "rounds" } };
  const sword = {
    name: "Ember sword", type: "weapon" as const, damage: "1d8", attack: "+1", rangeFt: 5, hands: 1, slots: ["main hand"], durability: 80,
    effects: [{ from: "Burning", effect: { ...burning, name: "Smouldering" }, whenUnequipped: "ends" as const }],
    actions: [{ from: "Slash", action: { name: "Slash", effects: [{ name: "Smouldering", on: "target" }] }, effects: [{ from: "Burning", effect: { ...burning, name: "Smouldering" } }] }],
  };

  test("an item's copies are drafted, changed in a campaign, published and carried by an update", async () => {
    const { authoring, scopes, wa } = await setUp();
    const i = await authoring.create(wa, { kind: "item", fields: sword });
    assert.deepEqual(i.fields.effects, sword.effects);
    const w1 = await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    const tuned = [{ ...sword.effects[0]!, effect: { ...sword.effects[0]!.effect, duration: { n: 5, unit: "rounds" } } }];
    await authoring.revise(ca, "item", i.id, 0, { fields: { effects: tuned } });
    const seen = await authoring.get(ca, "item", i.id);
    assert.deepEqual([seen?.fields.effects, seen?.fields.damage], [tuned, "1d8"]);
    const now = (await authoring.get(wa, "item", i.id))!;
    await authoring.revise(wa, "item", i.id, now.base, { fields: { damage: "1d10" } });
    const w2 = await authoring.publish(wa);
    const preview = await campaignPreview(authoring, ca, w1.id, w2.id);
    assert.deepEqual(preview.changes.map((c) => [c.kind, c.name, c.change]), [["item", "Ember sword", "changed"]]);
  });

  test("renaming the library's effect leaves an item's copy as it is", async () => {
    const { authoring, wa } = await setUp();
    const e = await authoring.create(wa, { kind: "effect", fields: burning });
    const i = await authoring.create(wa, { kind: "item", fields: sword });
    await authoring.revise(wa, "effect", e.id, e.base, { fields: { name: "Ablaze" } });
    assert.equal((await authoring.get(wa, "item", i.id))?.fields.effects?.[0]?.effect.name, "Smouldering");
  });

  test("a copy without a name, or with an unknown 'when unequipped', is refused", async () => {
    const { authoring, wa } = await setUp();
    await assert.rejects(authoring.create(wa, { kind: "item", fields: { ...sword, effects: [{ from: "", effect: { name: "" }, whenUnequipped: "ends" }] } }));
    await assert.rejects(authoring.create(wa, { kind: "item", fields: { ...sword, effects: [{ from: "", effect: burning, whenUnequipped: "later" }] } } as never));
  });
}
