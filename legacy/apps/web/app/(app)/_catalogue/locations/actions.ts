"use server";

import { actionBase, actionScope, revalidateRun, revalidateWorld } from "@/lib/where";
import type { AssetId, DiscoveryId, LevelId, LightId, LocationId, MapVfxId, StructureId, TriggerId } from "@tew/domain";
import { redirect } from "next/navigation";
import { syncAurasOn } from "@/lib/auraSync";
import { requireGm } from "@/lib/auth";
import { addSecret, deleteSecret, setSecretRevealed } from "@/lib/db/story";
import { getPartyPlacement, addTokenWalk, getTokenMover } from "@/lib/db/tokens";
import { placeCharacterToken, getTokenLevel, addCreatureToken, deleteToken, moveToken, listTokens } from "@/lib/tokens";
import { setPositionalLoop, movePositionalSound, setSoundVolume, addPositionalSound, deletePositionalSound, setPositionalRadius, addAmbientClip, addAmbientSound, deleteAmbientClip, deleteAmbientSound, setClipMode, getAssetIdByUrl, setLevelAmbient } from "@/lib/db/media";
import { getCharacter } from "@/lib/characters";
import { getEncounter } from "@/lib/db/encounters";
import { walkWithFollowers } from "@/app/(play)/play/walk";
import { speedFps } from "@/lib/creatureChanges";
import { revealAfterStep } from "@/app/(play)/play/hiding";
import { audioFromForm, imageFromForm } from "@/lib/images";

import { AREA_FIRES, NO_SAVE_DC, UNTIL_REMOVED, areaFromDrawn, inArea } from "@/lib/aoe";
import { addLastingArea, getLastingArea, igniteAreas, removeLastingArea, setLastingAreaOff, spreadFire, updateLastingArea } from "@/lib/levelHazards";
import { currentScope, services } from "@/lib/services";
import { assertEditable } from "@/lib/db/campaignRows";
import { authoring, inPlayScope } from "@/lib/db/runState";
import type { LevelSettings } from "@tew/services/maps";

/** The maps service with this file's plain ids (from forms and the map) taken as the domain's. */

/**
 * From the Campaign area, a world location (and its map: levels, walls, lights, sounds…) is read-only (P5b-6b); the
 * World area edits only the world's. In a run (play) the GM's edits still go to the world's map until a run has its own
 * copy (P5b-7). Every map action names its location first, so this is the one check.
 */
async function guardLocation(locationId: number): Promise<void> {
  const base = await actionBase();
  if (base.includes("/run/")) return;
  const m = /\/campaign\/(\d+)$/.exec(base);
  assertEditable("locations", locationId, m ? Number(m[1]) : undefined);
}


/**
 * Where a map's state goes (P5b-7b-2): from a run's pages, play's (Run 1's state); from the World area's map editor,
 * the map's own, how runs start (lib/db/runState.ts). Firing and fire spreading are always play.
 */
async function stateScope() {
  return (await actionBase()).includes("/run/") ? currentScope() : authoring((await actionScope()).worldId);
}

const setLevel = <K extends keyof LevelSettings>(levelId: number, key: K, value: LevelSettings[K]) => services.maps.saveLevelSettings(currentScope(), levelId as LevelId, { [key]: value });
const isGridless = (levelId: number) => services.maps.isGridless(authoring(currentScope().worldId), levelId as LevelId); // the level as it is now
const structures = services.structures;
const things = services.mapThings;
const triggers = services.triggers;
const isPortrait = (levelId: number) => services.maps.isPortrait(authoring(currentScope().worldId), levelId as LevelId);
import { catchInArea } from "@/app/(play)/play/areas";

import { ATTRIBUTES } from "@/lib/attributes";
import { DAMAGE_TYPES } from "@/lib/actions";
import { isDiceFormula } from "@/lib/itemTypes";
import { TRAP_OFTEN, TRAP_WHO, type TrapArea } from "@/lib/traps";
import type { TriggerOutcome } from "@/lib/triggers";
import { CLIP_MODES, CONTROL_EDGES, type ControlEdge, type ClipMode, LIGHT_KINDS, type LightKind, EDGES, MAP_LAYERS, PERSPECTIVES, STRUCTURE_KINDS, TEMPLATE_KINDS, type StructureKind, type MapLayer, type Padding, type Perspective, type TemplateColors } from "@/lib/maps";
import { checkScript } from "@/lib/script";
import { VFX_KINDS, type VfxKind } from "@/lib/vfxDraw";
import { landingRow, snapHeight } from "@/lib/gravity";
import { revealAndRun, tryGameScript, type ScriptResult } from "@/lib/game";
import { cleanAnswers, type ScriptAnswers } from "@/lib/scriptPrompt";
import { TRAITS, rearm, type Hazard } from "@/lib/hazards";
import { tunableCopy, retune } from "@/lib/effectCopy";
import type { Effect } from "@tew/engine/effects";
import type { EffectId } from "@tew/domain";
import type { CreatureId, TokenId } from "@tew/domain";
import { liveNews, playChanged } from "@/lib/playChanged";

const paddingFromForm = (formData: FormData) =>
  Object.fromEntries(EDGES.map((e) => [e, Math.max(0, Math.round(Number(formData.get(`pad_${e}`)) || 0))])) as Padding;

export async function submitLocation(id: number | null, formData: FormData) {
  await requireGm();
  const text = (k: string) => String(formData.get(k) ?? "").trim();
  const parentId = Number(formData.get("parentId")) || null;
  services.maps.saveLocation(await actionScope(), id as LocationId | null, { parentId: parentId as LocationId | null, name: text("name"), description: text("description") }); // checks the parent
  // A new location goes back to the list; editing one stays put (its Save button is in the page header).
  if (id === null) redirect(`${await actionBase()}/locations`);
  revalidateWorld();
  revalidateWorld();
}

