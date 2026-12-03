import type { LevelId, Light, LightId, MapControl, MapNote, MapVfx, MapVfxId } from "@tew/domain";
import type { CampaignScope, WorldScope } from "./scope.ts";

/** A light as play sees it: the world's definition with whether it's switched on in this campaign. */
export type PlacedLight = Light & { on: boolean };
/** What the GM places (the repository gives it its id and a name). */
export type LightFields = Pick<Light, "kind" | "x" | "y" | "radius" | "angle" | "spread" | "flicker">;
/** A VFX as play sees it: the world's definition with whether it's on and how strong it is now, in this campaign. */
export type PlacedVfx = MapVfx & { on: boolean };
/** What the GM places: over the whole map (no rectangle) or in a rectangle. */
export type VfxFields = Pick<MapVfx, "kind" | "x" | "y" | "w" | "h" | "intensity">;

/** Lights on a level (the world's), with whether each is on (the campaign's). */
export interface MapThingsRepository {
  /** In the order they were placed; new ones start on. */
  lights(scope: CampaignScope, levelId: LevelId): PlacedLight[];
  light(scope: CampaignScope, id: LightId): PlacedLight | undefined;
  addLight(scope: WorldScope, levelId: LevelId, l: LightFields): LightId;
  saveLight(scope: WorldScope, id: LightId, l: Pick<Light, "radius" | "flicker">): void;
  renameLight(scope: WorldScope, id: LightId, name: string): void;
  setLightOn(scope: CampaignScope, id: LightId, on: boolean): void;
  removeLight(scope: WorldScope, id: LightId): void;
  /** In the order they were placed; new ones start on. */
  vfx(scope: CampaignScope, levelId: LevelId): PlacedVfx[];
  oneVfx(scope: CampaignScope, id: MapVfxId): PlacedVfx | undefined;
  addVfx(scope: WorldScope, levelId: LevelId, v: VfxFields): MapVfxId;
  moveVfx(scope: WorldScope, id: MapVfxId, x: number, y: number): void;
  renameVfx(scope: WorldScope, id: MapVfxId, name: string): void;
  setVfxState(scope: CampaignScope, id: MapVfxId, state: { on: boolean; intensity: number }): void;
  removeVfx(scope: WorldScope, id: MapVfxId): void;
  /** In the order they were placed; a new note has the usual size. */
  notes(scope: WorldScope, levelId: LevelId): MapNote[];
  addNote(scope: WorldScope, levelId: LevelId, n: Pick<MapNote, "x" | "y" | "text">): number;
  setNoteText(scope: WorldScope, id: number, text: string): void;
  resizeNote(scope: WorldScope, id: number, w: number, h: number): void;
  removeNote(scope: WorldScope, id: number): void;
  /** In the order they were added; a new one has no script. */
  controls(scope: WorldScope, levelId: LevelId): MapControl[];
  control(scope: WorldScope, id: number): MapControl | undefined;
  addControl(scope: WorldScope, levelId: LevelId, c: Pick<MapControl, "edge" | "icon" | "label">): number;
  saveControlScript(scope: WorldScope, id: number, script: string): void;
  removeControl(scope: WorldScope, id: number): void;
}

