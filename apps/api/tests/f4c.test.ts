/**
 * F4c's API: a level's tiles, lights and map effects; a tile's image shown and counted as a use; a busy level isn't
 * removed; a campaign switches a world light off and gives it back; a run reads them.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Level, Light, Location, MapEffect, Tile } from "@wanderlust/contracts";
import { memoryObjects } from "@wanderlust/services";
import { Outbox } from "../src/mail/mailer.ts";
import { setUp } from "./helpers.ts";

async function inn() {
  const objects = memoryObjects();
  const t = await setUp([], new Outbox(), undefined, undefined, undefined, objects);
  const loren = await t.token("email|loren", "loren@example.test");
  await t.call("/me", loren);
  const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
  const at = `/worlds/${w}`;
  const place = (await t.call(`${at}/locations`, loren, { method: "POST", json: { fields: { name: "The Sleeping Dog", description: "", parent: null } } })).body as Location;
  const ground = (await t.call(`${at}/levels`, loren, { method: "POST", json: { fields: { name: "Ground floor", location: place.id }, place: null } })).body as Level;
  const ticket = (await t.call(`${at}/media/uploads`, loren, { method: "POST", json: { name: "Rug", contentType: "image/png", bytes: 4, use: "tile" } })).body;
  objects.upload(ticket.url, new Uint8Array(4), "image/png");
  const rug = (await t.call(`${at}/media`, loren, { method: "POST", json: { assetId: ticket.assetId } })).body;
  return { ...t, loren, at, w, ground, rug };
}

test("a rug tile, a lamp, a cone and fog on a level; a tile's image is in use; a bad one is refused; a busy level isn't removed", async () => {
  const t = await inn();
  try {
    const add = (part: string, fields: Record<string, unknown>) => t.call(`${t.at}/${part}`, t.loren, { method: "POST", json: { fields: { level: t.ground.id, ...fields } } });
    const rug = await add("tiles", { image: t.rug.id, x: 5, y: 5, width: 10, height: 6 });
    assert.equal(rug.status, 201, JSON.stringify(rug.body));
    const tile = rug.body as Tile;
    assert.deepEqual([tile.fields.image, tile.fields.order, tile.fields.rotation, typeof tile.imageUrl], [t.rug.id, 0, 0, "string"]);
    assert.equal(((await add("tiles", { image: t.rug.id, x: 0, y: 0, width: 2, height: 2 })).body as Tile).fields.order, 1, "a new tile goes on top");
    const lamp = (await add("lights", { at: { x: 10, y: 10 } })).body as Light;
    assert.deepEqual([lamp.fields.kind, lamp.fields.radius, lamp.fields.colour, lamp.fields.on], ["point", 20, "#ffd27f", true]);
    const cone = (await add("lights", { kind: "cone", at: { x: 0, y: 0 }, angle: 90, spread: 45, name: "Lighthouse" })).body as Light;
    assert.deepEqual([cone.fields.kind, cone.fields.angle, cone.fields.name], ["cone", 90, "Lighthouse"]);
    const fogAdded = await add("map-effects", { look: "fog" });
    assert.equal(fogAdded.status, 201, JSON.stringify(fogAdded.body));
    const fog = fogAdded.body as MapEffect;
    assert.deepEqual([fog.fields.look, fog.fields.area, fog.fields.intensity], ["fog", null, 0.5]);

    const lists = await Promise.all(["tiles", "lights", "map-effects"].map(async (p) => (await t.call(`${t.at}/levels/${t.ground.id}/${p}`, t.loren)).body.length));
    assert.deepEqual(lists, [2, 2, 1]);
    const used = (await t.call(`${t.at}/media/${t.rug.id}`, t.loren)).body;
    assert.deepEqual(used.usedBy.map((u: { name: string }) => u.name), ["a tile on Ground floor", "a tile on Ground floor"]);

    const noImage = await add("tiles", { image: t.ground.id, x: 0, y: 0, width: 1, height: 1 });
    assert.deepEqual([noImage.status, noImage.body.message], [400, "A tile's picture is an image of the world's media: choose one."]);
    const flat = await add("map-effects", { look: "rain", area: { a: { x: 0, y: 0 }, b: { x: 0, y: 5 } } });
    assert.deepEqual([flat.status, flat.body.message], [400, "A map effect's area needs a width and a height (or no area: the whole map)."]);

    const moved = await t.call(`${t.at}/tiles/${tile.id}`, t.loren, { method: "PATCH", ifMatch: tile.revision, json: { fields: { x: 7, rotation: 90 } } });
    assert.deepEqual([moved.body.fields.x, moved.body.fields.y, moved.body.fields.rotation], [7, 5, 90]);
    const dimmer = await t.call(`${t.at}/map-effects/${fog.id}`, t.loren, { method: "PATCH", ifMatch: fog.revision, json: { fields: { intensity: 0.2, area: { a: { x: 0, y: 0 }, b: { x: 10, y: 10 } } } } });
    assert.deepEqual([dimmer.body.fields.intensity, dimmer.body.fields.area.b.x], [0.2, 10]);

    const level = (await t.call(`${t.at}/levels/${t.ground.id}`, t.loren)).body as Level;
    const busy = await t.call(`${t.at}/levels/${t.ground.id}`, t.loren, { method: "DELETE", ifMatch: level.revision });
    assert.deepEqual([busy.status, busy.body.message], [400, "Ground floor can't be removed yet: it still has 2 tiles, 2 lights and a map effect on it: remove them first."]);
    const gone = await t.call(`${t.at}/lights/${lamp.id}`, t.loren, { method: "DELETE", ifMatch: lamp.revision });
    assert.equal(gone.status, 204);
    assert.equal((await t.call(`${t.at}/lights/${lamp.id}`, t.loren)).status, 404);
  } finally {
    await t.app.close();
  }
});

test("a campaign switches the world's lamp off and gives it back; a run reads the campaign's lights and can't change them", async () => {
  const t = await inn();
  try {
    const lamp = (await t.call(`${t.at}/lights`, t.loren, { method: "POST", json: { fields: { level: t.ground.id, at: { x: 10, y: 10 } } } })).body as Light;
    await t.call(`${t.at}/versions`, t.loren, { method: "POST", json: {} });
    const c = (await t.call(`${t.at}/campaigns`, t.loren, { method: "POST", json: { name: "Shadows" } })).body.id as string;
    const ca = `${t.at}/campaigns/${c}`;
    const seen = (await t.call(`${ca}/lights/${lamp.id}`, t.loren)).body as Light;
    const off = await t.call(`${ca}/lights/${lamp.id}`, t.loren, { method: "PATCH", ifMatch: seen.revision, json: { fields: { on: false } } });
    assert.deepEqual([off.body.fields.on, off.body.origin], [false, "changed-here"]);
    assert.equal(((await t.call(`${t.at}/lights/${lamp.id}`, t.loren)).body as Light).fields.on, true, "the world's lamp is still on");
    const back = await t.call(`${ca}/lights/${lamp.id}/overlay`, t.loren, { method: "DELETE", ifMatch: off.body.revision });
    assert.deepEqual([back.body.fields.on, back.body.origin], [true, "world"]);
    await t.call(`${ca}/versions`, t.loren, { method: "POST", json: {} });
    const run = (await t.call(`${ca}/runs`, t.loren, { method: "POST", json: { name: "Session 1" } })).body.id as string;
    const lights = await t.call(`${ca}/runs/${run}/levels/${t.ground.id}/lights`, t.loren);
    assert.deepEqual([lights.status, lights.body.length], [200, 1]);
    const write = await t.call(`${ca}/runs/${run}/lights`, t.loren, { method: "POST", json: { fields: { level: t.ground.id, at: { x: 1, y: 1 } } } });
    assert.ok(write.status >= 400, `a run can't add a light (${write.status})`);
  } finally {
    await t.app.close();
  }
});
