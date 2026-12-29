"use client";
import { useRef, useState, useTransition, type PointerEvent } from "react";
import { useTokenSpace } from "./SystemLists";
import { useRouter } from "next/navigation";
import { STRUCTURE_PRESETS, type AreaShape, type EffectLook, type Level, type LevelFields, type Perspective, type ScopeRef, type Structure } from "@wanderlust/contracts";
import { feetBetween, feetLabel, mapFeet, markerDiameter, scaleFromMarker, type Point } from "@wanderlust/engine/mapScale";
import { endAt, pieceAt, snapEnd, straighten, toFeet, type Piece } from "@wanderlust/engine/structureLines";
import {
  addPart, addStructure, breakStructure, getLevel, listParts, listStructures, removeAllStructures, removeLevel, removePart, removeStructure, revertLevel, revertPart,
  revertStructure, savePart, saveLevel, saveStructure, type PartKey,
} from "../app/maps-actions";
import { AreasOnMap, AreasPanel, shiftShape, onShape, LightAndEffects, PartsPanel, PlacementsAndStart, PlacementsPanel, SpotsOnMap, SpotsPanel, type Placeable, type CastMember, SoundsAndNotes, SoundsPanel, TileShapes, box, type Chosen, type Choice, type PartImage, type PartKind, type PartTool, type Parts } from "./MapParts";
import { StructureShapes, StructuresPanel, WHAT, toolFields, type Tool } from "./Structures";
import { useConfirm } from "./Confirm";
import { useLive } from "./useLive";

/**
 * A level's page (F4a): its look, and its map as the uploaded image it is, with what the app draws over it in SVG.
 * The GM sets the map's scale by eye, fitting a circle so many feet across (a token's size, 5 ft unless changed) over
 * something on the image, and measures in feet by dragging across the map. No grid (M36). Saved with the revision it
 * was loaded at; a save someone made meanwhile asks which to keep. F4b: its walls, doors, windows and level links are
 * drawn on the map in feet once it can be measured, and saved as they're drawn (the level's Save is for its look).
 * F4c: its tiles, lights and map effects the same way: placed on the map, changed in their list.
 */

type Editable = Omit<LevelFields, "location" | "position">;
const KEYS: (keyof Editable)[] = ["name", "description", "perspective", "figureHeight", "map", "pixelsPerFoot", "background", "illumination"];
const LABELS: Record<keyof Editable, string> = {
  name: "Name", description: "Description", perspective: "Seen", figureHeight: "Figure height", map: "Map image",
  pixelsPerFoot: "Scale", background: "Background", illumination: "Light", mapFeet: "Map size",
};
const PERSPECTIVES: [Perspective, string][] = [["overhead", "From above"], ["portrait", "Side-on"], ["scenic", "Scenic (a picture, nothing to measure)"]];
const editable = (f: LevelFields): Editable => Object.fromEntries(KEYS.map((k) => [k, f[k]])) as Editable;

type Marker = { x: number; y: number; d: number };
type Drag = { kind: "measure" } | { kind: "move"; dx: number; dy: number } | { kind: "resize" }
  | { kind: "draw"; start: Point; to: Point } | { kind: "end"; id: string; end: "a" | "b"; to: Point }
  | { kind: "part-rect"; start: Point; to: Point } | { kind: "part-move"; what: PartKind; id: string; grab: Point; to: Point }
  | { kind: "part-size"; what: "tile" | "effect" | "note" | "party"; id: string; to: Point };
const KEY: Record<PartKind, PartKey> = { tile: "tiles", light: "lights", effect: "mapEffects", ambient: "ambient", sound: "sounds", note: "notes", control: "controls", placement: "placements", party: "partyStart", terrain: "terrain", hazard: "hazards", trigger: "triggers", spot: "discoverySpots" };
const LIST: Record<PartKind, keyof Parts> = { tile: "tiles", light: "lights", effect: "effects", ambient: "ambient", sound: "sounds", note: "notes", control: "controls", placement: "placements", party: "partyStart", terrain: "terrain", hazard: "hazards", trigger: "triggers", spot: "spots" };
/** The parts an artifact kind's change may be (an ambient sound and a positional one are both "sound"). */
const PART_KIND: Record<string, PartKind[]> = { tile: ["tile"], light: ["light"], map_effect: ["effect"], sound: ["ambient", "sound"], note: ["note"], control: ["control"], placement: ["placement"], party_start: ["party"], terrain: ["terrain"], hazard: ["hazard"], trigger: ["trigger"], discovery_placement: ["spot"] };
const AREA = (k: PartKind): k is "terrain" | "hazard" | "trigger" => k === "terrain" || k === "hazard" || k === "trigger";

