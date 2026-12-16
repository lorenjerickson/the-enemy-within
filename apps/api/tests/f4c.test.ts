/**
 * F4c's API: a level's tiles, lights and map effects; a tile's image shown and counted as a use; a busy level isn't
 * removed; a campaign switches a world light off and gives it back; a run reads them.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import type { Level, Light, Location, MapEffect, Tile } from "@wanderlust/contracts";
import { memoryObjects } from "@wanderlust/services";
import { Outbox } from "../src/mail/mailer.ts";
import { freshDatabase } from "@wanderlust/db/fresh";
import { postgresRepositories } from "@wanderlust/db";
import { setUp } from "./helpers.ts";

async function inn(repos?: Parameters<typeof setUp>[2]) {
  const objects = memoryObjects();
  const t = await setUp([], new Outbox(), repos, undefined, undefined, objects);
  const loren = await t.token("email|loren", "loren@example.test");
  await t.call("/me", loren);
  const w = (await t.call("/worlds", loren, { method: "POST", json: { name: "Valdris" } })).body.id as string;
  const at = `/worlds/${w}`;
  const place = (await t.call(`${at}/locations`, loren, { method: "POST", json: { fields: { name: "The Sleeping Dog", description: "", parent: null } } })).body as Location;
  const ground = (await t.call(`${at}/levels`, loren, { method: "POST", json: { fields: { name: "Ground floor", location: place.id }, place: null } })).body as Level;
  const ticket = (await t.call(`${at}/media/uploads`, loren, { method: "POST", json: { name: "Rug", contentType: "image/png", bytes: 4, use: "tile" } })).body;
  objects.upload(ticket.url, new Uint8Array(4), "image/png");
  const rug = (await t.call(`${at}/media`, loren, { method: "POST", json: { assetId: ticket.assetId } })).body;
  const upload = async (name: string, contentType: string, use: string) => {
    const ticket = (await t.call(`${at}/media/uploads`, loren, { method: "POST", json: { name, contentType, bytes: 4, use } })).body;
    objects.upload(ticket.url, new Uint8Array(4), contentType);
    return (await t.call(`${at}/media`, loren, { method: "POST", json: { assetId: ticket.assetId } })).body as { id: string };
  };
  return { ...t, loren, at, w, ground, rug, upload };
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

for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`F4d ${where}: an ambient playlist of two clips, a dripping tap, the GM's note and a control running a script; uses counted; a busy level stays`, async () => {
    const s = await stores();
    const t = await inn(s.repos);
    try {
      const rain = await t.upload("Rain", "audio/mpeg", "ambient"), drip = await t.upload("Drip", "audio/mpeg", "ambient");
      const add = (part: string, fields: Record<string, unknown>) => t.call(`${t.at}/${part}`, t.loren, { method: "POST", json: { fields: { level: t.ground.id, ...fields } } });
      const weather = await add("ambient", { name: "Storm", clips: [{ audio: rain.id, mode: "loop" }, { audio: drip.id, mode: "layer" }] });
      assert.equal(weather.status, 201, JSON.stringify(weather.body));
      assert.deepEqual([weather.body.fields.volume, weather.body.fields.clips.length, weather.body.clipUrls.length], [0.6, 2, 2]);
      const tap = await add("sounds", { audio: drip.id, at: { x: 4, y: 4 }, name: "Tap" });
      assert.deepEqual([tap.status, tap.body.fields.reach, tap.body.fields.loop, typeof tap.body.audioUrl], [201, 30, true, "string"]);
      const lists = await Promise.all(["ambient", "sounds"].map(async (p) => (await t.call(`${t.at}/levels/${t.ground.id}/${p}`, t.loren)).body.length));
      assert.deepEqual(lists, [1, 1], "the playlist and the sound are listed apart");
      assert.equal((await t.call(`${t.at}/sounds/${weather.body.id}`, t.loren)).status, 404, "a playlist isn't a positional sound");

      const note = await add("notes", { a: { x: 0, y: 0 }, b: { x: 10, y: 4 }, text: "The innkeeper hides a key here." });
      assert.deepEqual([note.status, note.body.fields.text], [201, "The innkeeper hides a key here."]);
      const bell = (await t.call(`${t.at}/scripts`, t.loren, { method: "POST", json: { fields: { name: "Ring the bell", description: "", source: "game.bell = true" } } })).body;
      const control = await add("controls", { label: "Ring", icon: "🔔", script: bell.id });
      assert.deepEqual([control.status, control.body.fields.edge, control.body.scriptName], [201, "bottom", "Ring the bell"]);

      assert.equal((await add("sounds", { audio: t.rug.id, at: { x: 0, y: 0 } })).body.message, "A sound plays a clip of the world's media: choose one.");
      assert.equal((await add("controls", { label: "Nothing", script: t.ground.id })).body.message, "A control runs one of the world's scripts: choose one.");

      const used = (await t.call(`${t.at}/media/${drip.id}`, t.loren)).body.usedBy.map((u: { name: string }) => u.name).sort();
      assert.deepEqual(used, ["Storm on Ground floor", "Tap on Ground floor"]);
      const fewer = await t.call(`${t.at}/ambient/${weather.body.id}`, t.loren, { method: "PATCH", ifMatch: weather.body.revision, json: { fields: { clips: [{ audio: rain.id, mode: "loop" }] } } });
      assert.equal(fewer.body.fields.clips.length, 1);
      assert.deepEqual((await t.call(`${t.at}/media/${drip.id}`, t.loren)).body.usedBy.map((u: { name: string }) => u.name), ["Tap on Ground floor"]);

      const level = (await t.call(`${t.at}/levels/${t.ground.id}`, t.loren)).body as Level;
      const busy = await t.call(`${t.at}/levels/${t.ground.id}`, t.loren, { method: "DELETE", ifMatch: level.revision });
      assert.equal(busy.body.message, "Ground floor can't be removed yet: it still has an ambient sound, a sound, a note and a control on it: remove them first.");
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}

for (const [where, stores] of [
  ["in memory", async () => ({ repos: undefined, drop: async () => {} })],
  ["on PostgreSQL", async () => { const db = await freshDatabase(); return { repos: postgresRepositories(db.pool) as never, drop: () => db.drop() }; }],
] as const) {
  test(`F4e ${where}: two guards placed, a character placed and two in the party's start; a run's tokens made and set out again when it's updated`, async () => {
    const s = await stores();
    const t = await inn(s.repos);
    try {
      const { NEW_CREATURE } = await import("@wanderlust/contracts");
      const guard = (await t.call(`${t.at}/creatures`, t.loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Guard" } } })).body;
      const hero = (await t.call(`${t.at}/creatures`, t.loren, { method: "POST", json: { fields: { ...NEW_CREATURE, name: "Hero", playable: true } } })).body;
      const add = (at: string, part: string, fields: Record<string, unknown>) => t.call(`${at}/${part}`, t.loren, { method: "POST", json: { fields: { level: t.ground.id, ...fields } } });
      const g1 = await add(t.at, "placements", { at: { x: 10, y: 10 }, creature: guard.id });
      assert.deepEqual([g1.status, g1.body.of, g1.body.fields.name], [201, "Guard", ""], JSON.stringify(g1.body));
      await add(t.at, "placements", { at: { x: 20, y: 10 }, creature: guard.id, name: "Guard 2" });
      assert.equal((await add(t.at, "placements", { at: { x: 1, y: 1 } })).status, 400, "a placement of nothing is refused");
      assert.equal((await add(t.at, "party-start", { a: { x: 0, y: 0 }, b: { x: 0, y: 5 } })).status, 400, "a party's start with no width is refused");
      await t.call(`${t.at}/versions`, t.loren, { method: "POST", json: {} });

      const c = (await t.call(`${t.at}/campaigns`, t.loren, { method: "POST", json: { name: "Shadows" } })).body.id as string;
      const ca = `${t.at}/campaigns/${c}`;
      const character = (name: string) => t.call(`${ca}/characters`, t.loren, { method: "POST", json: { fields: { name, creature: hero.id, rank: null } } });
      const [ada, bo, cy] = [(await character("Ada")).body, (await character("Bo")).body, (await character("Cy")).body];
      assert.equal((await add(t.at, "placements", { at: { x: 1, y: 1 }, character: ada.id })).status, 400, "a world doesn't place a campaign's characters");
      const placedAda = await add(ca, "placements", { at: { x: 30, y: 30 }, character: ada.id });
      assert.deepEqual([placedAda.status, placedAda.body.of], [201, "Ada"]);
      const start = await add(ca, "party-start", { a: { x: 0, y: 0 }, b: { x: 10, y: 10 } });
      assert.equal(start.status, 201, JSON.stringify(start.body));
      assert.equal((await t.call(`${t.at}/levels/${t.ground.id}/placements`, t.loren)).body.length, 2, "the world sees its two guards");
      await t.call(`${ca}/versions`, t.loren, { method: "POST", json: {} });

      const run = (await t.call(`${ca}/runs`, t.loren, { method: "POST", json: { name: "Session 1" } })).body.id as string;
      const tokens = (await t.call(`${ca}/runs/${run}/tokens`, t.loren)).body as { name: string; at: { x: number; y: number }; from: string }[];
      assert.deepEqual(tokens.map((x) => `${x.name} ${x.from} ${x.at.x},${x.at.y}`).sort(),
        ["Ada placement 30,30", "Bo party 2.5,2.5", "Cy party 7.5,2.5", "Guard 2 placement 20,10", "Guard placement 10,10"]);
      void bo; void cy;

      await add(ca, "placements", { at: { x: 40, y: 40 }, creature: guard.id, name: "Guard 3" });
      await t.call(`${ca}/versions`, t.loren, { method: "POST", json: {} });
      const updated = await t.call(`${ca}/runs/${run}/rebase`, t.loren, { method: "POST", json: { to: 2 } });
      assert.equal(updated.status, 200, JSON.stringify(updated.body));
      assert.equal(((await t.call(`${ca}/runs/${run}/tokens`, t.loren)).body as unknown[]).length, 6, "the run's tokens set out again from version 2");
      const log = (await t.call(`${ca}/runs/${run}`, t.loren)).body.log as { what: { type: string; why?: string; count?: number } }[];
      assert.deepEqual(log.filter((e) => e.what.type === "tokens").map((e) => `${e.what.why} ${e.what.count}`).sort(), ["made 5", "updated 6"]);
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