export async function toggleLayer(locationId: number, levelId: number, layer: MapLayer, visible: boolean) {
  await guardLocation(locationId);
  await requireGm();
  if (!MAP_LAYERS.includes(layer)) throw new Error("Invalid layer");
  services.maps.setLayerHidden(currentScope(), levelId as LevelId, layer, !visible);
  revalidateWorld();
}

/** Adds a named level above or below the current one. */
export async function submitLevel(locationId: number, currentLevelId: number, formData: FormData) {
  await guardLocation(locationId);
  await requireGm();
  const where = formData.get("where") === "below" ? "below" : "above";
  const name = String(formData.get("name") ?? "").trim() || "New level";
  const id = services.maps.addLevel(currentScope(), locationId as LocationId, name, { levelId: currentLevelId as LevelId, where });
  redirect(`${await actionBase()}/locations/${locationId}?level=${id}`);
}

export async function deleteLevel(locationId: number, levelId: number) {
  await guardLocation(locationId);
  await requireGm();
  if (services.maps.levels(currentScope(), locationId as LocationId).length <= 1) throw new Error("A map needs at least one level");
  services.maps.removeLevel(currentScope(), levelId as LevelId);
  redirect(`${await actionBase()}/locations/${locationId}`);
}

export async function submitBackground(locationId: number, levelId: number, formData: FormData) {
  await guardLocation(locationId);
  await requireGm();
  const mode = formData.get("mode") === "texture" ? "texture" : "color";
  const color = String(formData.get("color") ?? "");
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error("Invalid colour");
  setLevel(levelId, "background", {
    mode,
    color,
    image: await imageFromForm(formData, "background"),
    fit: formData.get("fit") === "tile" ? "tile" : "fill",
    padding: paddingFromForm(formData),
  });
  revalidateWorld();
}

export async function submitMapImage(locationId: number, levelId: number, formData: FormData) {
  await guardLocation(locationId);
  await requireGm();
  const perspective = String(formData.get("perspective")) as Perspective;
  if (!PERSPECTIVES.includes(perspective)) throw new Error("Invalid perspective");
  setLevel(levelId, "mapImage", { image: await imageFromForm(formData, "map"), perspective });
  revalidateWorld();
}

export async function submitGrid(locationId: number, levelId: number, formData: FormData) {
  await guardLocation(locationId);
  await requireGm();
  const color = String(formData.get("color") ?? "");
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw new Error("Invalid colour");
  setLevel(levelId, "grid", {
    size: Math.max(5, Math.round(Number(formData.get("size")) || 50)),
    color,
    offsetX: Math.round(Number(formData.get("offsetX")) || 0),
    offsetY: Math.round(Number(formData.get("offsetY")) || 0),
    gridless: formData.get("gridless") === "on",
  });
  revalidateWorld();
}

