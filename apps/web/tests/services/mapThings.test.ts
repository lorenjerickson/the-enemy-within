import { test } from "node:test";
import assert from "node:assert/strict";
import type { LevelId, LightId, MapControl, MapNote, MapVfxId } from "@tew/domain";
import { mapThingsService, type MapFx, type MapThingsRepository, type Ping, type PlacedLight, type PlacedVfx } from "@tew/services/mapThings";
import { SINGLE } from "@tew/services/scope";
import { level } from "../db/seed";
import { sqliteMapThings } from "@/lib/db/mapThingsRepository";


test("a light reaches at least half a cell", () => {
  const things = mapThingsService(sqliteMapThings);
  const at = level() as LevelId;
  const a = things.addLight(SINGLE, at, { kind: "point", x: 0, y: 0, radius: 0.1, angle: 0, spread: 360, flicker: false });
  assert.equal(things.light(SINGLE, a)?.radius, 0.5);
  things.saveLight(SINGLE, a, { radius: -2, flicker: true });
  assert.equal(things.light(SINGLE, a)?.radius, 0.5);
});

test("a VFX's intensity is 0..1; one over the whole map doesn't move; switching keeps its intensity", () => {
  const things = mapThingsService(sqliteMapThings);
  const at = level() as LevelId;
  const rain = things.addVfx(SINGLE, at, { kind: "rain", x: null, y: null, w: null, h: null, intensity: 3 });
  assert.equal(things.oneVfx(SINGLE, rain)?.intensity, 1);
  things.moveVfx(SINGLE, rain, 4, 4);
  assert.equal(things.oneVfx(SINGLE, rain)?.x, null);
  things.setVfxIntensity(SINGLE, rain, -1);
  things.setVfxOn(SINGLE, rain, false);
  assert.deepEqual(((v) => [v?.intensity, v?.on])(things.oneVfx(SINGLE, rain)), [0, false]);
  const fog = things.addVfx(SINGLE, at, { kind: "fog", x: 0, y: 0, w: 2, h: 2, intensity: 0.5 });
  things.moveVfx(SINGLE, fog, 4, 5);
  assert.deepEqual(((v) => [v?.x, v?.y])(things.oneVfx(SINGLE, fog)), [4, 5]);
});

test("a ping shows for a few seconds; pings and things to draw are kept a minute", () => {
  let clock = 100_000;
  const repo = sqliteMapThings, things = mapThingsService(repo, () => clock);
  const at = level() as LevelId;
  things.ping(SINGLE, at, { x: 1, y: 1, userId: 1, name: "GM", gm: true });
  assert.equal(things.pingsSince(SINGLE, at, 0).length, 1);
  clock += 5000;
  assert.equal(things.pingsSince(SINGLE, at, 0).length, 0, "gone after a few seconds");
  assert.equal(repo.pings(SINGLE, at, 0, 0).length, 1, "still kept");
  clock += 60_000;
  things.ping(SINGLE, at, { x: 2, y: 2, userId: 1, name: "GM", gm: true });
  assert.deepEqual(repo.pings(SINGLE, at, 0, 0).map((p) => p.x), [2], "a minute on, the old one is cleared");
  things.addMapFx(SINGLE, at, clock, { kind: "area" } as never);
  assert.equal(things.mapFxSince(SINGLE, at, 0).length, 1);
  clock += 61_000;
  assert.equal(things.mapFxSince(SINGLE, at, 0).length, 0);
});
