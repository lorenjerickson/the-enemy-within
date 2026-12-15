/**
 * F4a's contracts: locations and levels in the store, a campaign's own and the world's. A location's parent and a
 * level's location and map image are links ("parent", "location", "map"), resolved in the scope, so a campaign's own
 * level can sit in a world location. Both stores run them: services in memory, packages/db on PostgreSQL.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Repositories } from "./g1.ts";

export type MakeMaps = () => Promise<Repositories & { close(): Promise<void> }>;

const unique = () => Math.random().toString(36).slice(2, 10);

export function mapsContract(make: MakeMaps) {
  let repos: Awaited<ReturnType<MakeMaps>> | undefined;
  test.after(async () => repos?.close());
  const setUp = async () => {
    const r = (repos ??= await make());
    const gm = (await r.accounts.create(`gm-${unique()}@example.test`, ["gm"])).id;
    return { ...r, gm, wa: await r.scopes.createWorld(gm, `World ${unique()}`) };
  };
  const level = (name: string, position: number) => ({ name, position, perspective: "overhead" as const, figureHeight: 6, pixelsPerFoot: null, background: "#1f2937", illumination: 1 });
  const pick = (l: { kind: string; to: string }[], kind: string) => l.filter((x) => x.kind === kind).map((x) => x.to);

  test("a world's location inside another, with two levels; a level's scale is kept", async () => {
    const { authoring, wa } = await setUp();
    const town = await authoring.create(wa, { kind: "location", fields: { name: "Altdorf", description: "" } });
    const inn = await authoring.create(wa, { kind: "location", fields: { name: "The Sleeping Dog", description: "" }, links: [{ kind: "parent", to: town.id }] });
    const ground = await authoring.create(wa, { kind: "level", fields: level("Ground floor", 0), links: [{ kind: "location", to: inn.id }] });
    await authoring.create(wa, { kind: "level", fields: level("Cellar", -1), links: [{ kind: "location", to: inn.id }] });
    assert.deepEqual(pick(inn.links, "parent"), [town.id]);
    const set = await authoring.revise(wa, "level", ground.id, ground.base, { fields: { pixelsPerFoot: 12.5 } });
    assert.equal(set.fields.pixelsPerFoot, 12.5);
    assert.deepEqual((await authoring.list(wa, "level")).map((l) => [l.fields.name, l.fields.position]).sort(), [["Cellar", -1], ["Ground floor", 0]]);
  });

  test("a campaign's own level in a world location; changing a world level's scale there, then back", async () => {
    const { authoring, scopes, wa } = await setUp();
    const inn = await authoring.create(wa, { kind: "location", fields: { name: "The Sleeping Dog", description: "" } });
    const ground = await authoring.create(wa, { kind: "level", fields: level("Ground floor", 0), links: [{ kind: "location", to: inn.id }] });
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    const attic = await authoring.create(ca, { kind: "level", fields: level("Attic", 1), links: [{ kind: "location", to: inn.id }] });
    assert.deepEqual([attic.origin, pick(attic.links, "location")], ["campaign", [inn.id]]);
    assert.deepEqual((await authoring.list(wa, "level")).map((l) => l.fields.name), ["Ground floor"]);
    await assert.rejects(authoring.create(wa, { kind: "location", fields: { name: "Loft", description: "" }, links: [{ kind: "parent", to: attic.id }] }));
    const seen = (await authoring.get(ca, "level", ground.id))!;
    const changed = await authoring.revise(ca, "level", ground.id, seen.base, { fields: { pixelsPerFoot: 20 } });
    assert.deepEqual([changed.fields.pixelsPerFoot, changed.overlaid], [20, true]);
    const back = await authoring.revert(ca, "level", ground.id, changed.base);
    assert.deepEqual([back.fields.pixelsPerFoot, back.overlaid], [null, false]);
  });

  test("F4b: a level's walls and a door, a link leading to another level; a campaign opens a world door, then gives it back", async () => {
    const { authoring, scopes, wa } = await setUp();
    const inn = await authoring.create(wa, { kind: "location", fields: { name: "The Sleeping Dog", description: "" } });
    const ground = await authoring.create(wa, { kind: "level", fields: level("Ground floor", 0), links: [{ kind: "location", to: inn.id }] });
    const cellar = await authoring.create(wa, { kind: "level", fields: level("Cellar", -1), links: [{ kind: "location", to: inn.id }] });
    const on = [{ kind: "level", to: ground.id }];
    await authoring.create(wa, { kind: "structure", fields: { kind: "wall", a: { x: 0, y: 0 }, b: { x: 20, y: 0 } }, links: on });
    const door = await authoring.create(wa, { kind: "structure", fields: { kind: "door", a: { x: 20, y: 0 }, b: { x: 25, y: 0 }, name: "Front door", open: false, locked: true, lockDc: 15 }, links: on });
    const down = await authoring.create(wa, { kind: "structure", fields: { kind: "link", a: { x: 5, y: 5 }, b: { x: 10, y: 10 } }, links: [...on, { kind: "leads-to", to: cellar.id }] });
    assert.deepEqual(pick(down.links, "leads-to"), [cellar.id]);
    assert.deepEqual((await authoring.list(wa, "structure")).map((x) => x.fields.kind).sort(), ["door", "link", "wall"]);
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    const seen = (await authoring.get(ca, "structure", door.id))!;
    const opened = await authoring.revise(ca, "structure", door.id, seen.base, { fields: { open: true, locked: false } });
    assert.deepEqual([opened.fields.open, opened.overlaid, (await authoring.get(wa, "structure", door.id))!.fields.open], [true, true, false]);
    const back = await authoring.revert(ca, "structure", door.id, opened.base);
    assert.deepEqual([back.fields.open, back.fields.locked, back.overlaid], [false, true, false]);
  });

  test("F4c: a tile of a media image, a light and fog on a level; a campaign switches the light off, then gives it back", async () => {
    const { authoring, scopes, wa } = await setUp();
    const inn = await authoring.create(wa, { kind: "location", fields: { name: "The Sleeping Dog", description: "" } });
    const ground = await authoring.create(wa, { kind: "level", fields: level("Ground floor", 0), links: [{ kind: "location", to: inn.id }] });
    const on = [{ kind: "level", to: ground.id }];
    const rug = await authoring.create(wa, { kind: "media", fields: { name: "Rug", kind: "image", use: "tile", contentType: "image/png", bytes: 10 } });
    const tile = await authoring.create(wa, { kind: "tile", fields: { x: 5, y: 5, width: 10, height: 6, rotation: 0, order: 0 }, links: [...on, { kind: "image", to: rug.id }] });
    assert.deepEqual(pick(tile.links, "image"), [rug.id]);
    const lamp = await authoring.create(wa, { kind: "light", fields: { kind: "point", at: { x: 10, y: 10 }, radius: 20, on: true }, links: on });
    await authoring.create(wa, { kind: "map_effect", fields: { look: "fog", area: null, intensity: 0.4, on: true }, links: on });
    await authoring.publish(wa);
    const ca = await scopes.createCampaign(wa, "C");
    const seen = (await authoring.get(ca, "light", lamp.id))!;
    const off = await authoring.revise(ca, "light", lamp.id, seen.base, { fields: { on: false } });
    assert.deepEqual([off.fields.on, off.overlaid], [false, true]);
    const back = await authoring.revert(ca, "light", lamp.id, off.base);
    assert.deepEqual([back.fields.on, back.overlaid], [true, false]);
    await assert.rejects(authoring.create(wa, { kind: "light", fields: { kind: "lantern" as never, at: { x: 0, y: 0 }, radius: 5 }, links: on }));
  });

  test("F4b: a structure of an unknown kind or with no ends is refused", async () => {
    const { authoring, wa } = await setUp();
    await assert.rejects(authoring.create(wa, { kind: "structure", fields: { kind: "portcullis" as never, a: { x: 0, y: 0 }, b: { x: 5, y: 0 } } }));
    await assert.rejects(authoring.create(wa, { kind: "structure", fields: { kind: "wall" } as never }));
  });

  test("a nameless location, an unknown perspective or light over 1 is refused", async () => {
    const { authoring, wa } = await setUp();
    await assert.rejects(authoring.create(wa, { kind: "location", fields: { name: "" } }));
    await assert.rejects(authoring.create(wa, { kind: "level", fields: { ...level("Roof", 2), perspective: "isometric" as never } }));
    await assert.rejects(authoring.create(wa, { kind: "level", fields: { ...level("Roof", 2), illumination: 2 } }));
  });
}
