// Setting up maps in tests (productization Phase 2, M-E6b): the setup names tests used, over the services (the storage
// modules they once came from are gone). Defaults as a newly placed trigger has them.
import type { LevelId, LightId, MapVfxId, StructureId, TriggerId } from "@tew/domain";
import type { LightFields, VfxFields } from "@tew/services/mapThings";
import type { StructureFields } from "@tew/services/structures";
import type { TriggerSettings } from "@tew/services/triggers";
import type { TrapArea } from "@/lib/traps";
import { currentScope, services } from "@/lib/services";

export { getDoor, listStructures, setDoorLocked } from "@/lib/structures";
export { listLights } from "@/lib/mapThings";
export { listMapTriggers } from "@/lib/mapTriggers";

const s = () => currentScope();
export const addStructure = (levelId: number, f: StructureFields) => services.structures.addStructure(s(), levelId as LevelId, f);
export const splitStructure = (id: number, at: { x: number; y: number }) => services.structures.splitStructure(s(), id as StructureId, at);
export const setStructureEnds = (id: number, e: { x1: number; y1: number; x2: number; y2: number }) => services.structures.setEnds(s(), id as StructureId, e);
export const deleteLevelStructures = (levelId: number) => services.structures.removeLevelStructures(s(), levelId as LevelId);
export const addLight = (levelId: number, l: LightFields): LightId => services.mapThings.addLight(s(), levelId as LevelId, l);
export const addVfx = (levelId: number, v: VfxFields): MapVfxId => services.mapThings.addVfx(s(), levelId as LevelId, v);
export const addMapTrigger = (levelId: number, area: TrapArea, name?: string): number => services.triggers.addTrigger(s(), levelId as LevelId, area, name);
export const getMapTrigger = (id: number) => services.triggers.trigger(s(), id as TriggerId);
export const saveMapTrigger = (id: number, t: Omit<TriggerSettings, "interact" | "visibility" | "findDc"> & Partial<TriggerSettings>) =>
  services.triggers.saveTrigger(s(), id as TriggerId, { interact: false, visibility: "gm", findDc: 14, ...t });
export const markMapTriggerSprung = (id: number, tokenId: number) => services.triggers.markFired(s(), id as TriggerId, tokenId);
export const resetMapTrigger = (id: number) => services.triggers.rearm(s(), id as TriggerId);
export const deleteMapTrigger = (id: number) => services.triggers.removeTrigger(s(), id as TriggerId);