export interface MapThingsService {
  lights(scope: CampaignScope, levelId: LevelId): PlacedLight[];
  light(scope: CampaignScope, id: LightId): PlacedLight | undefined;
  /** A light reaches at least half a cell. */
  addLight(scope: WorldScope, levelId: LevelId, l: LightFields): LightId;
  saveLight(scope: WorldScope, id: LightId, l: Pick<Light, "radius" | "flicker">): void;
  renameLight(scope: WorldScope, id: LightId, name: string): void;
  setLightOn(scope: CampaignScope, id: LightId, on: boolean): void;
  removeLight(scope: WorldScope, id: LightId): void;
  vfx(scope: CampaignScope, levelId: LevelId): PlacedVfx[];
  oneVfx(scope: CampaignScope, id: MapVfxId): PlacedVfx | undefined;
  /** Intensity 0..1. */
  addVfx(scope: WorldScope, levelId: LevelId, v: VfxFields): MapVfxId;
  /** Only a rectangle moves; one over the whole map stays. */
  moveVfx(scope: CampaignScope, id: MapVfxId, x: number, y: number): void;
  renameVfx(scope: WorldScope, id: MapVfxId, name: string): void;
  setVfxOn(scope: CampaignScope, id: MapVfxId, on: boolean): void;
  /** 0..1. */
  setVfxIntensity(scope: CampaignScope, id: MapVfxId, intensity: number): void;
  removeVfx(scope: WorldScope, id: MapVfxId): void;
  /** In the order they were placed; a new note has the usual size. */
  notes(scope: WorldScope, levelId: LevelId): MapNote[];
  addNote(scope: WorldScope, levelId: LevelId, n: Pick<MapNote, "x" | "y" | "text">): number;
  setNoteText(scope: WorldScope, id: number, text: string): void;
  resizeNote(scope: WorldScope, id: number, w: number, h: number): void;
  removeNote(scope: WorldScope, id: number): void;
  /** In the order they were added; a new one has no script. */
  controls(scope: WorldScope, levelId: LevelId): MapControl[];
  control(scope: WorldScope, id: number): MapControl | undefined;
  addControl(scope: WorldScope, levelId: LevelId, c: Pick<MapControl, "edge" | "icon" | "label">): number;
  saveControlScript(scope: WorldScope, id: number, script: string): void;
  removeControl(scope: WorldScope, id: number): void;
}

const strength = (n: number) => Math.min(1, Math.max(0, n));
const reach = (radius: number) => Math.max(0.5, radius);

export function mapThingsService(repo: MapThingsRepository): MapThingsService {
  return {
    lights: (scope, levelId) => repo.lights(scope, levelId),
    light: (scope, id) => repo.light(scope, id),
    addLight: (scope, levelId, l) => repo.addLight(scope, levelId, { ...l, radius: reach(l.radius) }),
    saveLight: (scope, id, l) => repo.saveLight(scope, id, { ...l, radius: reach(l.radius) }),
    renameLight: (scope, id, name) => repo.renameLight(scope, id, name),
    setLightOn: (scope, id, on) => repo.setLightOn(scope, id, on),
    removeLight: (scope, id) => repo.removeLight(scope, id),
    vfx: (scope, levelId) => repo.vfx(scope, levelId),
    oneVfx: (scope, id) => repo.oneVfx(scope, id),
    addVfx: (scope, levelId, v) => repo.addVfx(scope, levelId, { ...v, intensity: strength(v.intensity) }),
    moveVfx: (scope, id, x, y) => {
      if (repo.oneVfx(scope, id)?.w != null) repo.moveVfx(scope, id, x, y);
    },
    renameVfx: (scope, id, name) => repo.renameVfx(scope, id, name),
    setVfxOn: (scope, id, on) => {
      const v = repo.oneVfx(scope, id);
      if (v) repo.setVfxState(scope, id, { on, intensity: v.intensity });
    },
    setVfxIntensity: (scope, id, intensity) => {
      const v = repo.oneVfx(scope, id);
      if (v) repo.setVfxState(scope, id, { on: v.on, intensity: strength(intensity) });
    },
    removeVfx: (scope, id) => repo.removeVfx(scope, id),
    notes: (scope, levelId) => repo.notes(scope, levelId),
    addNote: (scope, levelId, n) => repo.addNote(scope, levelId, n),
    setNoteText: (scope, id, text) => repo.setNoteText(scope, id, text),
    resizeNote: (scope, id, w, h) => repo.resizeNote(scope, id, w, h),
    removeNote: (scope, id) => repo.removeNote(scope, id),
    controls: (scope, levelId) => repo.controls(scope, levelId),
    control: (scope, id) => repo.control(scope, id),
    addControl: (scope, levelId, c) => repo.addControl(scope, levelId, c),
    saveControlScript: (scope, id, script) => repo.saveControlScript(scope, id, script),
    removeControl: (scope, id) => repo.removeControl(scope, id),
  };
}
