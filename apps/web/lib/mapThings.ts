/**
 * Lights, VFX, notes, controls and pings for the app (productization Phase 2, M-C): the shapes pages and play pass
 * about, with plain ids, and play's thin wrappers over services.mapThings (server code only: they reach the database;
 * client components import the types alone).
 */
import type { LevelId, LightId, MapVfxId } from "@tew/domain";
import type { Fx } from "@tew/engine/fx";
import type { LightKind, ControlEdge } from "@/lib/maps";
import { liveNews } from "@/lib/playChanged";
import { currentScope, services } from "@/lib/services";
import type { VfxKind } from "@/lib/vfxDraw";

export interface LightSource {
  id: number;
  kind: LightKind;
  x: number; // grid units; cell centre = col + 0.5
  y: number;
  radius: number; // cells
  angle: number; // degrees, directional only
  spread: number; // degrees, directional only
  flicker: boolean;
  name: string;
  on: boolean; // switched on
}

/** A GM-only sticky note on the map. */
export interface MapNote {
  id: number;
  x: number;
  y: number;
  w: number; // width in grid cells
  h: number; // minimum height in grid cells (taller if the text needs it)
  text: string;
}

/** A GM button floating along an edge of the scene. */
export interface MapControl {
  id: number;
  edge: ControlEdge;
  icon: string; // react-icons Game Icons component name, e.g. "GiDoorway"
  label: string; // shown as a tooltip
  script: string; // game script run on click (docs/scripting.md)
}

/** An animated effect on a level. With no area it covers the whole map; otherwise the w × h cells from (x, y). */
export interface MapVfx {
  id: number;
  kind: VfxKind;
  x: number | null;
  y: number | null;
  w: number | null;
  h: number | null;
  intensity: number; // 0..1
  name: string;
  on: boolean; // switched on
}

export interface Ping { id: number; x: number; y: number; userId: number; name: string; gm: boolean }

const things = () => services.mapThings;
export const listLights = (levelId: number): LightSource[] => things().lights(currentScope(), levelId as LevelId);
export const listVfx = (levelId: number): MapVfx[] => things().vfx(currentScope(), levelId as LevelId);
/** What scripts can change on a light. */
export function updateLight(id: number, l: { radius: number; flicker: boolean; on: boolean }): void {
  things().saveLight(currentScope(), id as LightId, { radius: l.radius, flicker: l.flicker });
  things().setLightOn(currentScope(), id as LightId, l.on);
}
/** What scripts can change on a VFX. */
export function updateVfx(id: number, e: { intensity: number; on: boolean }): void {
  things().setVfxIntensity(currentScope(), id as MapVfxId, e.intensity);
  things().setVfxOn(currentScope(), id as MapVfxId, e.on);
}
/** Switches a light or a VFX on or off (a trigger's outcome). */
export function setMapThingOn(table: "light_sources" | "map_vfx", id: number, on: boolean): void {
  if (table === "light_sources") things().setLightOn(currentScope(), id as LightId, on);
  else things().setVfxOn(currentScope(), id as MapVfxId, on);
}
export const addMapFx = (levelId: number, starts: number, fx: Fx) => { const id = things().addMapFx(currentScope(), levelId as LevelId, starts, fx); liveNews("fx", levelId); return id; };
export const listMapFx = (levelId: number, afterId: number) => things().mapFxSince(currentScope(), levelId as LevelId, afterId);
export const addPing = (levelId: number, x: number, y: number, user: { id: number; name: string; gm: boolean }) => {
  things().ping(currentScope(), levelId as LevelId, { x, y, userId: user.id, name: user.name, gm: user.gm });
  liveNews("ping", levelId);
};
export const listPings = (levelId: number, afterId: number): Ping[] => things().pingsSince(currentScope(), levelId as LevelId, afterId);