export async function submitTemplateColors(locationId: number, levelId: number, formData: FormData) {
  await guardLocation(locationId);
  await requireGm();
  const colors = Object.fromEntries(TEMPLATE_KINDS.map((k) => [k, String(formData.get(k) ?? "")])) as TemplateColors;
  if (!Object.values(colors).every((c) => /^#[0-9a-f]{6}$/i.test(c))) throw new Error("Invalid colour");
  setLevel(levelId, "templateColors", colors);
  revalidateWorld();
}

/** Uploads an image into the asset library as a tile. */
export async function uploadTileAsset(locationId: number, formData: FormData) {
  await guardLocation(locationId);
  await requireGm();
  const url = await imageFromForm(formData, "tile", String(formData.get("name") ?? "").trim());
  if (!url) throw new Error("Choose an image to upload");
  revalidateWorld();
}

/** Adds the tile from the ImagePicker fields (upload, or an already generated image) and returns its asset id. */
export async function addTileAsset(locationId: number, formData: FormData): Promise<number | null> {
  await guardLocation(locationId);
  await requireGm();
  const url = await imageFromForm(formData, "tile", String(formData.get("name") ?? "").trim());
  revalidateWorld();
  return url ? getAssetIdByUrl(url) ?? null : null;
}

/** Places an asset over a rectangle of grid cells on a level. */
export async function placeTile(
  locationId: number,
  levelId: number,
  tile: { assetId: number; col: number; row: number; cols: number; rows: number }
) {
  await guardLocation(locationId);
  await requireGm();
  const int = (n: number) => Math.round(Number(n));
  // Whole cells, or anywhere and any size (to 1/20 of a unit) on gridless maps.
  const gridless = isGridless(levelId);
  const at = gridless ? (n: number) => snapHeight(Number(n)) : int;
  const min = gridless ? 0.25 : 1;
  structures.addTile(currentScope(), levelId as LevelId, {
    assetId: int(tile.assetId) as AssetId,
    col: at(tile.col),
    row: at(tile.row),
    cols: Math.max(min, at(tile.cols)),
    rows: Math.max(min, at(tile.rows)),
  });
  revalidateWorld();
}

export async function moveTileTo(locationId: number, tileId: number, col: number, row: number) {
  await guardLocation(locationId);
  await requireGm();
  const levelId = structures.tile(currentScope(), tileId)?.levelId;
  const at = levelId !== undefined && isGridless(levelId) ? (n: number) => snapHeight(Number(n)) : (n: number) => Math.round(Number(n));
  structures.moveTile(currentScope(), tileId, at(col), at(row));
  revalidateWorld();
}

export async function removeTile(locationId: number, tileId: number) {
  await guardLocation(locationId);
  await requireGm();
  structures.removeTile(currentScope(), tileId);
  revalidateWorld();
}

export async function placeStructure(
  locationId: number,
  levelId: number,
  piece: { kind: StructureKind; x1: number; y1: number; x2: number; y2: number; targetLevelId: number | null }
) {
  await guardLocation(locationId);
  await requireGm();
  if (!STRUCTURE_KINDS.includes(piece.kind)) throw new Error("Invalid structure kind");
  const levels = services.maps.levels(currentScope(), locationId as LocationId);
  if (piece.kind === "staircase" && !levels.some((l) => l.id === piece.targetLevelId && l.id !== levelId)) {
    throw new Error("A staircase needs another level to lead to");
  }
  // Level links sit in a cell (anywhere on gridless maps); lines may be off the grid (irregular maps), to 1/20 of a cell.
  const at = piece.kind === "staircase" && !isGridless(levelId) ? (n: number) => Math.round(Number(n)) : (n: number) => snapHeight(Number(n));
  structures.addStructure(currentScope(), levelId as LevelId, {
    kind: piece.kind,
    x1: at(piece.x1),
    y1: at(piece.y1),
    x2: at(piece.x2),
    y2: at(piece.y2),
    targetLevelId: piece.kind === "staircase" ? (piece.targetLevelId as LevelId) : null,
  });
  revalidateWorld();
}

export async function removeStructure(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  structures.removeStructure(currentScope(), id as StructureId);
  revalidateWorld();
}

/** A line's new ends (to 1/20 of a cell), e.g. a wall stretched along itself. */
export async function moveStructureEnds(locationId: number, id: number, e: { x1: number; y1: number; x2: number; y2: number }) {
  await guardLocation(locationId);
  await requireGm();
  const ends = { x1: snapHeight(Number(e.x1)), y1: snapHeight(Number(e.y1)), x2: snapHeight(Number(e.x2)), y2: snapHeight(Number(e.y2)) };
  if (Object.values(ends).some((v) => !Number.isFinite(v)) || (ends.x1 === ends.x2 && ends.y1 === ends.y2)) throw new Error("A line needs two different ends");
  structures.setEnds(currentScope(), id as StructureId, ends);
  revalidateWorld();
}

/** Breaks a line in two at a point on it (to 1/20 of a cell). */
export async function breakStructure(locationId: number, id: number, at: { x: number; y: number }) {
  await guardLocation(locationId);
  await requireGm();
  structures.splitStructure(currentScope(), id as StructureId, { x: snapHeight(Number(at.x)), y: snapHeight(Number(at.y)) });
  revalidateWorld();
}

export async function removeAllStructures(locationId: number, levelId: number) {
  await guardLocation(locationId);
  await requireGm();
  structures.removeLevelStructures(currentScope(), levelId as LevelId);
  revalidateWorld();
}

/** Portrait maps: how many grid cells tall a 1.8 m figure stands (sizes side-on tokens to the art). */
export async function changeFigureHeight(locationId: number, levelId: number, cells: number) {
  await guardLocation(locationId);
  await requireGm();
  if (!Number.isFinite(cells)) throw new Error("Invalid figure height");
  setLevel(levelId, "figureHeight", cells);
  revalidateWorld();
}

/** GM's placement of a character's token (moving it here if it's already on a map). */
export async function placeCharacterTokenAt(locationId: number, levelId: number, characterId: number, col: number, row: number) {
  await guardLocation(locationId);
  await requireGm();
  const at = await stateScope();
  if (!inPlayScope(at)) throw new Error("The world's maps place creatures; a campaign places its characters");
  if (!getCharacter(characterId)) throw new Error("Unknown character");
  placeCharacterToken(levelId, characterId, across(levelId, col), settle(levelId, across(levelId, col), row));
  revalidateWorld();
}

/** GM's initial placement of a creature token in a grid cell. */
export async function placeCreatureToken(locationId: number, levelId: number, creatureId: number, col: number, row: number) {
  await guardLocation(locationId);
  await requireGm();
  if (!services.creatures.creature(currentScope(), creatureId as CreatureId)) throw new Error("Unknown creature");
  const at = await stateScope(); // play: a token in the run; the editor: a placement, where runs start (P5b-7d-3a)
  if (!inPlayScope(at)) services.tokens.placeCreature(at, levelId as LevelId, creatureId as CreatureId, across(levelId, col), settle(levelId, across(levelId, col), row));
  else addCreatureToken(levelId, creatureId, across(levelId, col), settle(levelId, across(levelId, col), row));
  revalidateWorld();
}

export async function removeToken(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  const at = await stateScope();
  if (!inPlayScope(at)) services.tokens.remove(at, id as TokenId);
  else deleteToken(id);
  revalidateWorld();
}

export async function moveTokenTo(locationId: number, id: number, col: number, row: number) {
  await guardLocation(locationId);
  await requireGm();
  const at = await stateScope();
  if (!inPlayScope(at)) { // the editor: a placement
    const p = services.tokens.token(at, id as TokenId);
    if (p) services.tokens.move(at, id as TokenId, across(p.levelId, col), settle(p.levelId, across(p.levelId, col), row));
    revalidateWorld();
    return;
  }
  const levelId = getTokenLevel(id);
  if (levelId === undefined) return;
  const was = listTokens(levelId).find((t) => t.id === id);
  moveToken(id, across(levelId, col), settle(levelId, across(levelId, col), row));
  syncAurasOn(levelId); // moved into (or out of) an aura
  if (!getEncounter(levelId)) revealAfterStep(levelId, id); // out of encounters: hidden ones given away (rounds work it out themselves)
  const now = listTokens(levelId).find((t) => t.id === id);
  // Out of encounters: those following / pursuing / evading it move alongside, as if it had walked there at its walking speed (every map plays their walks).
  if (was && now) for (const w of walkWithFollowers(levelId, id, [], speedFps(id, getTokenMover(id)?.movement ?? "{}") || 5, [{ x: was.col, y: was.row }, { x: now.col, y: now.row }]).walks) if (w.tokenId !== id) addTokenWalk(levelId, w.tokenId, w.route, 0, 5, w.times);
  liveNews("walk", levelId); // followers' walks, if any
  playChanged();
  revalidateWorld();
}

/** A token's column: a whole cell, or anywhere (to 1/20) on gridless maps. */
function across(levelId: number, col: number): number {
  return isGridless(levelId) ? snapHeight(Number(col)) : Math.round(Number(col));
}

/**
 * Where the GM's placed token comes to rest: on portrait maps it drops to the floor below (no fall damage),
 * at any height; elsewhere it sits in a whole cell, or anywhere on gridless maps.
 */
function settle(levelId: number, col: number, row: number): number {
  if (isPortrait(levelId)) return landingRow(structures.structures(currentScope(), levelId as LevelId), col, snapHeight(Number(row)));
  return isGridless(levelId) ? snapHeight(Number(row)) : Math.round(row);
}

export async function submitAmbientSound(locationId: number, levelId: number, formData: FormData) {
  await guardLocation(locationId);
  await requireGm();
  addAmbientSound(levelId, String(formData.get("name") ?? "").trim() || "Ambient sound");
  revalidateWorld();
}

export async function removeAmbientSound(locationId: number, soundId: number) {
  await guardLocation(locationId);
  await requireGm();
  deleteAmbientSound(soundId);
  revalidateWorld();
}

/** Uploads an audio file into the media library (audio · ambient). */
export async function uploadAudioAsset(locationId: number, formData: FormData) {
  await guardLocation(locationId);
  await requireGm();
  const url = await audioFromForm(formData, String(formData.get("name") ?? "").trim());
  if (!url) throw new Error("Choose an audio file to upload");
  revalidateWorld();
}

/** Adds an audio asset from the media library to a sound's playlist. */
export async function addClipToSound(locationId: number, soundId: number, assetId: number, mode: ClipMode) {
  await guardLocation(locationId);
  await requireGm();
  if (!CLIP_MODES.includes(mode)) throw new Error("Invalid clip mode");
  addAmbientClip(soundId, assetId, mode);
  revalidateWorld();
}

export async function changeClipMode(locationId: number, clipId: number, mode: ClipMode) {
  await guardLocation(locationId);
  await requireGm();
  if (!CLIP_MODES.includes(mode)) throw new Error("Invalid clip mode");
  setClipMode(clipId, mode);
  revalidateWorld();
}

export async function removeAmbientClip(locationId: number, clipId: number) {
  await guardLocation(locationId);
  await requireGm();
  deleteAmbientClip(clipId);
  revalidateWorld();
}

export async function placePositionalSound(locationId: number, levelId: number, assetId: number, x: number, y: number, radius: number) {
  await guardLocation(locationId);
  await requireGm();
  addPositionalSound(levelId, { asset_id: assetId, x: Number(x), y: Number(y), radius: Math.max(0.5, Number(radius) || 3) });
  revalidateWorld();
}

/** Adds an effect: to the whole map (no area) or over the w × h cells from (x, y). */
export async function placeVfx(
  locationId: number,
  levelId: number,
  e: { kind: VfxKind; x: number | null; y: number | null; w: number | null; h: number | null; intensity: number }
) {
  await guardLocation(locationId);
  await requireGm();
  if (!VFX_KINDS.includes(e.kind)) throw new Error("Unknown effect");
  const placed = e.x !== null && e.y !== null && e.w !== null && e.h !== null;
  things.addVfx(currentScope(), levelId as LevelId, {
    kind: e.kind,
    x: placed ? Number(e.x) : null,
    y: placed ? Number(e.y) : null,
    w: placed ? Math.max(0.25, Number(e.w)) : null,
    h: placed ? Math.max(0.25, Number(e.h)) : null,
    intensity: Math.min(1, Math.max(0, Number(e.intensity))),
  });
  revalidateWorld();
}

/** Renames a light, effect or door (scripts refer to them by name). */
export async function renameThing(locationId: number, table: "light_sources" | "map_vfx" | "map_structures", id: number, name: string) {
  await guardLocation(locationId);
  await requireGm();
  if (!["light_sources", "map_vfx", "map_structures"].includes(table)) throw new Error("Can't rename that");
  const to = String(name).slice(0, 60);
  if (table === "light_sources") things.renameLight(currentScope(), id as LightId, to);
  else if (table === "map_vfx") things.renameVfx(currentScope(), id as MapVfxId, to);
  else structures.renameStructure(currentScope(), id as StructureId, to);
  revalidateWorld();
}

/** Switches a light or effect on or off. */
export async function switchThing(locationId: number, table: "light_sources" | "map_vfx", id: number, on: boolean) {
  await guardLocation(locationId);
  await requireGm();
  if (!["light_sources", "map_vfx"].includes(table)) throw new Error("Can't switch that");
  const scope = await stateScope();
  if (table === "light_sources") things.setLightOn(scope, id as LightId, !!on);
  else things.setVfxOn(scope, id as MapVfxId, !!on);
  const lv = table === "map_vfx" ? things.oneVfx(currentScope(), id as MapVfxId)?.levelId : undefined;
  if (lv !== undefined) spreadFire(lv); // a fire switched on next to something flammable
  playChanged();
  revalidateWorld();
}

/** Moves a placed effect so its area's top-left is at (x, y). */
export async function moveVfxTo(locationId: number, id: number, x: number, y: number) {
  await guardLocation(locationId);
  await requireGm();
  things.moveVfx(currentScope(), id as MapVfxId, Number(x), Number(y));
  revalidateWorld();
}

export async function changeVfxIntensity(locationId: number, id: number, intensity: number) {
  await guardLocation(locationId);
  await requireGm();
  things.setVfxIntensity(await stateScope(), id as MapVfxId, Number(intensity));
  revalidateWorld();
}

export async function removeVfx(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  things.removeVfx(currentScope(), id as MapVfxId);
  revalidateWorld();
}

export async function changePositionalLoop(locationId: number, id: number, loop: boolean) {
  await guardLocation(locationId);
  await requireGm();
  setPositionalLoop(id, !!loop);
  revalidateWorld();
}

export async function movePositionalSoundTo(locationId: number, id: number, x: number, y: number) {
  await guardLocation(locationId);
  await requireGm();
  movePositionalSound(id, Number(x), Number(y));
  revalidateWorld();
}

export async function changePositionalRadius(locationId: number, id: number, radius: number) {
  await guardLocation(locationId);
  await requireGm();
  setPositionalRadius(id, Math.max(0.5, Number(radius) || 3));
  revalidateWorld();
}

export async function removePositionalSound(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  deletePositionalSound(id);
  revalidateWorld();
}

export async function changeSoundVolume(locationId: number, kind: "ambient" | "positional", id: number, volume: number) {
  await guardLocation(locationId);
  await requireGm();
  setSoundVolume(kind === "ambient" ? "ambient_sounds" : "positional_sounds", id, Number(volume));
  revalidateWorld();
}

/** The GM hides or shows wall lines on their own view; walls keep working either way. */
export async function setWallsHidden(locationId: number, levelId: number, hide: boolean) {
  await guardLocation(locationId);
  await requireGm();
  setLevel(levelId, "hideWalls", !!hide);
  revalidateWorld();
}

export async function changeIllumination(locationId: number, levelId: number, illumination: number) {
  await guardLocation(locationId);
  await requireGm();
  setLevel(levelId, "illumination", Number(illumination));
  revalidateWorld();
}

export async function placeLight(
  locationId: number,
  levelId: number,
  light: { kind: LightKind; x: number; y: number; radius: number; angle: number; spread: number; flicker: boolean }
) {
  await guardLocation(locationId);
  await requireGm();
  if (!LIGHT_KINDS.includes(light.kind)) throw new Error("Invalid light kind");
  things.addLight(currentScope(), levelId as LevelId, {
    kind: light.kind,
    x: Number(light.x),
    y: Number(light.y),
    radius: Math.max(0.5, Number(light.radius) || 4),
    angle: ((Number(light.angle) % 360) + 360) % 360,
    spread: Math.min(360, Math.max(5, Number(light.spread) || 60)),
    flicker: !!light.flicker,
  });
  revalidateWorld();
}

export async function removeLight(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  things.removeLight(currentScope(), id as LightId);
  revalidateWorld();
}

export async function lockDoor(locationId: number, id: number, locked: boolean) {
  await guardLocation(locationId);
  await requireGm();
  structures.setDoorLocked(await stateScope(), Number(id) as StructureId, !!locked);
  revalidateWorld();
}

export async function changeLockDc(locationId: number, id: number, dc: number) {
  await guardLocation(locationId);
  await requireGm();
  if (Number(dc) > 0) structures.setLockDc(currentScope(), Number(id) as StructureId, Number(dc));
  revalidateWorld();
}

export async function toggleDoor(locationId: number, id: number, open: boolean) {
  await guardLocation(locationId);
  await requireGm();
  structures.setDoorOpen(await stateScope(), id as StructureId, open);
  revalidateWorld();
}

export async function placeNote(locationId: number, levelId: number, x: number, y: number, text: string) {
  await guardLocation(locationId);
  await requireGm();
  things.addNote(currentScope(), levelId as LevelId, { x: Number(x), y: Number(y), text: String(text).trim() || "Note" });
  revalidateWorld();
}

export async function editNote(locationId: number, id: number, text: string) {
  await guardLocation(locationId);
  await requireGm();
  things.setNoteText(currentScope(), id, String(text).trim() || "Note");
  revalidateWorld();
}

export async function removeNote(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  things.removeNote(currentScope(), id);
  revalidateWorld();
}

export async function changeNoteSize(locationId: number, id: number, w: number, h: number) {
  await guardLocation(locationId);
  await requireGm();
  things.resizeNote(currentScope(), id, Math.max(0.6, Number(w) || 1.6), Math.max(0.6, Number(h) || 1.6));
  revalidateWorld();
}

export async function submitControl(locationId: number, levelId: number, formData: FormData) {
  await guardLocation(locationId);
  await requireGm();
  const edge = String(formData.get("edge")) as ControlEdge;
  if (!CONTROL_EDGES.includes(edge)) throw new Error("Invalid edge");
  const icon = String(formData.get("icon") ?? "");
  if (!/^Gi[A-Za-z0-9]+$/.test(icon)) throw new Error("Choose an icon");
  things.addControl(currentScope(), levelId as LevelId, { edge, icon, label: String(formData.get("label") ?? "").trim() || "Button" });
  revalidateWorld();
}

/** Saves a button's script; returns the syntax error instead of saving if it doesn't parse. */
export async function changeControlScript(locationId: number, id: number, script: string): Promise<string | null> {
  await guardLocation(locationId);
  await requireGm();
  const error = checkScript(script);
  if (error) return error;
  things.saveControlScript(currentScope(), id, script);
  revalidateWorld();
  return null;
}

/** Runs a button's script (a GM clicked it on the map). */
export async function runControl(locationId: number, id: number, answers: ScriptAnswers = []): Promise<ScriptResult> {
  await guardLocation(locationId);
  await requireGm();
  const control = things.control(currentScope(), id);
  if (!control) return { ok: false, error: "That button no longer exists" };
  if (!control.script.trim()) return { ok: false, error: "This button has no script yet" };
  const result = tryGameScript(control.script, control.levelId, cleanAnswers(answers));
  revalidateWorld();
  playChanged();
  return result;
}

export async function removeControl(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  things.removeControl(currentScope(), id);
  revalidateWorld();
}

/** Marks the area on this level where the party's tokens start the campaign (replaces any earlier one). */
export async function setPartyStart(locationId: number, levelId: number, a: { x: number; y: number; w: number; h: number }) {
  await guardLocation(locationId);
  await requireGm();
  const at = await stateScope();
  if (inPlayScope(at)) throw new Error("The party start is part of the world's map: mark it in the world's map editor, then publish a version");
  const n = (v: number) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  services.maps.savePartyStart(at, { levelId: levelId as LevelId, x: n(a.x), y: n(a.y), w: Math.max(0.25, n(a.w)), h: Math.max(0.25, n(a.h)) });
  revalidateWorld();
  revalidateRun(); // the run's overview shows the party's start
}

export async function removePartyStart(locationId: number) {
  await guardLocation(locationId);
  await requireGm();
  const at = await stateScope();
  if (inPlayScope(at)) throw new Error("The party start is part of the world's map: clear it in the world's map editor, then publish a version");
  services.maps.savePartyStart(at, null);
  revalidateWorld();
  revalidateRun(); // the run's overview shows the party's start
}

/** First session: the GM places a player's character inside the party's start area. */
export async function placeInStartArea(locationId: number, characterId: number, col: number, row: number) {
  await guardLocation(locationId);
  await requireGm();
  const p = getPartyPlacement();
  if (!p || !p.unplaced.some((c) => c.id === characterId)) return;
  const { level_id, x, y, w, h } = p.start;
  // Keep the whole token inside the area.
  const lo = (v: number) => Math.ceil(v), hi = (v: number, size: number) => Math.max(Math.ceil(v), Math.floor(v + size) - 1);
  const c = Math.min(Math.max(Number(col), lo(x)), hi(x, w));
  const r = Math.min(Math.max(Number(row), lo(y)), hi(y, h));
  placeCharacterToken(level_id, characterId, across(level_id, c), settle(level_id, across(level_id, c), r));
  revalidateWorld();
  revalidateRun();
}

/** GM places a hidden thing on the map (optionally a story discovery). */
export async function placeSecret(locationId: number, levelId: number, s: { x: number; y: number; name: string; text: string; discovery_id: number | null }) {
  await guardLocation(locationId);
  await requireGm();
  addSecret(levelId, { x: Number(s.x), y: Number(s.y), name: String(s.name).trim() || "Something hidden", text: String(s.text ?? "").trim(), discovery_id: s.discovery_id ? Number(s.discovery_id) : null });
  revalidateWorld();
}

export async function removeSecret(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  deleteSecret(Number(id));
  revalidateWorld();
}

/** GM reveals (or hides again) a secret; revealing one that's a discovery also reveals the discovery to the party. */
export async function revealSecret(locationId: number, id: number, revealed: boolean, discoveryId: number | null) {
  await guardLocation(locationId);
  await requireGm();
  setSecretRevealed(Number(id), !!revealed, (await actionBase()).includes("/run/"));
  if (revealed && discoveryId) revealAndRun(Number(discoveryId) as DiscoveryId);
  revalidateWorld();
}

/** The GM draws an area on the map (Areas layer): it does nothing until its settings are saved, and lasts until removed. */
export async function placeArea(locationId: number, levelId: number, drawn: TrapArea) {
  await guardLocation(locationId);
  await requireGm();
  const n = (v: unknown) => { const x = Number(v); if (!Number.isFinite(x)) throw new Error("Invalid area"); return x; };
  const clean: TrapArea = drawn.shape === "circle" ? { shape: "circle", x: n(drawn.x), y: n(drawn.y), r: Math.max(0.25, n(drawn.r)) }
    : drawn.shape === "rect" ? { shape: "rect", x: n(drawn.x), y: n(drawn.y), w: Math.max(0.25, n(drawn.w)), h: Math.max(0.25, n(drawn.h)) }
    : { shape: "line", x1: n(drawn.x1), y1: n(drawn.y1), x2: n(drawn.x2), y2: n(drawn.y2) };
  addLastingArea(Number(levelId), { effectsWhenEnds: "ends", name: "Hazard", look: "fog", area: areaFromDrawn(clean), damage: null, dc: 12, save: "agility", half: true, ends: UNTIL_REMOVED, fires: ["enter"], drawn: true }, await stateScope());
  playChanged();
  revalidateWorld();
}

/** The GM sets a flammable area alight (a torch thrown in, a spark): it burns for a few rounds, then it's spent. */
export async function setAreaAlight(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  const a = getLastingArea(Number(id));
  if (!a) return;
  igniteAreas([a.id]);
  spreadFire(a.levelId);
  playChanged();
  revalidateWorld();
}

/** The GM switches an area on (it catches whoever is in it, as if they'd just come in) or off (it does nothing, and isn't shown). */
export async function switchArea(locationId: number, id: number, on: boolean) {
  await guardLocation(locationId);
  await requireGm();
  const scope = await stateScope(), playing = inPlayScope(scope);
  const a = getLastingArea(Number(id), scope);
  if (!a) return;
  setLastingAreaOff(a.id, !on, scope);
  if (on && playing) { // switched on in play: whoever's in it is caught; in the World area it's how a run starts
    const l = getLastingArea(a.id)!;
    for (const t of listTokens(a.levelId)) if (inArea(l.area, { x: t.col + 0.5, y: t.row + 0.5 })) catchInArea(a.levelId, l, t.id);
    spreadFire(a.levelId);
  }
  playChanged();
  revalidateWorld();
}

/** The GM removes an area (its look with it). */
export async function removeArea(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  removeLastingArea(Number(id), await stateScope());
  playChanged();
  revalidateWorld();
}

const clampInt = (v: unknown, lo: number, hi: number, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

/**
 * The hazard interview's answers (how it's set off, whom it catches, a preset's settings) saved onto the hazard; the
 * rest of it is kept. Every field is checked: only these, of these kinds.
 */
export async function saveHazardAnswers(locationId: number, id: number, patchJson: string) {
  await guardLocation(locationId);
  await requireGm();
  const scope = await stateScope();
  const h = getLastingArea(Number(id), scope);
  if (!h) throw new Error("No such hazard");
  const p = JSON.parse(String(patchJson)) as Record<string, unknown>;
  const pick = <T extends string>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);
  const subset = <T extends string>(v: unknown, ok: readonly T[]): T[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is T => ok.includes(x as T)))] : []);
  const minutes = Number(p.activeMinutes);
  const { id: _id, levelId: _l, ...rest } = h;
  updateLastingArea(h.id, {
    ...rest,
    name: String(p.name ?? "").trim().slice(0, 80) || "Hazard",
    activation: pick(p.activation, ["always", "dormant"] as const, "always"),
    activatedBy: subset(p.activatedBy, ["enter", "start", "end"] as const),
    activatedByTrigger: p.activatedByTrigger === true,
    activeFor: pick(p.activeFor, ["instant", "time", "untilOff"] as const, "instant"),
    activeMinutes: Number.isFinite(minutes) && minutes > 0 ? Math.min(600, minutes) : undefined,
    fires: subset(p.fires, AREA_FIRES.map(([k]) => k)),
    effectsWhenEnds: pick(p.effectsWhenEnds, ["ends", "runs"] as const, h.effectsWhenEnds), // what its effects do as someone leaves (E6-6)
    who: pick(p.who, ["", "party", "hostile"] as const, ""),
    often: pick(p.often, ["once", "each", "always"] as const, "always"),
    stops: p.stops === true,
    ...("activatesWhen" in p || "deactivatesWhen" in p ? (() => {
      const when = (v: unknown) => { const s = String(v ?? "").trim().slice(0, 500); const bad = s && checkScript(s); if (bad) throw new Error(`That condition doesn't read: ${bad}`); return s || undefined; };
      const activatesWhen = when(p.activatesWhen), deactivatesWhen = when(p.deactivatesWhen);
      const same = activatesWhen === h.activatesWhen && deactivatesWhen === h.deactivatesWhen;
      return { activatesWhen, deactivatesWhen, whenHeld: same ? h.whenHeld : undefined }; // changed: checked afresh
    })() : {}),
    ...("visibility" in p ? { visibility: pick(p.visibility, ["shown", "hidden", "gm"] as const, "shown") } : {}),
    ...("noLook" in p ? { noLook: p.noLook === true } : {}),
    ...("look" in p && (VFX_KINDS as readonly string[]).includes(String(p.look)) ? { look: p.look as VfxKind } : {}),
    ...("lingers" in p ? { lingers: p.lingers === true } : {}),
    ...("obscures" in p ? { obscures: p.obscures === true } : {}),
    ...("traits" in p ? { traits: subset(p.traits, TRAITS.map(([t]) => t)) } : {}),
    // Part 2 (what it does, who sees and hears it, how long): only when the interview sent it.
    ...("findDc" in p ? { findDc: clampInt(p.findDc, 1, 40, 14) } : {}),
    ...("sound" in p ? { sound: Number(p.sound) > 0 ? Number(p.sound) : undefined, soundHidden: p.soundHidden === true } : {}),
    ...("damage" in p ? (() => {
      const damage = String(p.damage ?? "").toLowerCase().replace(/\s/g, "");
      if (damage && !isDiceFormula(damage) && !/^\d+$/.test(damage)) throw new Error("Damage must be dice (2d6) or a number");
      const damageType = (DAMAGE_TYPES as readonly string[]).includes(String(p.damageType)) ? String(p.damageType) : undefined;
      return { damage: damage || null, damageType, save: pick(p.save, ATTRIBUTES, "agility"), dc: damage && Number(p.dc) < NO_SAVE_DC ? clampInt(p.dc, 1, 40, 12) : NO_SAVE_DC, half: p.half === true };
    })() : {}),
    ...("buildUp" in p ? { buildUp: clampInt(p.buildUp, 0, 20, 1), decay: clampInt(p.decay, 1, 20, 2), flammable: p.flammable === true } : {}),
    // Each effect the hazard's own copy (backlog W): the one it had, or the catalog's now; a tuned one sent from the
    // interview keeps only what a copy may change (retune).
    ...(Array.isArray(p.effectIds) ? { effects: [...new Set(p.effectIds.map(Number))].flatMap((e) => {
      const had = (h.effects ?? []).find((c) => c.id === e), base = had ? tunableCopy(had) : services.effects.effect(currentScope(), e as EffectId);
      if (!base) return [];
      const sent = (p.effectCopies as Record<string, Effect> | undefined)?.[e];
      return [(sent ? retune(base, sent) : base)];
    }) } : {}),
    ...("lasts" in p ? { ends: Number(p.lasts) > 0 ? services.calendar.later(currentScope(), Math.min(100000, Number(p.lasts))) : UNTIL_REMOVED } : {}),
  }, scope);
  if (inPlayScope(scope)) spreadFire(h.levelId); // a fire now, or flammable next to one
  playChanged();
  revalidateWorld();
}

