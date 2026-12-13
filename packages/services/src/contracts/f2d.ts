/**
 * F2d's contracts: creatures in the store, a campaign's own and the world's, with their references as links resolved
 * in the campaign; and a campaign's revert taking back the links it changed. Both stores run them: services in memory,
 * packages/db on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Repositories } from "./g1.ts";

export type MakeCreatures = () => Promise<Repositories & { close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);

export function creaturesContract(make: MakeCreatures) {
  let repos: Awaited<ReturnType<MakeCreatures>> | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    return { ...r, gm, wa: await r.scopes.createWorld(gm, `World ${unique()}`) };
  };
  const keen = { name: "Keen nose", description: "", rules: [], duration: "permanent" };
  const rat = { name: "Rat", type: "beast", height: 0.3, health: "1d4", slots: ["main hand" as const, "head" as const], effects: [{ from: "", effect: keen }], actions: [] as never[] };
  const equip = (l: { kind: string; to: string }[]) => l.filter((x) => x.kind.startsWith("equip:")).map((x) => [x.kind, x.to]);

  test("a world creature's equipment changed in a campaign marks it changed there, and revert puts the world's back", async () => {
    const { authoring, scopes, wa } = await setUp();
    const sword = await authoring.create(wa, { kind: "item", fields: { name: "Sword" } });
    const r = await authoring.create(wa, { kind: "creature", fields: rat, links: [{ kind: "equip:main hand", to: sword.id }] });
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    const club = await authoring.create(ca, { kind: "item", fields: { name: "Campaign club" } });
    const seen = (await authoring.get(ca, "creature", r.id))!;
    assert.equal(seen.overlaid, false);
    const changed = await authoring.revise(ca, "creature", r.id, seen.base, { links: [{ kind: "equip:main hand", to: club.id }] });
    assert.deepEqual([equip(changed.links), changed.overlaid], [[["equip:main hand", club.id]], true]);
    const back = await authoring.revert(ca, "creature", r.id, changed.base);
    assert.deepEqual([equip(back.links), back.overlaid], [[["equip:main hand", sword.id]], false]);
    // Emptying a slot is a change too, and goes back the same way.
    const empty = await authoring.revise(ca, "creature", r.id, back.base, { links: [] });
    assert.deepEqual([equip(empty.links), empty.overlaid], [[], true]);
    assert.deepEqual(equip((await authoring.revert(ca, "creature", r.id, empty.base)).links), [["equip:main hand", sword.id]]);
  });

  test("a campaign's own creature equips the campaign's own item, and the world never sees either", async () => {
    const { authoring, scopes, wa } = await setUp();
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    const club = await authoring.create(ca, { kind: "item", fields: { name: "Campaign club" } });
    const r = await authoring.create(ca, { kind: "creature", fields: { ...rat, name: "Sewer king" }, links: [{ kind: "equip:main hand", to: club.id }] });
    assert.deepEqual([r.origin, equip(r.links)], ["campaign", [["equip:main hand", club.id]]]);
    assert.deepEqual(await authoring.list(wa, "creature"), []);
    await assert.rejects(authoring.create(wa, { kind: "creature", fields: rat, links: [{ kind: "equip:main hand", to: club.id }] }));
  });

  test("a creature's copy without a name, or an unknown slot, is refused", async () => {
    const { authoring, wa } = await setUp();
    await assert.rejects(authoring.create(wa, { kind: "creature", fields: { ...rat, effects: [{ from: "", effect: { name: "" } }] } }));
    await assert.rejects(authoring.create(wa, { kind: "creature", fields: { ...rat, slots: ["tail"] } } as never));
  });
}
