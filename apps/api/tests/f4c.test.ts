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
  return { ...t, loren, at, w, ground, place: place.id, rug, upload };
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
    assert.deepEqual([lamp.fields.kind, lamp.fields.radius, lamp.fields.falloff, lamp.fields.colour, lamp.fields.on], ["point", 20, 8, "#ffd27f", true], "a lamp's falloff by default");
    const cone = (await add("lights", { kind: "cone", at: { x: 0, y: 0 }, angle: 90, spread: 45, name: "Lighthouse" })).body as Light;
    assert.deepEqual([cone.fields.kind, cone.fields.angle, cone.fields.name], ["cone", 90, "Lighthouse"]);
    const soft = (await add("lights", { at: { x: 2, y: 2 }, falloff: 0 })).body as Light;
    assert.equal(soft.fields.falloff, 0);
    const sharper = await t.call(`${t.at}/lights/${soft.id}`, t.loren, { method: "PATCH", ifMatch: soft.revision, json: { fields: { falloff: 24 } } });
    assert.deepEqual([sharper.status, (sharper.body as Light).fields.falloff], [200, 24]);
    assert.equal((await add("lights", { at: { x: 2, y: 2 }, falloff: 25 })).status, 400, "falloff is 0 to 24");
    // W3b: a light's effects, stacked, kept in order; nonsense refused.
    const fx = [{ kind: "onoff", bias: 0.8, rate: 2 }, { kind: "temperature", colours: ["#ff8a3d"], frequency: 0.5, duration: 1 }];
    const flick = (await add("lights", { at: { x: 3, y: 3 }, effects: fx })).body as Light;
    assert.deepEqual([lamp.fields.effects, flick.fields.effects], [[], fx], "steady by default; stacked effects kept in order");
    const more = await t.call(`${t.at}/lights/${flick.id}`, t.loren, { method: "PATCH", ifMatch: flick.revision, json: { fields: { effects: [...fx, { kind: "brightness", amount: 0.4, frequency: 8, duration: 0 }] } } });
    assert.deepEqual([more.status, (more.body as Light).fields.effects.length], [200, 3]);
    assert.equal((await add("lights", { at: { x: 3, y: 3 }, effects: [{ kind: "brightness", amount: 1.5, frequency: 8, duration: 0 }] })).status, 400, "a brightness effect only dims");
    assert.equal((await t.call(`${t.at}/lights/${flick.id}`, t.loren, { method: "DELETE", ifMatch: (more.body as Light).revision })).status, 204);
    assert.equal(((await t.call(`${t.at}/lights/${soft.id}`, t.loren, { method: "DELETE", ifMatch: (sharper.body as Light).revision })).status), 204);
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
      // F6b3: a pressure plate across the east of the room (once), and a hazard in the south.
      // F6P6: only a trigger with a Stop step, or a hazard set to stop, cuts a walk short; a creaky board on the way just
      // goes off, and a rug by the far wall goes off where a walk ends on it.
      assert.equal((await add(t.at, "triggers", { name: "Pressure plate", shape: { kind: "rect", a: { x: 40, y: 0 }, b: { x: 45, y: 30 } }, steps: [{ do: "stop", target: null }] })).status, 201);
      assert.equal((await add(t.at, "hazards", { name: "Spike pit", shape: { kind: "rect", a: { x: 0, y: 35 }, b: { x: 15, y: 40 } }, stops: true })).status, 201);
      assert.equal((await add(t.at, "triggers", { name: "Creaky board", shape: { kind: "rect", a: { x: 30, y: 0 }, b: { x: 33, y: 30 } } })).status, 201);
      assert.equal((await add(t.at, "triggers", { name: "Rug", shape: { kind: "rect", a: { x: 55, y: 0 }, b: { x: 65, y: 10 } }, fires: ["end-move"] })).status, 201);
      // F6b4a: stairs down to a cellar in the east, and the way back up there.
      const cellar = (await t.call(`${t.at}/levels`, t.loren, { method: "POST", json: { fields: { name: "Cellar", location: t.place }, place: null } })).body as Level;
      const stairs = await add(t.at, "structures", { kind: "link", a: { x: 60, y: 20 }, b: { x: 65, y: 25 }, leadsTo: cellar.id });
      assert.equal(stairs.status, 201, JSON.stringify(stairs.body));
      assert.equal((await t.call(`${t.at}/structures`, t.loren, { method: "POST", json: { fields: { level: cellar.id, kind: "link", a: { x: 10, y: 10 }, b: { x: 15, y: 15 }, leadsTo: t.ground.id } } })).status, 201);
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
        ["Ada placement 30,30", "Guard 2 placement 20,10", "Guard placement 10,10"], "F6P9: the party isn't set out in its start (the GM's own Bo and Cy included)");
      void bo; void cy;
      // F6b1: the GM's sight is every token, with no fog.
      const sight = (await t.call(`${ca}/runs/${run}/sight`, t.loren)).body;
      assert.deepEqual([sight.tokens.length, sight.sight, sight.place], [3, null, null], JSON.stringify(sight));
      // F6b1: a player's character that joins gets a token at the party's start, and sees from it.
      await t.call(`${ca}/players`, t.loren, { method: "POST", json: { email: "wren@example.test", name: "Wren's player", run: { id: run, mode: "new" } } });
      const wp = await t.token("email|wren", "wren@example.test");
      await t.call(`/me/campaigns/${c}/join`, wp, { method: "POST", json: {} });
      await t.call(`${ca}/my-character/roll`, wp, { method: "POST", json: { creature: hero.id } });
      const made = await t.call(`${ca}/my-character`, wp, { method: "POST", json: { name: "Wren", creature: hero.id, profession: null, description: "", background: "", image: null, tokenOverhead: null, tokenSide: null } });
      assert.ok(made.status < 300, JSON.stringify(made.body));
      const wpUser = (await t.call(`${ca}/players`, t.loren)).body.players.find((x: any) => x.email === "wren@example.test").userId;
      await t.call(`${ca}/players/${wpUser}/approve`, t.loren, { method: "POST", json: {} }); // C1c
      assert.equal((await t.call(`${ca}/my-character/runs/${run}/join`, wp, { method: "POST", json: {} })).status, 200);
      // F6P9 (the old app): she's not on the map until the GM places her in the green start area, once the session begins.
      const unplaced = (await t.call(`${ca}/runs/${run}/sight`, wp)).body;
      assert.deepEqual([unplaced.sight, unplaced.tokens.some((x: any) => x.name === "Wren")], [null, false], "not set out on joining");
      const early = await t.call(`${ca}/runs/${run}/sight/tokens/${encodeURIComponent("party:none")}/move`, wp, { method: "POST", json: { to: { x: 20, y: 20 } } });
      assert.deepEqual([early.status, early.body.message], [422, "Only during a session"], "not before the session begins (F6P5: the old words)");
      assert.equal((await t.call(`${ca}/runs/${run}/sight`, t.loren)).body.place, null, "nothing to place before the session");
      await t.call(`${ca}/runs/${run}/commands`, t.loren, { method: "POST", json: { idempotencyKey: "f6b2-open", command: { type: "open-session" } } });
      await t.call(`${ca}/runs/${run}/commands`, t.loren, { method: "POST", json: { idempotencyKey: "f6b2-begin", command: { type: "begin-session" } } });
      const toPlace = (await t.call(`${ca}/runs/${run}/sight`, t.loren)).body;
      assert.deepEqual([toPlace.place?.who.map((w: any) => `${w.name} (${w.player})`), toPlace.level?.id], [["Wren (Wren's player)"], t.ground.id], "the GM is shown the start's level and who to place");
      const place = (who: unknown, at: { x: number; y: number }) => t.call(`${ca}/runs/${run}/sight/place`, who as never, { method: "POST", json: { character: toPlace.place.who[0].character, at } });
      assert.deepEqual([(await place(wp, { x: 2, y: 2 })).body.message], ["Only the GM places the party."]);
      assert.deepEqual([(await place(t.loren, { x: 500, y: 500 })).body.message], ["Click inside the green start area."]);
      const placedHer = await place(t.loren, { x: 0, y: 0 });
      assert.deepEqual([placedHer.status, placedHer.body.place, placedHer.body.tokens.find((x: any) => x.name === "Wren")?.at], [200, null, { x: 2.5, y: 2.5 }], "placed, kept inside the area");
      assert.deepEqual([(await place(t.loren, { x: 2, y: 2 })).body.message], ["They're on the map already."]);
      const placedLog = ((await t.call(`${ca}/runs/${run}`, t.loren)).body.log as { what: { type: string; why?: string; name?: string } }[]).filter((e) => e.what.type === "tokens" && e.what.why === "placed");
      assert.deepEqual(placedLog.map((e) => e.what.name), ["Wren"], "logged: Wren was placed");
      const hers = (await t.call(`${ca}/runs/${run}/sight`, wp)).body;
      assert.equal(hers.sight?.at.x, 2.5, JSON.stringify(hers));
      assert.ok(hers.tokens.some((x: any) => x.name === "Wren" && x.from === "party"), "her own token");
      assert.ok(hers.tokens.length <= 4);
      assert.equal(((await t.call(`${ca}/runs/${run}/sight`, t.loren)).body.tokens as unknown[]).length, 4, "the GM sees her token too");
      // Map parity F and J: players get no wall lines; the GM can watch as her character.
      assert.deepEqual(hers.level?.walls, [], "no wall lines for a player");
      // F6P4: the map image and tiles come with the level (none here: no image is set), and sight reaches 2,500 ft.
      assert.deepEqual([hers.level?.map, hers.level?.tiles], [null, []]);
      const wrenId = hers.tokens.find((x: any) => x.name === "Wren").of.id as string;
      const asHer = (await t.call(`${ca}/runs/${run}/sight?as=${wrenId}`, t.loren)).body;
      assert.deepEqual([asHer.watching, asHer.sight?.token, asHer.tokens.length], ["Wren", hers.sight.token, hers.tokens.length], JSON.stringify(asHer));
      assert.equal((await t.call(`${ca}/runs/${run}/sight?as=${wrenId}`, wp)).body.watching, null, "only the GM watches as someone");
      // F6b2: free movement. A player moves only their own character, only while a session is on.
      const mine = hers.tokens.find((x: any) => x.name === "Wren").id as string;
      const move = (who: unknown, id: string, to: { x: number; y: number }, run_?: boolean) => t.call(`${ca}/runs/${run}/sight/tokens/${encodeURIComponent(id)}/move`, who as never, { method: "POST", json: run_ ? { to, run: true } : { to } });
      const walked = await move(wp, mine, { x: 20, y: 20 });
      assert.equal(walked.status, 200, JSON.stringify(walked.body));
      assert.deepEqual(walked.body.sight.at, { x: 20, y: 20 });
      assert.ok(walked.body.sight.walk.length >= 3, "what she saw on the way");
      // F6P5: the old refusals, and Run at her running speed.
      assert.equal((await move(wp, mine, { x: 9000, y: 9000 })).body.message, "You haven't seen that spot");
      const ran = await move(wp, mine, { x: 25, y: 20 }, true);
      assert.equal(ran.status, 200, JSON.stringify(ran.body));
      assert.equal(ran.body.tokens.find((x: any) => x.id === mine).walk?.feetPerSecond, 10, "ran at 10 ft/s");
      const guardToken = (await t.call(`${ca}/runs/${run}/sight`, t.loren)).body.tokens.find((x: any) => x.name === "Guard");
      assert.equal((await move(wp, guardToken.id, { x: 12, y: 12 })).status, 422, "not someone else's token");
      const gmMoved = await move(t.loren, guardToken.id, { x: 12, y: 12 });
      const g = gmMoved.body.tokens.find((x: any) => x.name === "Guard");
      assert.deepEqual([gmMoved.status, g.at, g.walk.feetPerSecond > 0], [200, { x: 12, y: 12 }, true], JSON.stringify(gmMoved.body));
      const moves = ((await t.call(`${ca}/runs/${run}`, t.loren)).body.log as { what: { type: string; name?: string } }[]).filter((e) => e.what.type === "moved");
      assert.deepEqual(moves.map((e) => e.what.name), ["Guard", "Wren", "Wren"], "her walk and her run (F6P5)");
      assert.equal(((await t.call(`${ca}/runs/${run}`, wp)).body.log as { what: { type: string } }[]).filter((e) => e.what.type === "moved").length, 0, "moves are the GM's to read in the log");
      // F6P8 (the old app, parity 36): the GM's hold and drag puts a token down at once: no route, no walk, logged.
      const put = (who: unknown, id: string, to: { x: number; y: number }) => t.call(`${ca}/runs/${run}/sight/tokens/${encodeURIComponent(id)}/put`, who as never, { method: "POST", json: { to } });
      assert.deepEqual([(await put(wp, guardToken.id, { x: 14, y: 14 })).body.message], ["Only the GM moves tokens by dragging."]);
      const dropped = await put(t.loren, guardToken.id, { x: 14, y: 14 });
      const gd = dropped.body.tokens.find((x: any) => x.id === guardToken.id);
      assert.deepEqual([dropped.status, gd.at, gd.walk], [200, { x: 14, y: 14 }, null], "there at once");
      const putLog = ((await t.call(`${ca}/runs/${run}`, t.loren)).body.log as { what: { type: string; name?: string; put?: boolean } }[]).filter((e) => e.what.type === "moved")[0]!.what;
      assert.deepEqual([putLog.name, putLog.put], ["Guard", true], "logged as moved");
      // F6P8 (parity 37): acting as a creature, the GM sees through its eyes and walks it as a player walks.
      const asGuard = (await t.call(`${ca}/runs/${run}/sight?acting=${encodeURIComponent(guardToken.id)}`, t.loren)).body;
      assert.deepEqual([asGuard.acting, asGuard.sight.token, !!asGuard.sight.speeds], [{ token: guardToken.id, name: "Guard", how: "playing", playAs: null }, guardToken.id, true]);
      const actMove = (id: string, acting: string, to: { x: number; y: number }) => t.call(`${ca}/runs/${run}/sight/tokens/${encodeURIComponent(id)}/move?acting=${encodeURIComponent(acting)}`, t.loren, { method: "POST", json: { to } });
      assert.deepEqual([(await actMove(guardToken.id, guardToken.id, { x: 5000, y: 5000 })).body.message], ["You haven't seen that spot"], "only where it sees");
      assert.deepEqual([(await actMove(mine, guardToken.id, { x: 16, y: 16 })).body.message], ["You're playing as Guard."], "only the token acted as");
      const guardWalked = await actMove(guardToken.id, guardToken.id, { x: 16, y: 16 });
      assert.deepEqual([guardWalked.status, guardWalked.body.acting?.name, guardWalked.body.tokens.find((x: any) => x.id === guardToken.id).walk.feetPerSecond > 0], [200, "Guard", true], "walked, and still acting as it");
      // A present player's character: watched, look, don't touch.
      const watchWren = (await t.call(`${ca}/runs/${run}/sight?acting=${encodeURIComponent(mine)}`, t.loren)).body;
      assert.deepEqual([watchWren.acting.how, watchWren.sight.token, watchWren.sight.speeds], ["watching", mine, null]);
      assert.deepEqual([(await actMove(mine, mine, { x: 16, y: 16 })).body.message], ["They're playing: look, don't touch."]);
      // F6P2 (the old app's "Play as"): only for a player the GM marked "GM plays"; then the GM sees, moves and pings as her.
      const wpId = (await t.call("/me", wp)).body.id as string;
      const playing = (path: string) => `${ca}/runs/${run}/sight${path}?playing=${wpId}`;
      const notYet = await t.call(playing(""), t.loren);
      assert.deepEqual([notYet.status, notYet.body.message], [422, "You can play as a player only while you play for them this session."]);
      assert.equal((await t.call(`${ca}/runs/${run}/party/${wpId}/attendance`, t.loren, { method: "PUT", json: { how: "played-for" } })).status, 200, "attendance changes during play");
      const asWren = (await t.call(playing(""), t.loren)).body;
      assert.deepEqual([asWren.sight?.token, asWren.tokens.length], [hers.sight.token, hers.tokens.length], "the GM sees what she sees");
      assert.equal((await t.call(playing(`/tokens/${encodeURIComponent(guardToken.id)}/move`), t.loren, { method: "POST", json: { to: { x: 13, y: 13 } } })).status, 422, "as her, only her token");
      const stepAs = await t.call(playing(`/tokens/${encodeURIComponent(mine)}/move`), t.loren, { method: "POST", json: { to: { x: 21, y: 21 } } });
      assert.deepEqual([stepAs.status, stepAs.body.sight?.at], [200, { x: 21, y: 21 }], JSON.stringify(stepAs.body));
      const pingAs = await t.call(playing("/pings"), t.loren, { method: "POST", json: { at: { x: 21, y: 21 } } });
      assert.deepEqual([pingAs.status, pingAs.body.pings.map((x: any) => [x.gm, x.mine])], [200, [[false, true]]], "her ping, not the GM's");
      await t.call(playing(`/tokens/${encodeURIComponent(mine)}/move`), t.loren, { method: "POST", json: { to: { x: 20, y: 20 } } });
      assert.equal((await t.call(`${ca}/runs/${run}/party/${wpId}/attendance`, t.loren, { method: "PUT", json: { how: null } })).status, 200);
      assert.equal((await t.call(playing(""), t.loren)).status, 422, "let in: no more playing as her");
      // F6b3: a walk cut short is held for the GM; the player waits; the GM settles each in the order they happened.
      const held = await move(wp, mine, { x: 60, y: 5 });
      assert.equal(held.status, 200, JSON.stringify(held.body));
      assert.ok(held.body.sight.at.x >= 40 && held.body.sight.at.x <= 45, `stopped on the plate: ${JSON.stringify(held.body.sight.at)}`);
      assert.deepEqual(held.body.holds.map((h: any) => [h.name, h.cause]), [["Wren", null]], "she sees her own hold, not why");
      assert.deepEqual([(await move(wp, mine, { x: 60, y: 5 })).body.message], ["Waiting for the GM."]);
      const guard2 = (await t.call(`${ca}/runs/${run}/sight`, t.loren)).body.tokens.find((x: any) => x.name === "Guard 2");
      const pit = await move(t.loren, guard2.id, { x: 5, y: 42 });
      assert.deepEqual(pit.body.holds.map((h: any) => [h.name, h.cause.kind, h.cause.name]), [["Wren", "trigger", "Pressure plate"], ["Guard 2", "hazard", "Spike pit"]], "in the order they happened");
      const settle = (who: unknown, id: string, how: string, note = "") => t.call(`${ca}/runs/${run}/sight/holds/${id}/settle`, who as never, { method: "POST", json: { how, note } });
      assert.equal((await settle(wp, pit.body.holds[0].id, "carry-on")).status, 422, "only the GM settles");
      const on = await settle(t.loren, pit.body.holds[0].id, "carry-on");
      assert.deepEqual([on.status, on.body.tokens.find((x: any) => x.name === "Wren").at, on.body.holds.length], [200, { x: 60, y: 5 }, 1], "she carries on; a once plate doesn't hold her again");
      const stepped = await settle(t.loren, pit.body.holds[1].id, "step-in", "The guard falls in.");
      assert.deepEqual([stepped.status, stepped.body.holds, stepped.body.tokens.find((x: any) => x.name === "Guard 2").at.y < 42], [200, [], true], "stepped in: he stays where he stopped");
      assert.equal((await settle(t.loren, pit.body.holds[1].id, "stop")).status, 422, "settled already");
      const words = ((await t.call(`${ca}/runs/${run}`, t.loren)).body.log as { what: { type: string; how?: string; note?: string } }[]).filter((e) => e.what.type === "held" || e.what.type === "settled").map((e) => e.what.how ?? e.what.type);
      assert.deepEqual(words.sort(), ["carry-on", "held", "held", "step-in"]);
      // F6P6: the board went off as she passed and the rug where her walk ended; the GM's log, in the old words.
      const offs = ((await t.call(`${ca}/runs/${run}`, t.loren)).body.log as { what: { type: string; name?: string; kind?: string; what?: string } }[]).filter((e) => e.what.type === "went-off").map((e) => `${e.what.kind} ${e.what.what} ${e.what.name}`);
      assert.deepEqual(offs.sort(), ["trigger Creaky board Wren", "trigger Rug Wren"]);
      assert.equal(((await t.call(`${ca}/runs/${run}`, wp)).body.log as { what: { type: string } }[]).filter((e) => e.what.type === "went-off").length, 0, "the GM's only");
      // F6b4a: reaching the stairs asks "Go to Cellar?" (no hold); Stay, walking on, and Go.
      const reached = await move(wp, mine, { x: 62.5, y: 40 });
      assert.equal(reached.status, 200, JSON.stringify(reached.body));
      assert.ok(reached.body.sight.at.y >= 20 && reached.body.sight.at.y <= 25, `stopped on the stairs: ${JSON.stringify(reached.body.sight.at)}`);
      assert.deepEqual([reached.body.holds, reached.body.offers.map((o: any) => [o.name, o.to, o.party])], [[], [["Wren", "Cellar", true]]], "asked, not held");
      const gmSees = (await t.call(`${ca}/runs/${run}/sight`, t.loren)).body.offers;
      assert.deepEqual(gmSees.map((o: any) => o.name), ["Wren"], "the GM sees it too");
      const answer = (who: unknown, id: string, go: boolean) => t.call(`${ca}/runs/${run}/sight/offers/${id}/answer`, who as never, { method: "POST", json: { go } });
      const stayed = await answer(wp, gmSees[0].id, false);
      assert.deepEqual([stayed.status, stayed.body.offers, stayed.body.sight.level], [200, [], reached.body.sight.level], "she stays");
      // F6P7 (the old app): Stay steps her back off the stairs, to where she was just before them.
      const back = stayed.body.tokens.find((x: any) => x.id === mine);
      assert.ok(back.at.y < reached.body.sight.at.y && back.at.y < 20, `stepped back off: ${JSON.stringify(back.at)}`);
      assert.equal((await answer(wp, gmSees[0].id, true)).status, 422, "answered already");
      const again = await move(wp, mine, { x: 62.5, y: 40 });
      assert.equal(again.body.offers.length, 1, "coming onto them again asks again");
      assert.deepEqual((await move(wp, mine, { x: 62.5, y: 40 })).body.offers, [], "walking on from on them is staying");
      const third = (await move(wp, mine, { x: 62.5, y: 22.5 })).body.offers[0];
      // F6P8 (the old app, parity 52): a present player's "Go to …?" is theirs, even acting as her (watching).
      assert.deepEqual([(await answer(t.loren, third.id, true)).body.message], ["That's for Wren's player to answer."], "not the GM's");
      const acted = await t.call(`${ca}/runs/${run}/sight/offers/${third.id}/answer?acting=${encodeURIComponent(mine)}`, t.loren, { method: "POST", json: { go: true } });
      assert.deepEqual([acted.status, acted.body.message], [422, "They're playing: look, don't touch."], "watching her, the GM can't act");
      const went = await answer(wp, third.id, true);
      assert.equal(went.status, 200, "she goes");
      const wrenNow = went.body.tokens.find((x: any) => x.name === "Wren");
      assert.deepEqual([wrenNow.level, wrenNow.at, wrenNow.walk], [cellar.id, { x: 12.5, y: 12.5 }, null], "on the cellar's stairs up");
      const below = (await t.call(`${ca}/runs/${run}/sight`, wp)).body;
      assert.deepEqual([below.level.id, below.level.name, below.offers], [cellar.id, "Cellar", []], "her map is the cellar");
      const linkWords = ((await t.call(`${ca}/runs/${run}`, t.loren)).body.log as { what: { type: string; how?: string; to?: string } }[]).filter((e) => e.what.type === "level-link").map((e) => `${e.what.how} ${e.what.to}`);
      assert.deepEqual(linkWords.sort(), ["reached Cellar", "reached Cellar", "reached Cellar", "stayed Cellar", "went Cellar"]);
      // F6b4b: pings. Wren pings a spot she can see in the cellar; the GM, shown the ground floor, pings there.
      const ping = (who: unknown, at: { x: number; y: number }) => t.call(`${ca}/runs/${run}/sight/pings`, who as never, { method: "POST", json: { at } });
      assert.deepEqual([(await ping(wp, { x: 5000, y: 5000 })).body.message], ["Your character can't see that spot."]);
      const pinged = await ping(wp, { x: 20, y: 20 });
      assert.equal(pinged.status, 200, JSON.stringify(pinged.body));
      const her = pinged.body.pings.map((p: any) => [p.gm, p.mine, p.at, p.ago < 3000]);
      assert.deepEqual(her, [[false, true, { x: 20, y: 20 }, true]], "she sees her own ping at once");
      const herName = pinged.body.pings[0].name as string;
      assert.ok(herName && herName !== "Wren", `the player's name, not her character's: ${herName}`);
      const gmPinged = await ping(t.loren, { x: 30, y: 30 });
      assert.equal(gmPinged.body.level.id, t.ground.id);
      // (The ping made as Wren earlier, at x 21, may or may not have run out its 3 seconds by now.)
      assert.deepEqual(gmPinged.body.pings.filter((p: any) => p.at.x !== 21).map((p: any) => [p.gm, p.mine]), [[true, true]], "the GM sees the ground floor's pings, not the cellar's");
      const watched = (await t.call(`${ca}/runs/${run}/sight?as=${wrenId}`, t.loren)).body.pings;
      assert.deepEqual(watched.map((p: any) => [p.name, p.gm, p.mine]), [[herName, false, false]], "watching as her, the cellar's");
      assert.deepEqual((await t.call(`${ca}/runs/${run}/sight`, wp)).body.pings.map((p: any) => p.name), [herName], "she doesn't see the GM's on another level");
      const pingWords = ((await t.call(`${ca}/runs/${run}`, t.loren)).body.log as { what: { type: string; name?: string } }[]).filter((e) => e.what.type === "pinged").length;
      assert.equal(pingWords, 3, "hers made as her by the GM, hers, and the GM's");
      await new Promise((r) => setTimeout(r, 3100));
      assert.deepEqual((await t.call(`${ca}/runs/${run}/sight`, wp)).body.pings, [], "gone after 3 seconds");
      await t.call(`${ca}/runs/${run}/commands`, t.loren, { method: "POST", json: { idempotencyKey: "f6b2-end", command: { type: "end-session", summary: "" } } });
      assert.deepEqual([(await t.call(`${ca}/runs/${run}/sight/pings`, t.loren, { method: "POST", json: { at: { x: 30, y: 30 } } })).body.message], ["You can ping when the GM begins the session."]);
      assert.equal((await t.call(`${ca}/my-character/leave`, wp, { method: "POST", json: {} })).status, 200);
      assert.equal(((await t.call(`${ca}/runs/${run}/sight`, t.loren)).body.tokens as unknown[]).length, 3, "gone when she leaves");

      await add(ca, "placements", { at: { x: 40, y: 40 }, creature: guard.id, name: "Guard 3" });
      await t.call(`${ca}/versions`, t.loren, { method: "POST", json: {} });
      const updated = await t.call(`${ca}/runs/${run}/rebase`, t.loren, { method: "POST", json: { to: 2 } });
      assert.equal(updated.status, 200, JSON.stringify(updated.body));
      assert.equal(((await t.call(`${ca}/runs/${run}/tokens`, t.loren)).body as unknown[]).length, 4, "the run's tokens set out again from version 2");
      const log = (await t.call(`${ca}/runs/${run}`, t.loren)).body.log as { what: { type: string; why?: string; count?: number } }[];
      assert.deepEqual(log.filter((e) => e.what.type === "tokens").map((e) => `${e.what.why} ${e.what.count}`).sort(), ["left 3", "made 3", "placed 4", "updated 4"], "F6P9: no token set out on joining; placed by the GM");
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
  test(`F4f ${where}: mud, a fire pit with its effect and sound, and a lever that opens the door, lights the lamp and sets off the pit; a run reads them`, async () => {
    const s = await stores();
    const t = await inn(s.repos);
    try {
      const add = (part: string, fields: Record<string, unknown>) => t.call(`${t.at}/${part}`, t.loren, { method: "POST", json: { fields: { level: t.ground.id, ...fields } } });
      const mud = await add("terrain", { name: "Mud", shape: { kind: "rect", a: { x: 0, y: 0 }, b: { x: 10, y: 10 } }, traits: ["difficult", "slippery"] });
      assert.deepEqual([mud.status, mud.body.fields.traits], [201, ["difficult", "slippery"]], JSON.stringify(mud.body));
      assert.equal((await add("terrain", { shape: { kind: "rect", a: { x: 0, y: 0 }, b: { x: 1, y: 1 } }, traits: ["sticky"] })).status, 400, "an unknown trait is refused");

      const burn = (await t.call(`${t.at}/effects`, t.loren, { method: "POST", json: { fields: {
        name: "Burning", description: "On fire.", duration: { n: 3, unit: "rounds" }, applySaveAttr: "", applySaveDc: 12, applySaveOutcome: "negates", saveAttr: "fortitude", saveDc: 13,
        saveWhen: "end", saveAction: false, endsOnDamage: false, endsOnAttack: false, endsOnTrigger: false, concentration: false, reapply: "refresh", stackLimit: 0,
        rules: [{ when: "hit_by_source", outcome: "add", dice: "1d6", type: "fire" }] } } })).body;
      const crackle = await t.upload("Crackle", "audio/mpeg", "ambient");
      const pit = await add("hazards", { name: "Fire pit", shape: { kind: "circle", at: { x: 20, y: 20 }, radius: 5 }, look: "fire", start: "dormant", damage: "2d6",
        save: { ability: "Dexterity", dc: 13 }, effects: [burn.id], sound: crackle.id, catches: ["enter", "start-turn"] });
      assert.equal(pit.status, 201, JSON.stringify(pit.body));
      assert.deepEqual([pit.body.fields.start, pit.body.fields.effects, pit.body.effectNames, pit.body.fields.sound, pit.body.fields.shown], ["dormant", [burn.id], ["Burning"], crackle.id, "always"]);
      assert.equal((await add("hazards", { shape: { kind: "circle", at: { x: 1, y: 1 }, radius: 1 }, effects: [t.ground.id] })).status, 400, "an effect that isn't one is refused");

      const door = (await add("structures", { kind: "door", a: { x: 30, y: 0 }, b: { x: 35, y: 0 }, name: "Cellar door" })).body;
      const wall = (await add("structures", { kind: "wall", a: { x: 0, y: 40 }, b: { x: 10, y: 40 } })).body;
      const lamp = (await add("lights", { at: { x: 5, y: 5 }, name: "Lamp", on: false })).body;
      const lever = await add("triggers", { name: "Lever", shape: { kind: "thing", at: { x: 2, y: 2 } }, fires: ["interact"], steps: [
        { do: "open-door", target: door.id }, { do: "light-on", target: lamp.id }, { do: "stop", target: null }, { do: "hazard-on", target: pit.body.id },
      ] });
      assert.equal(lever.status, 201, JSON.stringify(lever.body));
      assert.deepEqual(lever.body.fields.steps.map((x: { do: string; target: string | null }) => `${x.do} ${x.target === null ? "-" : x.target === door.id ? "door" : x.target === lamp.id ? "lamp" : "pit"}`),
        ["open-door door", "light-on lamp", "stop -", "hazard-on pit"]);
      assert.deepEqual(lever.body.stepNames, ["Cellar door", "Lamp", "", "Fire pit"]);
      const bad = await add("triggers", { shape: { kind: "thing", at: { x: 2, y: 2 } }, steps: [{ do: "open-door", target: wall.id }] });
      assert.deepEqual([bad.status, bad.body.message], [400, `"Open a door" needs a door of this world's: choose one.`]);
      assert.equal((await add("triggers", { shape: { kind: "line", a: { x: 0, y: 0 }, b: { x: 5, y: 0 } }, fires: ["interact"] })).status, 400, "a tripwire isn't interacted with");

      const reordered = await t.call(`${t.at}/triggers/${lever.body.id}`, t.loren, { method: "PATCH", ifMatch: lever.body.revision, json: { fields: { steps: [{ do: "hazard-on", target: pit.body.id }, { do: "open-door", target: door.id }] } } });
      assert.deepEqual([reordered.status, reordered.body.stepNames], [200, ["Fire pit", "Cellar door"]]);
      const lists = await Promise.all(["terrain", "hazards", "triggers"].map(async (p) => (await t.call(`${t.at}/levels/${t.ground.id}/${p}`, t.loren)).body.length));
      assert.deepEqual(lists, [1, 1, 1]);

      await t.call(`${t.at}/versions`, t.loren, { method: "POST", json: {} });
      const c = (await t.call(`${t.at}/campaigns`, t.loren, { method: "POST", json: { name: "Shadows" } })).body.id as string;
      await t.call(`${t.at}/campaigns/${c}/versions`, t.loren, { method: "POST", json: {} });
      const run = (await t.call(`${t.at}/campaigns/${c}/runs`, t.loren, { method: "POST", json: { name: "Night" } })).body.id as string;
      const seen = await t.call(`${t.at}/campaigns/${c}/runs/${run}/levels/${t.ground.id}/triggers`, t.loren);
      assert.deepEqual([seen.status, seen.body[0]?.stepNames], [200, ["Fire pit", "Cellar door"]]);
      const level = (await t.call(`${t.at}/levels/${t.ground.id}`, t.loren)).body;
      const gone = await t.call(`${t.at}/levels/${t.ground.id}`, t.loren, { method: "DELETE", ifMatch: level.revision });
      assert.deepEqual([gone.status, gone.body.message.startsWith("Ground floor can't be removed yet")], [400, true]);
    } finally {
      await t.app.close();
      await s.drop();
    }
  });
}