/** The GM re-arms a dormant hazard: it forgets whom it has sprung on and waits again (a spent "once" one doesn't). */
export async function rearmHazard(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  const scope = await stateScope();
  const h = getLastingArea(Number(id), scope);
  if (!h) return;
  const { id: hid, levelId: _l, ...rest } = rearm(h);
  updateLastingArea(hid, rest, scope);
  playChanged();
  revalidateWorld();
}

/** Cleans a drawn zone (a trap's or a trigger's) from the client. */
function cleanArea(area: TrapArea): TrapArea {
  const n = (v: unknown) => { const x = Number(v); if (!Number.isFinite(x)) throw new Error("Invalid area"); return x; };
  return area.shape === "circle" ? { shape: "circle", x: n(area.x), y: n(area.y), r: Math.max(0.25, n(area.r)) }
    : area.shape === "rect" ? { shape: "rect", x: n(area.x), y: n(area.y), w: Math.max(0.25, n(area.w)), h: Math.max(0.25, n(area.h)) }
    : { shape: "line", x1: n(area.x1), y1: n(area.y1), x2: n(area.x2), y2: n(area.y2) };
}

/** GM places a map trigger (what it does is set on it afterwards). */
export async function placeTrigger(locationId: number, levelId: number, area: TrapArea) {
  await guardLocation(locationId);
  await requireGm();
  triggers.addTrigger(currentScope(), Number(levelId) as LevelId, cleanArea(area));
  revalidateWorld();
}