export function LevelEditor({ scope, base, url, initial, images, structures, levels, parts: initialParts, partImages, audio, scripts, cast, ownSystem = false, effects, discoveries, placedElsewhere }: {
  scope: ScopeRef; base: string; url: string; initial: Level;
  /** The world's images to choose the map from, with addresses to show them. */
  images: { id: string; name: string; url: string }[];
  /** F4b: its structures, and its location's other levels for where a link leads. */
  structures: Structure[]; levels: { id: string; name: string }[];
  /** F4c: its tiles, lights and map effects, and the world's images to place as tiles. */
  parts: Parts; partImages: PartImage[];
  /** F4d: the world's audio clips and scripts. */
  audio: PartImage[]; scripts: Choice[];
  /** F4e: who can be placed. */
  cast: CastMember[];
  /** The world is on a system of the designer's own. */
  ownSystem?: boolean;
  /** F4f: the world's effects, for a hazard to give. */
  effects: Choice[];
  /** F5a: the discoveries made here, to put on the map, and those already on another level. */
  discoveries: Placeable[]; placedElsewhere: string[];
}) {
  const router = useRouter();
  const [loaded, setLoaded] = useState<Level>(initial);
  const [form, setForm] = useState<Editable>(editable(initial.fields));
  const [conflict, setConflict] = useState<{ saved: Level; mine: Partial<Editable> } | null>(null);
  const [note, setNote] = useState<{ text: string; error?: boolean } | null>(null);
  const [busy, startTransition] = useTransition();
  const confirm = useConfirm();
  const saving = useRef(false);
  const start = (work: () => Promise<void>) =>
    startTransition(async () => {
      saving.current = true;
      try { await work(); } finally { saving.current = false; }
    });
  const changes = (): Partial<Editable> => Object.fromEntries(KEYS.filter((k) => form[k] !== loaded.fields[k]).map((k) => [k, form[k]]));
  const dirty = Object.keys(changes()).length > 0;

  // The map: the image as uploaded (its own pixels), or the background over 100 ft square.
  const src = form.map ? images.find((i) => i.id === form.map)?.url ?? (form.map === loaded.fields.map ? loaded.mapUrl : null) : null;
  const [image, setImage] = useState<{ width: number; height: number } | null>(null);
  const view = src ? image : { width: 100, height: 100 };
  const perFoot = src ? form.pixelsPerFoot : 1; // with no image the drawing is in feet
  const size = src ? (image ? mapFeet(image, form.pixelsPerFoot) : null) : mapFeet(null, null);
  const svg = useRef<SVGSVGElement>(null);
  const [mode, setMode] = useState<"measure" | "scale">("measure");
  // V4a: the marker starts at one token's space, from the world's system (Turn of the Century: 5 ft).
  const token = useTokenSpace();
  const [markerFeet, setMarkerFeet] = useState(token.space);
  const [marker, setMarker] = useState<Marker | null>(null);
  const [line, setLine] = useState<{ a: Point; b: Point } | null>(null);
  const drag = useRef<Drag | null>(null);
  const [pieces, setPieces] = useState<Structure[]>(structures);
  const [tool, setTool] = useState<Tool | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [drawing, setDrawing] = useState<{ kind: Tool["kind"]; a: Point; b: Point; seeThrough?: boolean } | null>(null);
  const [parts, setParts] = useState<Parts>(initialParts);
  const [partTool, setPartTool] = useState<PartTool | null>(null);
  const [chosen, setChosen] = useState<Chosen>(null);
  const [placing, setPlacing] = useState<{ a: Point; b: Point } | null>(null);

  useLive(url, scope, (c) => {
    const part = PART_KIND[c.ref.kind];
    if (part) {
      if (!saving.current) part.forEach(reloadParts);
      return;
    }
    if (c.ref.kind === "structure") {
      if (!saving.current) void listStructures(scope, loaded.id).then((r) => r.ok && setPieces(r.value));
      return;
    }
    if (saving.current || c.ref.id !== loaded.id || c.ref.revision <= loaded.revision) return;
    if (c.removed) return setNote({ text: "This level was removed.", error: true });
    if (dirty) return setNote({ text: "Someone saved a newer version. Your changes are kept; saving will ask which to keep." });
    void getLevel(scope, loaded.id).then((r) => {
      if (!r.ok) return;
      setLoaded(r.value);
      setForm(editable(r.value.fields));
      setNote({ text: "Updated just now." });
    });
  });

  const save = (over: Level = loaded, mine?: Partial<Editable>) =>
    start(async () => {
      setNote(null);
      // SYS3: the map's size in feet goes with every save that changes it, so sight reaches to its far corner.
      const had = over.fields.mapFeet;
      const resized = size && (!had || had.width !== size.width || had.height !== size.height) ? { mapFeet: size } : {};
      const wanted = { ...(mine ?? changes()), ...resized };
      const r = await saveLevel(scope, over, wanted);
      if (r.ok) {
        setLoaded(r.value);
        setForm(editable(r.value.fields));
        setConflict(null);
        router.refresh();
        return setNote({ text: "Saved." });
      }
      if (r.saved) {
        setLoaded(r.saved);
        setForm({ ...editable(r.saved.fields), ...wanted });
        return setConflict({ saved: r.saved, mine: wanted });
      }
      setNote({ text: r.message, error: true });
    });
  const remove = async () => {
    if (!(await confirm({ title: `Remove ${loaded.fields.name}?`, message: "It stays in published versions.", confirm: "Remove", danger: true }))) return;
    start(async () => {
      const r = await removeLevel(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      router.push(`${base}/maps/${loaded.fields.location}`);
    });
  };
  const revert = () =>
    start(async () => {
      const r = await revertLevel(scope, loaded);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setLoaded(r.value);
      setForm(editable(r.value.fields));
      router.refresh();
      setNote({ text: "Back to the world's." });
    });

  /** The image's own size, once it has loaded (it may have before the page was ready to hear it). */
  const measure = (el: HTMLImageElement) => {
    if (el.naturalWidth && (image?.width !== el.naturalWidth || image?.height !== el.naturalHeight)) setImage({ width: el.naturalWidth, height: el.naturalHeight });
  };
  // Pointer positions in the drawing's own units (image pixels, or feet with no image).
  const at = (e: PointerEvent): Point => {
    const m = svg.current?.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  const startScale = () => {
    if (!view) return;
    const d = form.pixelsPerFoot && src ? markerDiameter(form.pixelsPerFoot, markerFeet) : Math.min(view.width, view.height) / 10;
    setMarker({ x: view.width / 2, y: view.height / 2, d });
    setLine(null);
    setMode("scale");
    setNote(null);
  };
  const applyScale = () => {
    if (!marker) return;
    const s = scaleFromMarker(marker.d, markerFeet);
    if (!s) return setNote({ text: "Make the circle bigger than nothing, and say how many feet across it is.", error: true });
    setForm({ ...form, pixelsPerFoot: Math.round(s * 1000) / 1000 });
    setMode("measure");
    setNote({ text: "Scale set. Save to keep it." });
  };
  const down = (e: PointerEvent<SVGSVGElement>) => {
    const p = at(e);
    (e.target as Element).setPointerCapture?.(e.pointerId);
    if (mode === "scale" && marker) {
      const handle = Math.hypot(p.x - (marker.x + marker.d / 2), p.y - marker.y) <= dot * 1.6;
      if (handle) drag.current = { kind: "resize" };
      else if (Math.hypot(p.x - marker.x, p.y - marker.y) <= marker.d / 2) drag.current = { kind: "move", dx: p.x - marker.x, dy: p.y - marker.y };
      return;
    }
    if (form.perspective === "scenic" || !perFoot) return;
    if (tool && !cannot) return drawDown(e, feet(p));
    if ((partTool || chosen) && !cannot && partDown(feet(p))) return;
    drag.current = { kind: "measure" };
    setLine({ a: p, b: p });
  };
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const p = at(e);
    if (d.kind === "draw") {
      const b = feet(p);
      d.to = e.shiftKey && tool?.kind !== "link" ? straighten(d.start, b) : b;
      return setDrawing((x) => (x ? { ...x, b: d.to } : x));
    }
    if (d.kind === "end") {
      d.to = feet(p);
      return setPieces((all) => all.map((x) => (x.id === d.id ? { ...x, fields: { ...x.fields, [d.end]: d.to } } : x)));
    }
    if (d.kind === "part-rect") {
      d.to = feet(p);
      return setPlacing({ a: d.start, b: d.to });
    }
    if (d.kind === "part-move" || d.kind === "part-size") {
      d.to = feet(p);
      return preview(d);
    }
    if (d.kind === "measure") setLine((l) => (l ? { a: l.a, b: p } : l));
    else if (d.kind === "move") setMarker((m) => (m ? { ...m, x: p.x - d.dx, y: p.y - d.dy } : m));
    else setMarker((m) => (m ? { ...m, d: Math.max(2, 2 * Math.hypot(p.x - m.x, p.y - m.y)) } : m));
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    if (d?.kind === "draw") drawUp(e, d.start, d.to);
    else if (d?.kind === "end") endUp(d.id, d.end, d.to);
    else if (d?.kind === "part-rect") rectUp(d.start, d.to);
    else if (d?.kind === "part-move" || d?.kind === "part-size") partUp(d.what, d.id);
  };

  // F4b: drawing structures, in feet. A grab or a join reaches 10 screen pixels.
  const feet = (p: Point): Point => ({ x: p.x / (perFoot || 1), y: p.y / (perFoot || 1) });
  const reach = () => {
    const w = svg.current?.getBoundingClientRect().width;
    return view && w ? (10 * view.width) / w / (perFoot || 1) : 1;
  };
  const asPieces = (except?: string): Piece[] => pieces.filter((x) => x.id !== except).map((x) => ({ id: x.id, kind: x.fields.kind, a: x.fields.a, b: x.fields.b }));
  const lines = (except?: string) => asPieces(except).filter((x) => x.kind !== "link");
  const rounded = (p: Point) => ({ x: toFeet(p.x), y: toFeet(p.y) });
  const cannot = !view ? "Loading the map image…"
    : form.perspective === "scenic" ? "A scenic map has no walls or doors."
    : src && !form.pixelsPerFoot ? "Set this map's scale first: walls and doors are placed in feet."
    : null;
  const put = (s: Structure) => setPieces((all) => (all.some((x) => x.id === s.id) ? all.map((x) => (x.id === s.id ? s : x)) : [...all, s]));
  const reload = () => void listStructures(scope, loaded.id).then((r) => r.ok && setPieces(r.value));
  const drawDown = (e: PointerEvent<SVGSVGElement>, p: Point) => {
    const tol = reach();
    // The chosen piece's ends move; a drag from any other end draws a new piece joined there.
    const end = !e.shiftKey && selected ? endAt(asPieces().filter((x) => x.id === selected), p, tol) : null;
    if (end) {
      drag.current = { kind: "end", ...end, to: pieces.find((x) => x.id === end.id)!.fields[end.end] };
      return setSelected(end.id);
    }
    const hit = e.shiftKey ? pieceAt(asPieces(), p, tol) : null;
    if (hit && hit.kind !== "link") {
      const s = pieces.find((x) => x.id === hit.id)!;
      setSelected(s.id);
      return start(async () => {
        const r = await breakStructure(scope, s, rounded(p));
        if (!r.ok) return setNote({ text: r.message, error: true });
        put(r.value.kept);
        put(r.value.made);
        setNote({ text: `${WHAT[s.fields.kind]} broken in two.` });
      });
    }
    const a = tool!.kind === "link" ? rounded(p) : snapEnd(p, lines(), tol);
    drag.current = { kind: "draw", start: a, to: a };
    setDrawing({ kind: tool!.kind, a, b: a, seeThrough: tool!.preset ? !STRUCTURE_PRESETS[tool!.preset].blocksSight : false });
  };
  const drawUp = (e: PointerEvent<SVGSVGElement>, a: Point, to: Point) => {
    setDrawing(null);
    if (!tool) return;
    const tol = reach();
    if (Math.hypot(to.x - a.x, to.y - a.y) < tol / 2) return setSelected(pieceAt(asPieces(), a, tol)?.id ?? null);
    let b = tool.kind === "link" ? rounded(to) : snapEnd(to, lines(), tol, [a]);
    if (e.shiftKey && tool.kind !== "link") b = rounded(straighten(a, b));
    if (b.x === a.x && b.y === a.y) return;
    start(async () => {
      const r = await addStructure(scope, { ...toolFields(tool), level: loaded.id, a, b, ...(tool.kind === "link" ? { leadsTo: tool.leadsTo } : {}) });
      if (!r.ok) return setNote({ text: r.message, error: true });
      put(r.value);
      setSelected(null); // so the next drag from its end draws on from there
      setNote(null);
    });
  };
  const endUp = (id: string, end: "a" | "b", dropped: Point) => {
    const s = pieces.find((x) => x.id === id);
    if (!s) return;
    const to = s.fields.kind === "link" ? rounded(dropped) : snapEnd(dropped, lines(id), reach());
    start(async () => {
      const r = await saveStructure(scope, s, { [end]: to });
      if (r.ok) return put(r.value);
      setNote({ text: r.message, error: true });
      reload();
    });
  };
  const changePiece = (s: Structure, changes: Partial<Structure["fields"]>) =>
    start(async () => {
      const r = await saveStructure(scope, s, changes);
      if (r.ok) return put(r.value);
      if (r.saved) put(r.saved);
      setNote({ text: r.saved ? "Someone changed it meanwhile: this is theirs. Make your change again." : r.message, error: true });
    });
  const removePiece = (s: Structure) =>
    start(async () => {
      const r = await removeStructure(scope, s);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setPieces((all) => all.filter((x) => x.id !== s.id));
      setSelected(null);
    });
  const revertPiece = (s: Structure) =>
    start(async () => {
      const r = await revertStructure(scope, s);
      if (!r.ok) return setNote({ text: r.message, error: true });
      put(r.value);
    });
  const removeAll = async () => {
    if (!(await confirm({ title: `Remove everything drawn on ${loaded.fields.name}?`, message: `${pieces.length === 1 ? "1 wall, door, window or level link" : `${pieces.length} walls, doors, windows and level links`}. They stay in published versions.`, confirm: "Remove all", danger: true }))) return;
    start(async () => {
      const r = await removeAllStructures(scope, loaded.id);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setPieces([]);
      setSelected(null);
    });
  };

  // F4c: tiles, lights and map effects, placed and moved in feet.
  const partsOf = (k: PartKind) => parts[LIST[k]] as Parts[keyof Parts];
  const findPart = (k: PartKind, id: string) => (partsOf(k) as { id: string }[]).find((x) => x.id === id) as Parts[keyof Parts][number] | undefined;
  const putPart = (k: PartKind, v: Parts[keyof Parts][number]) =>
    setParts((all) => {
      const list = all[LIST[k]] as { id: string }[];
      const next = list.some((x) => x.id === v.id) ? list.map((x) => (x.id === v.id ? v : x)) : [...list, v];
      return { ...all, [LIST[k]]: k === "tile" ? [...(next as Parts["tiles"])].sort((a, b) => a.fields.order - b.fields.order) : next };
    });
  const reloadParts = (k: PartKind) => void listParts(scope, KEY[k], loaded.id).then((r) => r.ok && setParts((all) => ({ ...all, [LIST[k]]: r.value })));
  const corner = (k: PartKind, id: string): Point | null => {
    const v = findPart(k, id);
    if (!v) return null;
    if (k === "tile") { const f = (v as Parts["tiles"][number]).fields; return { x: f.x + f.width, y: f.y + f.height }; }
    if (k === "effect") { const a = (v as Parts["effects"][number]).fields.area; if (!a) return null; const r = box(a.a, a.b); return { x: r.x + r.w, y: r.y + r.h }; }
    if (k === "note" || k === "party") { const f = (v as Parts["notes"][number]).fields; const r = box(f.a, f.b); return { x: r.x + r.w, y: r.y + r.h }; }
    return null;
  };
  /** The part under a point: a light's or a sound's marker, then a note, the top tile, then an effect's area. */
  const partAt = (p: Point, tol: number): Chosen => {
    const light = parts.lights.find((l) => Math.hypot(l.fields.at.x - p.x, l.fields.at.y - p.y) <= tol);
    if (light) return { kind: "light", id: light.id };
    const sound = parts.sounds.find((l) => Math.hypot(l.fields.at.x - p.x, l.fields.at.y - p.y) <= tol);
    if (sound) return { kind: "sound", id: sound.id };
    const placed = parts.placements.find((l) => Math.hypot(l.fields.at.x - p.x, l.fields.at.y - p.y) <= Math.max(tol, 2));
    if (placed) return { kind: "placement", id: placed.id };
    const spot = parts.spots.find((l) => Math.hypot(l.fields.at.x - p.x, l.fields.at.y - p.y) <= Math.max(tol, 2));
    if (spot) return { kind: "spot", id: spot.id };
    const inside = (r: { x: number; y: number; w: number; h: number }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
    const note = parts.notes.find((n) => inside(box(n.fields.a, n.fields.b)));
    if (note) return { kind: "note", id: note.id };
    for (const k of ["trigger", "hazard", "terrain"] as const) {
      const hit = (parts[LIST[k]] as Parts["hazards"]).find((x) => onShape(x.fields.shape, p, tol));
      if (hit) return { kind: k, id: hit.id };
    }
    const party = parts.partyStart.find((n) => inside(box(n.fields.a, n.fields.b)));
    if (party && !partTool) return { kind: "party", id: party.id };
    const tile = [...parts.tiles].reverse().find((t) => inside({ x: t.fields.x, y: t.fields.y, w: t.fields.width, h: t.fields.height }));
    if (tile) return { kind: "tile", id: tile.id };
    const effect = parts.effects.find((e) => e.fields.area && inside(box(e.fields.area.a, e.fields.area.b)));
    return effect ? { kind: "effect", id: effect.id } : null;
  };
  const partDown = (p: Point): boolean => {
    const tol = reach();
    if (chosen && (chosen.kind === "tile" || chosen.kind === "effect" || chosen.kind === "note" || chosen.kind === "party")) {
      const c = corner(chosen.kind, chosen.id);
      if (c && Math.hypot(c.x - p.x, c.y - p.y) <= tol) {
        drag.current = { kind: "part-size", what: chosen.kind, id: chosen.id, to: p };
        return true;
      }
    }
    const hit = partAt(p, tol);
    const grabbing = hit && (hit.kind === "light" || hit.kind === "sound" || (hit.kind === "placement" && partTool?.kind !== "placement") || (hit.kind === "spot" && partTool?.kind !== "spot") || (AREA(hit.kind) && partTool?.kind !== "area") || (chosen?.kind === hit.kind && chosen.id === hit.id) || !partTool);
    if (hit && grabbing) {
      setChosen(hit);
      drag.current = { kind: "part-move", what: hit.kind, id: hit.id, grab: p, to: p };
      return true;
    }
    if (!partTool) {
      setChosen(null);
      return false;
    }
    if (partTool.kind === "light") {
      const t = partTool;
      start(async () => {
        const r = await addPart(scope, "lights", { level: loaded.id, kind: t.light, at: rounded(p), ...(t.light === "cone" ? { spread: 60 } : {}) });
        if (!r.ok) return setNote({ text: r.message, error: true });
        putPart("light", r.value);
        setChosen({ kind: "light", id: r.value.id });
      });
      return true;
    }
    if (partTool.kind === "placement") {
      const t = partTool;
      start(async () => {
        const r = await addPart(scope, "placements", { level: loaded.id, at: rounded(p), [t.of.kind]: t.of.id });
        if (!r.ok) return setNote({ text: r.message, error: true });
        putPart("placement", r.value);
      });
      return true;
    }
    if (partTool.kind === "spot") {
      const t = partTool;
      start(async () => {
        const r = await addPart(scope, "discoverySpots", { level: loaded.id, at: rounded(p), discovery: t.discovery });
        if (!r.ok) return setNote({ text: r.message, error: true });
        putPart("spot", r.value);
        setPartTool(null);
        setChosen({ kind: "spot", id: r.value.id });
      });
      return true;
    }
    if (partTool.kind === "area" && partTool.shape === "thing") {
      const t = partTool;
      start(async () => {
        const r = await addPart(scope, KEY[t.what], { level: loaded.id, shape: { kind: "thing", at: rounded(p) }, ...(t.what === "trigger" ? { fires: ["interact"] } : {}) } as never);
        if (!r.ok) return setNote({ text: r.message, error: true });
        putPart(t.what, r.value as never);
        setChosen({ kind: t.what, id: r.value.id });
      });
      return true;
    }
    if (partTool.kind === "sound") {
      const t = partTool;
      start(async () => {
        const r = await addPart(scope, "sounds", { level: loaded.id, audio: t.audio, at: rounded(p) });
        if (!r.ok) return setNote({ text: r.message, error: true });
        putPart("sound", r.value);
        setChosen({ kind: "sound", id: r.value.id });
      });
      return true;
    }
    drag.current = { kind: "part-rect", start: rounded(p), to: rounded(p) };
    setPlacing({ a: rounded(p), b: rounded(p) });
    return true;
  };
  /** Shows a part where it's being dragged to, before it's saved. */
  const preview = (d: Extract<Drag, { kind: "part-move" | "part-size" }>) => {
    const v = findPart(d.what, d.id);
    if (!v) return;
    if (d.kind === "part-size") {
      if (d.what === "tile") {
        const f = (v as Parts["tiles"][number]).fields;
        return putPart("tile", { ...v, fields: { ...f, width: Math.max(0.5, toFeet(d.to.x - f.x)), height: Math.max(0.5, toFeet(d.to.y - f.y)) } } as never);
      }
      if (d.what === "note" || d.what === "party") {
        const f = (v as Parts["notes"][number]).fields, r = box(f.a, f.b);
        return putPart(d.what, { ...v, fields: { ...f, a: { x: r.x, y: r.y }, b: rounded(d.to) } } as never);
      }
      const a = (v as Parts["effects"][number]).fields.area!;
      const r = box(a.a, a.b);
      return putPart("effect", { ...v, fields: { ...v.fields, area: { a: { x: r.x, y: r.y }, b: rounded(d.to) } } } as never);
    }
    const dx = d.to.x - d.grab.x, dy = d.to.y - d.grab.y;
    d.grab = d.to;
    const shift = (q: Point) => ({ x: q.x + dx, y: q.y + dy });
    if (d.what === "light" || d.what === "sound" || d.what === "placement" || d.what === "spot") return putPart(d.what, { ...v, fields: { ...v.fields, at: shift((v as Parts["lights"][number]).fields.at) } } as never);
    if (AREA(d.what)) return putPart(d.what, { ...v, fields: { ...v.fields, shape: shiftShape((v as Parts["hazards"][number]).fields.shape, dx, dy) } } as never);
    if (d.what === "note" || d.what === "party") { const f = (v as Parts["notes"][number]).fields; return putPart(d.what, { ...v, fields: { ...f, a: shift(f.a), b: shift(f.b) } } as never); }
    if (d.what === "tile") { const f = (v as Parts["tiles"][number]).fields; return putPart("tile", { ...v, fields: { ...f, ...shift(f) } } as never); }
    const a = (v as Parts["effects"][number]).fields.area;
    if (a) putPart("effect", { ...v, fields: { ...v.fields, area: { a: shift(a.a), b: shift(a.b) } } } as never);
  };
  const partUp = (k: PartKind, id: string) => {
    const v = findPart(k, id);
    if (!v) return;
    const f = v.fields as Record<string, unknown>;
    const changes: Record<string, unknown> = k === "light" || k === "sound" || k === "placement" || k === "spot" ? { at: rounded(f.at as Point) }
      : AREA(k) ? { shape: roundShape((f as { shape: AreaShape }).shape) }
      : k === "note" || k === "party" ? { a: rounded(f.a as Point), b: rounded(f.b as Point) }
      : k === "tile" ? { x: toFeet(f.x as number), y: toFeet(f.y as number), width: f.width, height: f.height }
      : { area: f.area ? { a: rounded((f.area as { a: Point }).a), b: rounded((f.area as { b: Point }).b) } : null };
    changePart(k, id, changes);
  };
  const roundShape = (sh: AreaShape): AreaShape => sh.kind === "circle" || sh.kind === "thing" ? { ...sh, at: rounded(sh.at) } : { ...sh, a: rounded(sh.a), b: rounded(sh.b) };
  /** The shape an area tool makes from where a drag starts and ends. */
  const drawn = (t: Extract<PartTool, { kind: "area" }>, a: Point, to: Point): AreaShape =>
    t.shape === "circle" ? { kind: "circle", at: a, radius: Math.max(0.5, Math.round(Math.hypot(to.x - a.x, to.y - a.y) * 2) / 2) }
      : t.shape === "line" ? { kind: "line", a, b: to } : t.shape === "thing" ? { kind: "thing", at: a } : { kind: "rect", a, b: to };
  const rectUp = (a: Point, to: Point) => {
    setPlacing(null);
    const t = partTool;
    if (t?.kind === "area") {
      const sh = drawn(t, a, rounded(to));
      const size = sh.kind === "circle" ? sh.radius * 2 : sh.kind === "line" ? Math.hypot(sh.b.x - sh.a.x, sh.b.y - sh.a.y) : sh.kind === "rect" ? Math.min(Math.abs(sh.b.x - sh.a.x), Math.abs(sh.b.y - sh.a.y)) : 1;
      if (size < reach() / 2) return setChosen(partAt(a, reach()));
      return start(async () => {
        const made = await addPart(scope, KEY[t.what], { level: loaded.id, shape: sh } as never);
        if (!made.ok) return setNote({ text: made.message, error: true });
        putPart(t.what, made.value as never);
        setChosen({ kind: t.what, id: made.value.id });
      });
    }
    if (!t || t.kind === "light" || t.kind === "sound" || t.kind === "placement" || t.kind === "spot") return;
    const r = box(a, rounded(to));
    if (r.w < reach() / 2 || r.h < reach() / 2) return setChosen(partAt(a, reach()));
    start(async () => {
      if (t.kind === "party") {
        const made = await addPart(scope, "partyStart", { level: loaded.id, a: { x: r.x, y: r.y }, b: { x: r.x + r.w, y: r.y + r.h } });
        if (!made.ok) return setNote({ text: made.message, error: true });
        putPart("party", made.value);
        setPartTool(null);
        return setChosen({ kind: "party", id: made.value.id });
      }
      if (t.kind === "note") {
        const made = await addPart(scope, "notes", { level: loaded.id, a: { x: r.x, y: r.y }, b: { x: r.x + r.w, y: r.y + r.h } });
        if (!made.ok) return setNote({ text: made.message, error: true });
        putPart("note", made.value);
        return setChosen({ kind: "note", id: made.value.id });
      }
      if (t.kind === "tile") {
        const made = await addPart(scope, "tiles", { level: loaded.id, image: t.image, x: r.x, y: r.y, width: r.w, height: r.h });
        if (!made.ok) return setNote({ text: made.message, error: true });
        putPart("tile", made.value);
        return setChosen({ kind: "tile", id: made.value.id });
      }
      const made = await addPart(scope, "mapEffects", { level: loaded.id, look: t.look, area: { a: { x: r.x, y: r.y }, b: { x: r.x + r.w, y: r.y + r.h } } });
      if (!made.ok) return setNote({ text: made.message, error: true });
      putPart("effect", made.value);
      setChosen({ kind: "effect", id: made.value.id });
    });
  };
  const wholeMap = (look: EffectLook) =>
    start(async () => {
      const made = await addPart(scope, "mapEffects", { level: loaded.id, look, area: null });
      if (!made.ok) return setNote({ text: made.message, error: true });
      putPart("effect", made.value);
      setChosen({ kind: "effect", id: made.value.id });
    });
  const addAmbient = () =>
    start(async () => {
      const made = await addPart(scope, "ambient", { level: loaded.id, name: `Ambient sound ${parts.ambient.length + 1}`, clips: [{ audio: [...audio].sort((a, b) => Number(b.use === "ambient") - Number(a.use === "ambient"))[0]!.id, mode: "loop" }] });
      if (!made.ok) return setNote({ text: made.message, error: true });
      putPart("ambient", made.value);
      setChosen({ kind: "ambient", id: made.value.id });
    });
  const addControl = () =>
    start(async () => {
      const made = await addPart(scope, "controls", { level: loaded.id, label: scripts[0]!.name, script: scripts[0]!.id });
      if (!made.ok) return setNote({ text: made.message, error: true });
      putPart("control", made.value);
      setChosen({ kind: "control", id: made.value.id });
    });
  const copyHazard = (id: string) => {
    const h = parts.hazards.find((x) => x.id === id);
    if (!h) return;
    start(async () => {
      const { level: _, ...rest } = h.fields;
      const made = await addPart(scope, "hazards", { ...rest, level: loaded.id, name: `${h.fields.name || "Hazard"} (copy)`, shape: shiftShape(h.fields.shape, 5, 5) });
      if (!made.ok) return setNote({ text: made.message, error: true });
      putPart("hazard", made.value);
      setChosen({ kind: "hazard", id: made.value.id });
    });
  };
  const changePart = (k: PartKind, id: string, changes: Record<string, unknown>) => {
    const v = findPart(k, id);
    if (!v) return;
    start(async () => {
      const r = await savePart(scope, KEY[k], v as never, changes);
      if (r.ok) return putPart(k, r.value as never);
      if (r.saved) putPart(k, r.saved as never);
      else reloadParts(k);
      setNote({ text: r.saved ? "Someone changed it meanwhile: this is theirs. Make your change again." : r.message, error: true });
    });
  };
  const removeOnePart = (k: PartKind, id: string) => {
    const v = findPart(k, id);
    if (!v) return;
    start(async () => {
      const r = await removePart(scope, KEY[k], v as never);
      if (!r.ok) return setNote({ text: r.message, error: true });
      setParts((all) => ({ ...all, [LIST[k]]: (all[LIST[k]] as { id: string }[]).filter((x) => x.id !== id) }));
      setChosen(null);
    });
  };
  const revertOnePart = (k: PartKind, id: string) => {
    const v = findPart(k, id);
    if (!v) return;
    start(async () => {
      const r = await revertPart(scope, KEY[k], v as never);
      if (!r.ok) return setNote({ text: r.message, error: true });
      putPart(k, r.value as never);
    });
  };

  const stroke = view ? Math.max(view.width, view.height) / 400 : 1;
  /** The marker's dot, big enough to grab whatever the circle's size. */
  const dot = Math.max((marker?.d ?? 0) * 0.12, view ? Math.max(view.width, view.height) / 90 : 1);
  const font = view ? Math.max(view.width, view.height) / 45 : 3;
  const measured = line && perFoot ? feetBetween(line.a, line.b, perFoot) : null;
  const differs = conflict ? KEYS.filter((k) => k in conflict.mine && conflict.mine[k] !== conflict.saved.fields[k]) : [];
  const shown = (k: keyof Editable, v: unknown) =>
    k === "map" ? images.find((i) => i.id === v)?.name ?? (v ? "An image" : "(none)")
      : k === "illumination" ? `${Math.round(Number(v) * 100)}%` : v === null || v === "" ? "(none)" : String(v);

  return (
    <div className="level-editor" aria-busy={busy}>
      <div className="map-pane">
        {src && <img key={src} src={src} alt="" className="map-probe" onLoad={(e) => measure(e.currentTarget)}
          ref={(el) => { if (el?.complete) measure(el); }} />}
        {view ? (
          <div className="map-frame" style={{ background: form.background }}>
            {src && <img src={src} alt={`Map of ${form.name}`} className="map-image" draggable={false} />}
            <svg ref={svg} viewBox={`0 0 ${view.width} ${view.height}`} className={`map-overlay ${mode}${(tool || partTool) && !cannot ? " draw" : ""}`} preserveAspectRatio="none"
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
              {!src && <rect width={view.width} height={view.height} fill={form.background} />}
              {!perFoot && form.illumination < 1 && <rect width={view.width} height={view.height} fill="black" opacity={(1 - form.illumination) * 0.7} pointerEvents="none" />}
              {perFoot ? <TileShapes tiles={parts.tiles} images={partImages} perFoot={perFoot} stroke={stroke} chosen={chosen} placing={partTool?.kind === "tile" ? placing : null} /> : null}
              {perFoot ? <StructureShapes pieces={pieces} perFoot={perFoot} stroke={stroke} font={font} selected={selected} drawing={drawing} ends={!!tool && mode !== "scale"} /> : null}
              {perFoot ? <LightAndEffects parts={parts} walls={pieces} perFoot={perFoot} view={view} illumination={form.illumination} stroke={stroke} font={font}
                chosen={chosen} placing={partTool?.kind === "effect" ? placing : null} markers={!!partTool || !!chosen} /> : null}
              {perFoot ? <SoundsAndNotes parts={parts} perFoot={perFoot} view={view} stroke={stroke} font={font} chosen={chosen}
                placing={partTool?.kind === "note" ? placing : null} markers={!!partTool || !!chosen} /> : null}
              {perFoot ? <PlacementsAndStart parts={parts} perFoot={perFoot} stroke={stroke} font={font} chosen={chosen}
                placing={partTool?.kind === "party" ? placing : null} /> : null}
              {perFoot ? <SpotsOnMap parts={parts} perFoot={perFoot} stroke={stroke} font={font} chosen={chosen} /> : null}
              {perFoot ? <AreasOnMap parts={parts} perFoot={perFoot} stroke={stroke} font={font} chosen={chosen}
                drawing={partTool?.kind === "area" && placing ? drawn(partTool, placing.a, placing.b) : null} /> : null}
              {mode === "scale" && marker && (
                <g>
                  <circle cx={marker.x} cy={marker.y} r={marker.d / 2} className="scale-marker" strokeWidth={stroke} />
                  <circle cx={marker.x + marker.d / 2} cy={marker.y} r={dot} className="scale-handle" strokeWidth={stroke} />
                  <text x={marker.x} y={marker.y - marker.d / 2 - font / 2} fontSize={font} textAnchor="middle" className="map-label">{Math.round(markerFeet * 10) / 10} {token.unit}</text>
                </g>
              )}
              {mode === "measure" && line && measured !== null && (
                <g pointerEvents="none">
                  <line x1={line.a.x} y1={line.a.y} x2={line.b.x} y2={line.b.y} className="measure-line" strokeWidth={stroke * 1.5} />
                  <text x={(line.a.x + line.b.x) / 2} y={(line.a.y + line.b.y) / 2 - font / 2} fontSize={font} textAnchor="middle" className="map-label">{feetLabel(measured)}</text>
                </g>
              )}
            </svg>
          </div>
        ) : <p className="muted">Loading the map image…</p>}
        <div className="map-tools">
          {mode === "scale" ? (
            <p className="actions">
              <span>Fit the circle over something on the map you know the size of, like a door or a drawn token. Drag it to move it; drag its dot to size it.</span>
              <label className="inline">The circle is <input type="number" className="number" min={0.5} step={0.5} value={markerFeet}
                onChange={(e) => setMarkerFeet(Number(e.target.value))} /> ft across</label>
              <button type="button" onClick={applyScale}>Use this scale</button>
              <button type="button" className="secondary" onClick={() => setMode("measure")}>Cancel</button>
            </p>
          ) : (
            <p className="actions">
              {!src ? <span className="muted">No map image: this level is its background, 100 ft by 100 ft. Drag across it to measure.</span>
                : form.perspective === "scenic" ? <span className="muted">A scenic map has nothing to measure.</span>
                : !form.pixelsPerFoot ? <span className="error">Set this map&apos;s scale first.</span>
                : partTool ? <span className="muted">Placing: {partTool.kind === "effect" ? "a map effect" : `a ${partTool.kind}`}.{size && ` The map is ${feetLabel(size.width)} by ${feetLabel(size.height)}.`}</span>
                : tool ? <span className="muted">Drawing: {(tool.preset ? STRUCTURE_PRESETS[tool.preset].label : WHAT[tool.kind]).toLowerCase()}.{size && ` The map is ${feetLabel(size.width)} by ${feetLabel(size.height)}.`}</span>
                : <span className="muted">Drag across the map to measure.{size && ` The map is ${feetLabel(size.width)} by ${feetLabel(size.height)}.`}</span>}
              {src && form.perspective !== "scenic" && <button type="button" className="secondary" onClick={startScale} disabled={!image}>{form.pixelsPerFoot ? "Change scale" : "Set scale"}</button>}
            </p>
          )}
        </div>
        <StructuresPanel can={cannot} tool={tool} onTool={(t) => { setTool(t); setLine(null); if (t) { setMode("measure"); setPartTool(null); setChosen(null); } }} levels={levels}
          pieces={pieces} selected={selected} onSelect={setSelected} onChange={changePiece} onRemove={removePiece} onRevert={revertPiece} onRemoveAll={removeAll} busy={busy} />
        <PartsPanel can={cannot} tool={partTool} images={partImages} parts={parts} chosen={chosen} busy={busy}
          onTool={(t) => { setPartTool(t); setLine(null); if (t) { setMode("measure"); setTool(null); setSelected(null); } }}
          onChoose={(c) => { setChosen(c); setTool(null); setSelected(null); }} onChange={changePart} onRemove={removeOnePart} onRevert={revertOnePart} onWholeMap={wholeMap} />
        <SoundsPanel can={cannot} tool={partTool} audio={audio} scripts={scripts} parts={parts} chosen={chosen} busy={busy}
          onTool={(t) => { setPartTool(t); setLine(null); if (t) { setMode("measure"); setTool(null); setSelected(null); } }}
          onChoose={(c) => { setChosen(c); setTool(null); setSelected(null); }} onChange={changePart} onRemove={removeOnePart} onRevert={revertOnePart}
          onAddAmbient={addAmbient} onAddControl={addControl} />
        <AreasPanel can={cannot} tool={partTool} parts={parts} chosen={chosen} busy={busy} onCopy={copyHazard}
          targets={{ doors: pieces.filter((x) => x.fields.kind !== "link" && x.fields.opens).map((x, i) => ({ id: x.id, name: x.fields.name || `Door ${i + 1}` })), scripts, effects, audio, discoveries: discoveries.map((d) => ({ id: d.id, name: d.name })) }}
          onTool={(t) => { setPartTool(t); setLine(null); if (t) { setMode("measure"); setTool(null); setSelected(null); } }}
          onChoose={(c) => { setChosen(c); setTool(null); setSelected(null); }} onChange={changePart} onRemove={removeOnePart} onRevert={revertOnePart} />
        <PlacementsPanel can={cannot} tool={partTool} cast={cast} ownSystem={ownSystem} parts={parts} chosen={chosen} busy={busy} campaign={!!scope.campaignId}
          onTool={(t) => { setPartTool(t); setLine(null); if (t) { setMode("measure"); setTool(null); setSelected(null); } }}
          onChoose={(c) => { setChosen(c); setTool(null); setSelected(null); }} onChange={changePart} onRemove={removeOnePart} onRevert={revertOnePart} />
        <SpotsPanel can={cannot} tool={partTool} parts={parts} discoveries={discoveries} placedElsewhere={placedElsewhere} chosen={chosen} busy={busy} base={base}
          onTool={(t) => { setPartTool(t); setLine(null); if (t) { setMode("measure"); setTool(null); setSelected(null); } }}
          onChoose={(c) => { setChosen(c); setTool(null); setSelected(null); }} onRemove={removeOnePart} />
      </div>

      <form className="item-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {conflict && (
          <section className="note" role="alert">
            <p><strong>{conflict.saved.fields.name} was changed while you were editing.</strong></p>
            <div className="both">
              <span />
              <span className="head">Yours</span>
              <span className="head">Saved</span>
              {differs.map((k) => (
                <div key={k} className="both-row">
                  <span className="field">{LABELS[k]}</span>
                  <span>{shown(k, conflict.mine[k])}</span>
                  <span>{shown(k, conflict.saved.fields[k])}</span>
                </div>
              ))}
              <span />
              <span><button type="button" onClick={() => save(conflict.saved, conflict.mine)} disabled={busy}>Keep mine</button></span>
              <span><button type="button" className="secondary" disabled={busy}
                onClick={() => { setForm(editable(conflict.saved.fields)); setConflict(null); setNote(null); }}>Take theirs</button></span>
            </div>
          </section>
        )}
        <fieldset disabled={busy}>
          <label>Name <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label>Description <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <label>Map image
            <select value={form.map ?? ""} onChange={(e) => {
              const map = e.target.value || null;
              setImage(null);
              setMode("measure");
              setLine(null);
              setForm({ ...form, map, pixelsPerFoot: map === loaded.fields.map ? loaded.fields.pixelsPerFoot : null });
            }}>
              <option value="">(None: the background colour)</option>
              {images.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
          </label>
          <p className="muted">{images.length ? "Images uploaded as maps or backgrounds in the world's Media tab." : "Upload images as maps or backgrounds in the world's Media tab to choose one here."}</p>
          <p className="muted">{src ? (form.pixelsPerFoot ? `Scale: ${form.pixelsPerFoot} pixels of the image per foot.` : "Scale not set.") : ""}</p>
          <label>Seen
            <select value={form.perspective} onChange={(e) => setForm({ ...form, perspective: e.target.value as Perspective })}>
              {PERSPECTIVES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          {form.perspective === "portrait" && (
            <label>Figure height (ft) <input type="number" className="number" min={0.5} max={100} step={0.5} value={form.figureHeight}
              onChange={(e) => setForm({ ...form, figureHeight: Number(e.target.value) })} /></label>
          )}
          <label>Background <input type="color" value={form.background} onChange={(e) => setForm({ ...form, background: e.target.value })} /></label>
          <label>Light: {Math.round(form.illumination * 100)}%
            <input type="range" min={0} max={100} value={Math.round(form.illumination * 100)} onChange={(e) => setForm({ ...form, illumination: Number(e.target.value) / 100 })} />
          </label>
          {loaded.origin === "changed-here" && <p className="mark">Changed in this campaign</p>}
          {scope.campaignId && loaded.origin === "campaign" && <p className="mark">This campaign&apos;s</p>}
          <p className="actions">
            <button type="submit" disabled={!dirty}>Save</button>
            {loaded.origin === "changed-here" && <button type="button" className="secondary" onClick={revert}>Revert to the world&apos;s</button>}
            <button type="button" className="danger" onClick={remove}>Remove</button>
          </p>
        </fieldset>
        {note && <p className={note.error ? "error" : "done"} role="status">{note.text}</p>}
      </form>
    </div>
  );
}
