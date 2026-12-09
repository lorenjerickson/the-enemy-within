/**
 * The map things service's SQLite repository (productization Phase 2, M-C): lights, VFX, notes, controls, pings and
 * what rounds leave to draw. A light's or effect's on / off (and an effect's intensity) on the thing is how a run starts;
 * play's is the run's (lib/db/runState.ts).
 */
import type { LevelId, LightId, MapVfxId } from "@tew/domain";
import type { MapFx, MapThingsRepository, Ping, PlacedLight, PlacedVfx } from "@tew/services/mapThings";
import type { MapControl, MapNote } from "@tew/domain";
import { assertSingle, type RunScope } from "@tew/services/scope";
import { knownRun } from "@/lib/db/worldsRepository";
import { db, nameUnnamed } from "@/lib/db/connection";
import { PLAY_RUN, inPlayScope } from "@/lib/db/runState";
import { from, mapPin } from "@/lib/db/versions";

type LightRow = Omit<PlacedLight, "flicker" | "on"> & { flicker: number; on: number };
const asLight = (r: LightRow): PlacedLight => ({ ...r, flicker: r.flicker === 1, on: r.on === 1 });
/** Lights and effects as the scope reads the map (lib/db/versions.ts, mapPin), with play's on / off over them. */
const selectLights = (scope: { worldId: number }) => inPlayScope(scope)
  ? `SELECT t.id, t.level_id AS levelId, t.kind, t.x, t.y, t.radius, t.angle, t.spread, t.flicker, t.name, COALESCE(r.enabled, t.enabled) AS "on"
     FROM ${from("light_sources", mapPin(scope))} t LEFT JOIN run_switches r ON r.kind = 'light' AND r.thing_id = t.id AND r.run_id = ${PLAY_RUN}`
  : `SELECT id, level_id AS levelId, kind, x, y, radius, angle, spread, flicker, name, enabled AS "on" FROM ${from("light_sources", mapPin(scope))} AS t`;
type VfxRow = Omit<PlacedVfx, "on"> & { on: number };
const asVfx = (r: VfxRow): PlacedVfx => ({ ...r, on: r.on === 1 });
const selectVfx = (scope: { worldId: number }) => inPlayScope(scope)
  ? `SELECT t.id, t.level_id AS levelId, t.kind, t.x, t.y, t.w, t.h, COALESCE(r.intensity, t.intensity) AS intensity, t.name, COALESCE(r.enabled, t.enabled) AS "on"
     FROM ${from("map_vfx", mapPin(scope))} t LEFT JOIN run_switches r ON r.kind = 'vfx' AND r.thing_id = t.id AND r.run_id = ${PLAY_RUN}`
  : `SELECT id, level_id AS levelId, kind, x, y, w, h, intensity, name, enabled AS "on" FROM ${from("map_vfx", mapPin(scope))} AS t`;
const switchIn = (kind: "light" | "vfx", id: number, on: boolean, intensity: number | null) => db.prepare(
  "INSERT INTO run_switches (run_id, kind, thing_id, enabled, intensity) VALUES (?, ?, ?, ?, ?) ON CONFLICT (run_id, kind, thing_id) DO UPDATE SET enabled = excluded.enabled, intensity = excluded.intensity",
).run(PLAY_RUN, kind, id, on ? 1 : 0, intensity);
const selectControls = (scope: { worldId: number }) => `SELECT id, level_id AS levelId, edge, icon, label, script FROM ${from("map_controls", mapPin(scope))} AS c`;
/** Play's run (P5b-7d-3b): pings and map effects are a run's. */
const runOf = (scope: unknown): number => { const s = scope as RunScope; knownRun(s); return s.runId; };
const run = (scope: { worldId: number }, sql: string, ...args: unknown[]) => {
  assertSingle(scope as never);
  return db.prepare(sql).run(...args);
};