export async function removeTrigger(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  triggers.removeTrigger(currentScope(), Number(id) as TriggerId);
  revalidateWorld();
}

/** An outcome as sent by the trigger form, checked (or null if it isn't one). */
function cleanOutcome(v: unknown): TriggerOutcome | null {
  const o = v as Record<string, unknown>, id = (k: string) => Number.isInteger(Number(o[k])) && Number(o[k]) > 0 ? Number(o[k]) : null;
  switch (o?.kind) {
    case "door": return id("door") && ["open", "close", "lock", "unlock"].includes(String(o.to)) ? { kind: "door", door: id("door")!, to: o.to as "open" } : null;
    case "light": return id("light") ? { kind: "light", light: id("light")!, on: !!o.on } : null;
    case "vfx": return id("vfx") ? { kind: "vfx", vfx: id("vfx")!, on: !!o.on } : null;
    case "secret": return id("secret") ? { kind: "secret", secret: id("secret")! } : null;
    case "discovery": return id("discovery") ? { kind: "discovery", discovery: id("discovery")! } : null;
    case "hazard": return id("hazard") && ["activate", "deactivate"].includes(String(o.to)) ? { kind: "hazard", hazard: id("hazard")!, to: o.to as "activate" } : null;
    case "stop": return { kind: "stop" };
    case "script": {
      const script = String(o.script ?? "").trim();
      if (!script) return null;
      const problem = checkScript(script);
      if (problem) throw new Error(`The trigger's script doesn't parse: ${problem}`);
      return { kind: "script", script };
    }
  }
  return null;
}

