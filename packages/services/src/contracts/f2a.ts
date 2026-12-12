/**
 * F2a's contracts: effects in the store like any authored kind, and the starter library given once. Both stores run
 * them: services in memory, packages/db on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { STARTER_EFFECTS } from "@wanderlust/engine/starterEffects";
import { ensureStarterEffects } from "../effects.ts";
import { campaignPreview } from "../rebase.ts";
import { isServiceError } from "../errors.ts";
import type { Repositories } from "./g1.ts";

export type MakeEffects = () => Promise<Repositories & { close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);

export function effectsContract(make: MakeEffects) {
  let repos: Awaited<ReturnType<MakeEffects>> | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    return { ...r, gm, wa: await r.scopes.createWorld(gm, `World ${unique()}`) };
  };
  const burning = {
    name: "Burning", description: "On fire.", rules: [{ rule: "periodic", amount: "1d4", heal: "damage", type: "fire" }],
    duration: { n: 3, unit: "rounds" }, saveAttr: "agility", saveDc: 12, reapply: "refresh", stackLimit: 0,
  };

  test("the starter library: given once, every condition, then the GM's own", async () => {
    const { authoring, scopes, wa } = await setUp();
    const made = await ensureStarterEffects({ scopes, authoring }, wa);
    assert.equal(made.length, STARTER_EFFECTS.length);
    const names = (await authoring.list(wa, "effect")).map((e) => e.fields.name).sort();
    assert.deepEqual(names, STARTER_EFFECTS.map((e) => e.name).sort());
    const prone = (await authoring.list(wa, "effect")).find((e) => e.fields.name === "Prone")!;
    await authoring.remove(wa, "effect", prone.id, prone.base);
    assert.deepEqual(await ensureStarterEffects({ scopes, authoring }, wa), [], "asked again: nothing more");
    assert.equal((await authoring.list(wa, "effect")).some((e) => e.fields.name === "Prone"), false, "a deleted one stays deleted");
  });

  test("the starter library is the world GM's to claim", async () => {
    const { accounts, scopes, wa } = await setUp();
    const other = (await accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    await assert.rejects(scopes.claimStarterEffects({ ...wa, userId: other }), (e) => isServiceError(e));
  });

  test("an effect is drafted, changed in a campaign, published and carried by an update", async () => {
    const { authoring, scopes, wa } = await setUp();
    const e = await authoring.create(wa, { kind: "effect", fields: burning });
    assert.deepEqual(e.fields.rules, burning.rules);
    const w1 = await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    await authoring.revise(ca, "effect", e.id, 0, { fields: { saveDc: 14 } });
    const seen = await authoring.get(ca, "effect", e.id);
    assert.deepEqual([seen?.fields.saveDc, seen?.fields.name], [14, "Burning"]);
    const now = (await authoring.get(wa, "effect", e.id))!;
    await authoring.revise(wa, "effect", e.id, now.base, { fields: { description: "Wreathed in flame." } });
    const w2 = await authoring.publish(wa);
    const preview = await campaignPreview(authoring, ca, w1.id, w2.id);
    assert.deepEqual(preview.changes.map((c) => [c.kind, c.name, c.change]), [["effect", "Burning", "changed"]]);
  });
}