export const sqliteMapThings: MapThingsRepository = {
  lights(scope, levelId) { assertSingle(scope); return db.prepare<[number], LightRow>(`${selectLights(scope)} WHERE level_id = ? ORDER BY id`).all(levelId).map(asLight); },
  light(scope, id) { assertSingle(scope); const r = db.prepare<[number], LightRow>(`${selectLights(scope)} WHERE id = ?`).get(id); return r ? asLight(r) : undefined; },
  addLight(scope, levelId, l) {
    const id = run(scope, "INSERT INTO light_sources (level_id, kind, x, y, radius, angle, spread, flicker) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      levelId, l.kind, l.x, l.y, l.radius, l.angle, l.spread, l.flicker ? 1 : 0).lastInsertRowid;
    nameUnnamed();
    return Number(id) as LightId;
  },
  saveLight(scope, id, l) { run(scope, "UPDATE light_sources SET radius = ?, flicker = ? WHERE id = ?", l.radius, l.flicker ? 1 : 0, id); },
  renameLight(scope, id, name) { run(scope, "UPDATE light_sources SET name = ? WHERE id = ?", name.trim(), id); nameUnnamed(); },
  setLightOn(scope, id, on) { if (inPlayScope(scope)) { assertSingle(scope); switchIn("light", id, on, null); } else run(scope, "UPDATE light_sources SET enabled = ? WHERE id = ?", on ? 1 : 0, id); },
  removeLight(scope, id) { run(scope, "DELETE FROM light_sources WHERE id = ?", id); },

  vfx(scope, levelId) { assertSingle(scope); return db.prepare<[number], VfxRow>(`${selectVfx(scope)} WHERE level_id = ? ORDER BY id`).all(levelId).map(asVfx); },
  oneVfx(scope, id) { assertSingle(scope); const r = db.prepare<[number], VfxRow>(`${selectVfx(scope)} WHERE id = ?`).get(id); return r ? asVfx(r) : undefined; },
  addVfx(scope, levelId, v) {
    const id = run(scope, "INSERT INTO map_vfx (level_id, kind, x, y, w, h, intensity) VALUES (?, ?, ?, ?, ?, ?, ?)", levelId, v.kind, v.x, v.y, v.w, v.h, v.intensity).lastInsertRowid;
    nameUnnamed();
    return Number(id) as MapVfxId;
  },
  moveVfx(scope, id, x, y) { run(scope, "UPDATE map_vfx SET x = ?, y = ? WHERE id = ?", x, y, id); },
  renameVfx(scope, id, name) { run(scope, "UPDATE map_vfx SET name = ? WHERE id = ?", name.trim(), id); nameUnnamed(); },
  setVfxState(scope, id, s) { if (inPlayScope(scope)) { assertSingle(scope); switchIn("vfx", id, s.on, s.intensity); } else run(scope, "UPDATE map_vfx SET enabled = ?, intensity = ? WHERE id = ?", s.on ? 1 : 0, s.intensity, id); },
  removeVfx(scope, id) { run(scope, "DELETE FROM map_vfx WHERE id = ?", id); },

  notes(scope, levelId) { assertSingle(scope); return db.prepare<[number], MapNote>(`SELECT id, level_id AS levelId, x, y, w, h, text FROM ${from("map_notes", mapPin(scope))} AS n WHERE level_id = ? ORDER BY id`).all(levelId); },
  addNote(scope, levelId, n) { return Number(run(scope, "INSERT INTO map_notes (level_id, x, y, text) VALUES (?, ?, ?, ?)", levelId, n.x, n.y, n.text).lastInsertRowid); },
  setNoteText(scope, id, text) { run(scope, "UPDATE map_notes SET text = ? WHERE id = ?", text, id); },
  resizeNote(scope, id, w, h) { run(scope, "UPDATE map_notes SET w = ?, h = ? WHERE id = ?", w, h, id); },
  removeNote(scope, id) { run(scope, "DELETE FROM map_notes WHERE id = ?", id); },

  controls(scope, levelId) { assertSingle(scope); return db.prepare<[number], MapControl>(`${selectControls(scope)} WHERE level_id = ? ORDER BY id`).all(levelId); },
  control(scope, id) { assertSingle(scope); return db.prepare<[number], MapControl>(`${selectControls(scope)} WHERE id = ?`).get(id); },
  addControl(scope, levelId, c) { return Number(run(scope, "INSERT INTO map_controls (level_id, edge, icon, label) VALUES (?, ?, ?, ?)", levelId, c.edge, c.icon, c.label).lastInsertRowid); },
  saveControlScript(scope, id, script) { run(scope, "UPDATE map_controls SET script = ? WHERE id = ?", script, id); },
  removeControl(scope, id) { run(scope, "DELETE FROM map_controls WHERE id = ?", id); },

  addPing(scope, levelId, p, at) { run(scope, "INSERT INTO run_pings (run_id, level_id, x, y, user_id, name, gm, created) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", runOf(scope), levelId, p.x, p.y, p.userId, p.name, p.gm ? 1 : 0, at); },
  pings(scope, levelId, afterId, since) {
    assertSingle(scope);
    return db.prepare<[number, number, number, number], Omit<Ping, "gm"> & { gm: number }>(
      "SELECT id, x, y, user_id AS userId, name, gm FROM run_pings WHERE level_id = ? AND id > ? AND created > ? AND run_id = ? ORDER BY id"
    ).all(levelId, afterId, since, runOf(scope)).map((p) => ({ ...p, gm: p.gm === 1 }));
  },
  forgetPings(scope, before) { run(scope, "DELETE FROM run_pings WHERE created < ? AND run_id = ?", before, runOf(scope)); },
  addMapFx(scope, levelId, starts, fx) { run(scope, "INSERT INTO run_map_fx (run_id, level_id, starts, fx) VALUES (?, ?, ?, ?)", runOf(scope), levelId, starts, JSON.stringify(fx)); },
  mapFx(scope, levelId, afterId, since) {
    assertSingle(scope);
    return db.prepare<[number, number, number, number], Omit<MapFx, "fx"> & { fx: string }>("SELECT id, starts, fx FROM run_map_fx WHERE level_id = ? AND id > ? AND starts > ? AND run_id = ? ORDER BY id")
      .all(levelId, afterId, since, runOf(scope)).map((r) => ({ ...r, fx: JSON.parse(r.fx) }));
  },
  forgetMapFx(scope, before) { run(scope, "DELETE FROM run_map_fx WHERE starts < ? AND run_id = ?", before, runOf(scope)); },
};