/** GM saves what a map trigger does: when it fires, for whom, how often, and its outcomes. */
export async function saveTriggerSettings(locationId: number, id: number, formData: FormData) {
  await guardLocation(locationId);
  await requireGm();
  const t = triggers.trigger(currentScope(), Number(id) as TriggerId);
  if (!t) throw new Error("No such trigger");
  const text = (k: string) => String(formData.get(k) ?? "").trim();
  let raw: unknown = [];
  try { raw = JSON.parse(text("outcomes") || "[]"); } catch { throw new Error("The outcomes couldn't be read"); }
  const outcomes = (Array.isArray(raw) ? raw : []).map(cleanOutcome).filter((o): o is TriggerOutcome => !!o);
  const firesWhen = AREA_FIRES.map(([k]) => k).filter((k) => formData.get(`firesWhen_${k}`));
  const interact = !!formData.get("interact"); // a lever / switch / object: Interact sets it off
  triggers.saveTrigger(currentScope(), t.id as TriggerId, {
    name: text("name") || "Trigger",
    firesWhen: firesWhen.length || interact ? firesWhen : ["enter"], // only Interact: nothing else sets it off
    interact,
    who: TRAP_WHO.find(([w]) => w === text("who"))?.[0] ?? "",
    often: TRAP_OFTEN.find(([o]) => o === text("often"))?.[0] ?? "once",
    outcomes,
    visibility: (["gm", "hidden", "shown"] as const).find((v) => v === text("visibility")) ?? "gm",
    findDc: clampInt(formData.get("findDc"), 1, 40, 14),
  });
  revalidateWorld();
}

/** GM re-arms a map trigger: it forgets whom it has fired for. */
export async function rearmTrigger(locationId: number, id: number) {
  await guardLocation(locationId);
  await requireGm();
  triggers.rearm(await stateScope(), Number(id) as TriggerId);
  revalidateWorld();
}

/** The GM played, stopped or turned an ambient sound up or down: every player's browser on the level follows. */
export async function shareAmbient(levelId: number, play: { soundId: number; clipId?: number | null; volume: number } | null, volumeOnly = false) {
  await requireGm();
  setLevelAmbient(Number(levelId), play && { soundId: Number(play.soundId), clipId: play.clipId == null ? null : Number(play.clipId), volume: Math.min(1, Math.max(0, Number(play.volume))) }, volumeOnly);
  playChanged();
}
