"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import type { HeldBlank, HeldThing, HeldValue, MediaAsset, ScopeRef } from "@wanderlust/contracts";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { Button, Field, Input, Select } from "@wanderlust/ui";
import { addHeld, addPart, dropPart, saveField, saveHeld, scaleLevel, startAt, takeOff } from "../app/holds-actions";
import { valuesFrom, type Choice } from "../lib/held";
import { homeOf } from "../lib/held-at";
import { isShape, type Shape } from "@wanderlust/engine/system/area";
import { cornersOf, dragged, drawnIn, gripsOf, kept, middleOf, pulled, SHAPE_NAMES, type Drawn, type Grip } from "../lib/level-areas";
import { within, type Spot } from "../lib/level-board";
import { areaWords, broughtTo, colorOf, hazardWords, sortOf, typeIn, effectsAt } from "../lib/level-hazards";
import { areaOf, effectIn, lightAt, lightIn, lightWords, partsOf } from "../lib/level-lights";
import { freeName, type Fx } from "../lib/effects";
import type { Finds, Sort } from "../lib/level-finds";
import { EffectInPlace } from "./EffectDesigner";
import { type Effects, useWorldEffects } from "./WorldEffects";
import { nameOf, type Cast } from "../lib/level-tokens";
import { lookOf, terrainWords } from "../lib/level-terrain";
import { bent, shifted, snapped } from "../lib/level-lines";
import { downOf, far, roundLength } from "../lib/level-scale";
import { acrossAt, AT_FIRST, broughtAlong } from "../lib/level-token";
import { inTheDark } from "../lib/level-background";
import type { Crumb } from "../lib/locations";
import type { Coming, Way } from "../lib/level-ways";
import { broken, calledIn as structureIn, canOpen, drawnOf, flipped, goesIn, gripsOn, kindName, LAYERS, lengthOf, lineOf, nameKey, slid, startsAs, stateOf, stopsOf, straight, wallAt, type Kind, type Layer, type NewLevel, type Piece } from "../lib/map-editor";
import { putBack } from "../lib/way-back";
import type { Media } from "./HeldEditor";
import { HeldSetting, plainly } from "./HeldSetting";
import { HazardArea, HazardMark, HazardSettings, Tie, TriggerMark } from "./HazardLayer";
import { Illumination, LightMark, LightSettings, LightSwitch, ShapeIcon } from "./LightLayer";
import { LevelLight } from "./LevelLight";
import { Step } from "./LayerStep";
import { cutEach, cutOff, Lands, Outline, type Mark } from "./LevelPicture";
import { BackgroundSettings, colorAt } from "./BackgroundLayer";
import { LevelHead, LevelName, LevelSide, type Area } from "./LevelFrame";
import { DropPicture, MapSettings, TokenGuide, useGetting } from "./MapLayer";
import { MediaField } from "./MediaField";
import { StructureMark, toneOf } from "./StructureMark";
import { Ground, GroundHold } from "./TerrainLayer";
import { FindMark, FindSettings, useFinds, type Adding } from "./FindLayer";
import { TokenMark, TokenSettings, useTokens } from "./TokenLayer";
import { useTokenSpace } from "./SystemLists";
import { useLive } from "./useLive";
import { useMapView, ZoomControls } from "./MapView";

type Drag = { x: number; y: number; from: Spot; moved: boolean } & ({ kind: "pan" } | { kind: "press"; on: string | null } | { kind: "move"; key: string } | { kind: "grip"; key: string; grip: string } | { kind: "draw"; start: Spot; on: string | null } | { kind: "guide"; does: "move" | "size" } | { kind: "token"; key: string } | { kind: "find"; key: string } | { kind: "put" } | { kind: "start"; start: Spot });
/** Which layer something on the level is in, when it isn't a structure. What only has a spot there is something to find: whoever's there has a token. */
const layerOf = (m: Mark): Layer | null => (m.light ? "Lighting" : m.ground ? "Terrain" : m.area && !m.trigger ? "Hazards" : null);
/** Where one is: its line or its area. */
type Place = { line: Spot[] } | { area: Drawn } | { at: Spot };
/** The layers whose tools are here, and what each calls what's in it. */
const HERE: Partial<Record<Layer, { one: string; all: string; none: string; /** Its tools are the shapes of an area. */ shapes?: true; /** Several of them, where that's another word. */ many?: string }>> = { Structure: { one: "structure", all: "structures", none: "Nothing drawn yet." }, Lighting: { one: "light", all: "lights", none: "No lights yet.", shapes: true }, Hazards: { one: "hazard", all: "hazards", none: "No hazards yet.", shapes: true }, Terrain: { one: "piece of terrain", all: "terrain", none: "No terrain yet.", shapes: true, many: "pieces of terrain" } };
/** What it's called in its layer's list: a light, a hazard or ground by its name, ground without one by its sort, and anything else by what it is first. */
const calledIn = (k: Kind, p: Piece) => (k.area && nameKey(k) && String(p.values[nameKey(k)!] ?? "").trim()) || (k.layer === "Terrain" && sortOf(k, p)) || structureIn(k, p);
const ORDER: Shape[] = ["circle", "cone", "rectangle", "line"];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const SHAPES = SHAPE_NAMES.map(([id, name]) => [id, name] as const).sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b));
const CHECK = "h-4 w-4 accent-amber";

/** The effect that's open over the map: which, or a new one being started, and what it was opened from. */
type Design = { first?: string; fresh?: boolean; /** It was made just now. */ made?: boolean; from: string; /** Whichever's open is the one that has. */ chosen: (id: string) => void };
/**
 * A level's map, edited where it's seen (Loren, 2026-12-30: "I want the original Layers approach back"). The layers are on the left,
 * docked like the rest of the app's side panels;
 * the chosen one's tools and what's in it are on the right. A tool stays on until it's put away, everything is saved as it's
 * done, and nothing leaves the map. What a designer puts on a level in some other way is only shown.
 */
export function LevelMapEditor({ scope, level, area, way, picture: givenPicture, across: givenAcross, background: givenBackdrop, without: givenDark, kinds, parts: partKinds, pieces: given, others: givenOthers, lands, ways, leadsTo, newLevel, media, chosen, cast, finds: givenFinds, effects, start: givenStart, live }: {
  scope: ScopeRef; /** Where changes made somewhere else are heard. */ live: string; level: { id: string; name: string; named: string | null }; /** Whose it is, and the way to it. */ area: Area; way: Crumb[]; /** The level's field for its picture, and which that is now. */ picture: { key: string; id: string | null }; /** How far across that is; 0 before anyone's said. */ across: number; /** The level's field for the color around that, and what it is now; nothing in a system that nobody has opened since the app had it. */ background: { key: string; value: string | null } | null; /** The level's field for how light it is with no lights on, and what that is now. */ without: { key: string; label: string; value: number | null } | null;
  kinds: Kind[]; /** What can be done to a light, and what can set a hazard off. */ parts: Kind[]; pieces: Piece[]; /** What else is on it, which its own layers don't change here yet. */ others: Mark[]; lands: Coming[]; ways: Way[];
  /** The levels a way can lead to, and where a new one goes. */ leadsTo: Choice[]; newLevel: NewLevel | null; media: MediaAsset[]; chosen: string | null; /** Who's on it, and who can be. */ cast: Cast; /** What there is to find on it, and what can be. */ finds: Finds | null; /** What can be seen or heard there. */ effects: Effects; /** Where a campaign's party starts: the area when it's on this level, or else which level that is. */ start: { area: Drawn | null; elsewhere: string | null } | null;
}) {
  const router = useRouter(), { unit, space } = useTokenSpace();
  const kind = useMemo(() => new Map([...partKinds, ...kinds].map((k) => [k.is, k])), [kinds, partKinds]), of = (p: Piece) => kind.get(p.is)!;
  const [pieces, setPieces] = useState(given), now = useRef(given), [note, setNote] = useState<string | null>(null);
  const [layer, setLayer] = useState<Layer | null>(() => { const p = chosen && given.find((x) => x.key === chosen); return p ? of(p).layer : chosen === "start" || cast.here.some((t) => t.key === chosen) ? "Tokens" : givenFinds?.here.some((f) => f.key === chosen) ? "Discoveries" : givenPicture.id ? null : "Map"; }), [hidden, setHidden] = useState<ReadonlySet<Layer>>(new Set()), [tool, setTool] = useState<string | null>(null), [copy, setCopy] = useState(""), [sel, choose] = useState<string | null>(() => given.find((x) => x.key === chosen)?.in ?? chosen), [clearing, setClearing] = useState(false), [query, setQuery] = useState("");
  const [drag, setDrag] = useState<Drag | null>(null), [place, setPlace] = useState<Place | null>(null), [areaIs, setAreaIs] = useState<string | null>(null), [ground, setGround] = useState<string | null>(null), [part, openPart] = useState<string | null>(() => (given.find((x) => x.key === chosen)?.in ? chosen : null)), [aim, setAim] = useState<Shape | null>(null), [dark, setDark] = useState(givenDark?.value ?? 1), last = useRef<string | null>(null);

  // The picture, and how far across it is: what was last saved, and what the token on it says while that's being changed.
  const [assets, setAssets] = useState(media), [shows, setShows] = useState(givenPicture.id), [measured, setMeasured] = useState(givenAcross), [trial, setTrial] = useState<number | null>(null), [guide, setGuide] = useState<Spot>({ x: 0.5, y: 0.5 });
  const picture = assets.find((a) => a.id === shows) ?? null, url = picture?.url ?? null, others = useMemo(() => givenOthers.map((m) => broughtAlong(m, measured && givenAcross ? measured / givenAcross : 1)), [givenOthers, measured, givenAcross]);

  const [backdrop, setBackdrop] = useState(givenBackdrop?.value ?? null), [picking, setPicking] = useState(false);
  /** Chooses one: a light, a hazard, a line; and of a hazard, which of its triggers is open, whose area `aim` is being drawn as. */
  const setSel = (key: string | null, its: string | null = null) => { choose(key); openPart(its); setAim(null); };

  const [offer, setOffer] = useState<string | null>(null), [ghostAt, setGhostAt] = useState<Spot | null>(null), [begin, setBegin] = useState(givenStart), [starting, setStarting] = useState<Shape | null>(null), [adding, setAdding] = useState<Adding | null>(null), [justPut, setJustPut] = useState<string | null>(null);

  // What's here is what's true; it's saved behind, one thing after another, in the order it was done.
  const tail = useRef(Promise.resolve()), waiting = useRef(0), rest = useRef<ReturnType<typeof setTimeout>>(undefined), timers = useRef(new Map<string, ReturnType<typeof setTimeout>>()), seen = useRef(new Set(given.map((p) => p.key))), removed = useRef(new Set<string>());
  /** Shows what else changed, once nothing is on its way: a refresh in between would hold up what's being saved. */
  const fresh = () => { clearTimeout(rest.current); rest.current = setTimeout(() => { if (!waiting.current && !timers.current.size && !tokens.waiting() && !finds.waiting()) router.refresh(); }, 1000); };
  useLive(live, scope, fresh);
  useEffect(() => () => clearTimeout(rest.current), []);
  const update = (to: (all: Piece[]) => Piece[]) => setPieces((now.current = to(now.current)));
  const find = (key: string) => now.current.find((p) => p.key === key), put = (key: string, to: (p: Piece) => Piece) => update((all) => all.map((p) => (p.key === key ? to(p) : p)));
  const queue = (does: () => Promise<void>) => {
    waiting.current++;
    tail.current = tail.current.then(does).catch(() => setNote("That wasn’t saved. Check your connection, then try again.")).finally(() => { waiting.current--; fresh(); });
  };
  const tokens = useTokens({ scope, level: level.id, cast, idle: () => !waiting.current, queue, note: setNote }), finds = useFinds({ scope, level: level.id, finds: givenFinds, idle: () => !waiting.current, queue, note: setNote });
  const fx = useWorldEffects({ scope, ...effects }), [design, setDesign] = useState<Design | null>(null);
  /** Opens an effect over the map, or makes one, for what has it. */
  const openEffect = async (how: { id: string } | { make: Fx["kind"] }, from: string, chosen: (id: string) => void) => {
    setNote(null);
    if ("id" in how || how.make === "visual") return setDesign({ ...("id" in how ? { first: how.id } : { fresh: true }), from, chosen });
    const id = await fx.keeper.add({ name: freeName("New sound", fx.effects), kind: "audio", layers: [] });
    if (!id) return setNote("It wasn’t made. Try again.");
    chosen(id);
    setDesign({ first: id, made: true, from, chosen });
  };
  const having = { all: fx.effects, from: fx.from, open: openEffect };
  /** Where the campaign's party starts, or nowhere on it. */
  const startIn = (area: Drawn | null) => {
    const was = begin;
    setBegin({ area, elsewhere: null });
    setStarting(null);
    setNote(null);
    queue(async () => { const r = await startAt(scope, level.id, area && kept(area)); if (!r.ok) { setBegin(was); setNote(r.message); } });
  };
  useEffect(() => { if (!waiting.current) setBegin(givenStart); }, [givenStart]);
  const off = (things: Piece[]) => {
    const all = things.flatMap((p) => (p.thing ? [p.thing.id] : [])), ids = things.flatMap((p) => (p.thing && !p.in ? [p.thing.id] : []));
    all.forEach((id) => removed.current.add(id));
    if (ids.length) queue(async () => {
      const r = await takeOff(scope, level.id, ids).catch(() => ({ ok: false as const, message: "That wasn’t removed. Check your connection, then try again." }));
      if (r.ok) return;
      all.forEach((id) => removed.current.delete(id));
      update((now) => [...now, ...things.filter((p) => p.thing && !now.some((x) => x.key === p.key))]);
      setNote(r.message);
    });
  };
  /** What an effect or a trigger is a part of. */
  const ownerOf = (p: Piece) => now.current.find((x) => !x.in && (x.key === p.in || x.thing?.id === p.in));
  const dropOne = (p: Piece) => {
    const l = ownerOf(p), id = p.thing?.id, field = l && of(l).parts;
    update((all) => all.filter((x) => x.key !== p.key));
    if (!l || !id || !field) return;
    removed.current.add(id);
    change(l.key, { ...l.values, [field]: ([l.values[field] ?? []].flat() as string[]).filter((x) => x !== id) });
    // What isn't a copy stays when it's taken out, so it's removed itself.
    if (of(p).area) queue(() => dropPart(scope, id));
  };
  /** Gives a light one more effect, or a hazard one more trigger, after those it has. */
  const addOne = (owner: string, k: Kind, values: Piece["values"], copying?: HeldThing): string => {
    const key = crypto.randomUUID();
    update((all) => [...all, { key, is: k.is, in: owner, thing: null, values }]);
    setNote(null);
    queue(async () => {
      const sent = find(key)?.values, l = find(owner), field = l && of(l).parts;
      if (!sent) return;
      const r = l?.thing && field ? await addPart(scope, l.thing.id, field, { is: k.is, ...(copying ? { from: copying.id, values: {} } : { values: sent }) }).catch(() => null) : null;
      if (!r?.ok) { update((all) => all.filter((p) => p.key !== key)); return setNote(r?.message ?? "That wasn’t saved. Check your connection, then try again."); }
      const { made, owner: has } = r.value;
      put(owner, (p) => ({ ...p, thing: has, values: { ...p.values, [field!]: [...([p.values[field!] ?? []].flat() as string[]), made.id] } }));
      if (!find(key)) return dropOne({ key, is: k.is, in: owner, thing: made, values: made.values });
      put(key, (p) => ({ ...p, thing: made, values: p.values === sent ? made.values : p.values }));
    });
    return key;
  };
  /** `copying`: which of the world's own it's a copy of. */
  const add = (k: Kind, values: Piece["values"], copying?: HeldThing): string => {
    const key = crypto.randomUUID();
    update((all) => [...all, { key, is: k.is, thing: null, values }]);
    setNote(null);
    queue(async () => {
      const sent = find(key)?.values;
      if (!sent) return; // Removed again before it was saved.
      const r = await addHeld(scope, { in: { thing: level.id, field: k.field, under: null }, is: k.is, ...(copying ? { from: copying.id, values: { [k.line]: sent[k.line]! } } : { values: sent }) }, true).catch(() => ({ ok: false as const, message: "That wasn’t saved. Check your connection, then try again." }));
      if (!r.ok) { update((all) => all.filter((p) => p.key !== key)); return setNote(r.message); }
      if (!find(key)) return off([{ key, is: k.is, thing: r.value, values: r.value.values }]);
      put(key, (p) => ({ ...p, thing: r.value, values: p.values === sent ? r.value.values : p.values }));
    });
    return key;
  };
  const save = (key: string) => {
    clearTimeout(timers.current.get(key));
    timers.current.delete(key);
    queue(async () => {
      const p = find(key);
      if (!p?.thing || same(p.values, p.thing.values)) return;
      const sent = p.values, r = await saveHeld(scope, p.thing, sent, true).catch(() => ({ ok: false as const, message: "That wasn’t saved. Check your connection, then try again." }));
      if (r.ok) return put(key, (x) => ({ ...x, thing: r.value, values: x.values === sent ? r.value.values : x.values }));
      put(key, (x) => ({ ...x, values: x.thing!.values }));
      // An effect that couldn't be taken out is still there.
      [p.thing.values[of(p).parts ?? ""] ?? []].flat().forEach((id) => removed.current.delete(String(id)));
      setNote(r.message);
    });
  };
  /** `soon`: once they've stopped typing. */
  const change = (key: string, values: Piece["values"], soon = false) => {
    setNote(null);
    put(key, (p) => ({ ...p, values }));
    if (!soon) return save(key);
    clearTimeout(timers.current.get(key));
    timers.current.set(key, setTimeout(() => save(key), 500));
  };
  const remove = (key: string) => { const p = find(key); if (!p) return; clearTimeout(timers.current.get(key)); timers.current.delete(key); if (p.in) { if (part === key) { openPart(null); setAim(null); } return dropOne(p); } const gone = [p, ...partsOf(p, now.current, of(p).parts)]; update((all) => all.filter((x) => !gone.includes(x))); setSel(null); setNote(null); off(gone); };
  const clear = () => { const all = now.current.filter((p) => of(p).layer === layer); update((is) => is.filter((p) => !all.includes(p))); setSel(null); setClearing(false); setNote(null); off(all); };
  /** How light it is with no lights on: seen at once, and saved when it's been let be. */
  const darken = (to: number) => {
    setDark(to);
    setNote(null);
    clearTimeout(timers.current.get("dark"));
    timers.current.set("dark", setTimeout(() => {
      timers.current.delete("dark");
      queue(async () => { const r = await saveField(scope, level.id, givenDark!.key, to); if (!r.ok) { setDark(givenDark!.value ?? 1); setNote(r.message); } });
    }, 400));
  };
  /** What's around the picture: seen at once, and saved when it's been let be. */
  const tint = (to: string | null, soon = false) => {
    setBackdrop(to);
    setNote(null);
    clearTimeout(timers.current.get("backdrop"));
    if (soon) return void timers.current.set("backdrop", setTimeout(() => tint(to), 400));
    timers.current.delete("backdrop");
    queue(async () => { const r = await saveField(scope, level.id, givenBackdrop!.key, to); if (!r.ok) { setBackdrop(givenBackdrop!.value); setNote(r.message); } });
  };
  /** Its color is what the picture's is there. */
  const pickColor = async (x: number, y: number) => {
    setPicking(false);
    const c = await colorAt(url!, x, y).catch(() => undefined);
    if (c) tint(c); else setNote(c === null ? "The picture is see-through there. Pick another spot." : "The picture’s color couldn’t be read. Try again.");
  };
  useEffect(() => { if (!waiting.current && !timers.current.has("backdrop")) setBackdrop(givenBackdrop?.value ?? null); }, [givenBackdrop?.value]);
  const show = (id: string | null) => {
    const was = shows;
    setShows(id);
    setNote(null);
    queue(async () => { const r = await saveField(scope, level.id, givenPicture.key, id); if (!r.ok) { setShows(was); setNote(r.message); } });
    if (id && !measured) measure(space * AT_FIRST);
  };
  const getting = useGetting(scope.worldId, (a) => { setAssets((all) => [a, ...all]); show(a.id); });
  /** The picture is this far across: seen at once on the token, and what's drawn is brought along once that's saved. `soon`: once they've let it be. */
  const measure = (to: number, soon = false) => {
    setTrial(to);
    setNote(null);
    clearTimeout(timers.current.get("scale"));
    if (soon) return void timers.current.set("scale", setTimeout(() => measure(to), 500));
    timers.current.delete("scale");
    // What's still being typed for something on it is saved first, where it is now.
    for (const key of [...timers.current.keys()]) if (find(key)) save(key);
    tokens.flush();
    finds.flush();
    queue(async () => {
      const r = await scaleLevel(scope, level.id, to).catch(() => ({ ok: false as const, message: "The scale wasn’t saved. Check your connection, then try again." }));
      setTrial((now) => (now === to ? null : now));
      if (!r.ok) return setNote(r.message);
      const is = new Map(r.value.map((t) => [t.id, t]));
      setMeasured(to);
      tokens.measured(is);
      finds.measured(is);
      setBegin((b) => b && { ...b, area: b.area && broughtAlong({ id: "", name: "", at: b.area, area: b.area }, to / measured).area! });
      update((all) => all.map((p) => { const t = p.thing && is.get(p.thing.id); return t ? { ...p, thing: t, values: t.values } : p; }));
    });
  };
  useEffect(() => { if (!waiting.current) setShows(givenPicture.id); }, [givenPicture.id]);
  useEffect(() => { if (!waiting.current && !timers.current.has("scale")) setMeasured(givenAcross); }, [givenAcross]);
  useEffect(() => { setAssets((all) => [...media, ...all.filter((a) => !media.some((m) => m.id === a.id))]); }, [media]);
  useEffect(() => { if (!waiting.current && !timers.current.has("dark")) setDark(givenDark?.value ?? 1); }, [givenDark?.value]);
  // What's on the level by now, changed here or somewhere else: all but what's still on its way from here.
  useEffect(() => {
    if (waiting.current) return;
    const at = new Map(now.current.flatMap((p) => (p.thing ? [[p.thing.id, p] as const] : []))), here = given.filter((g) => !removed.current.has(g.key));
    const had = new Set(seen.current);
    given.forEach((g) => seen.current.add(g.key));
    update((all) => [...all.filter((p) => !p.thing || here.some((g) => g.key === p.thing!.id) || !had.has(p.thing.id)).map((p) => {
      const g = here.find((x) => x.key === p.thing?.id);
      return !g || g.thing!.revision <= p.thing!.revision ? p : { ...p, thing: g.thing, values: same(p.values, p.thing!.values) ? g.values : p.values };
    }), ...here.filter((g) => !at.has(g.key))]);
  }, [given]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const leaving = (e: BeforeUnloadEvent) => { if (waiting.current || timers.current.size || tokens.waiting() || finds.waiting()) e.preventDefault(); };
    window.addEventListener("beforeunload", leaving);
    return () => window.removeEventListener("beforeunload", leaving);
  }, []);

  const svg = useRef<SVGSVGElement>(null), [image, setImage] = useState<{ width: number; height: number } | null>(null), [wide, setWide] = useState(0);
  useEffect(() => { if (!url) return setImage(null); const i = new Image(); i.onload = () => setImage({ width: i.naturalWidth, height: i.naturalHeight }); i.onerror = () => setNote("The picture couldn’t be loaded. Reload the page to try again."); i.src = url; return () => { i.onload = i.onerror = null; }; }, [url]);
  const W = measured || 100, H = image ? downOf(W, image) : W, view = useMapView(svg, W, H);
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const measure = () => setWide(Math.min(el.clientWidth / W, el.clientHeight / H)), box = new ResizeObserver(measure);
    measure();
    box.observe(el);
    return () => box.disconnect();
  }, [W, H]);
  const perUnit = wide * view.zoom, px = perUnit ? 1 / perUnit : 0, /** How much farther across it is than it's drawn, while the token says so. */ more = (trial ?? W) / W, bar = perUnit ? roundLength((140 / perUnit) * more) : null;
  const token = { x: guide.x * W, y: guide.y * H }, mapping = layer === "Map" && !!url;

  const here = layer && (HERE[layer] || layer === "Tokens" || layer === "Discoveries") && !hidden.has(layer) ? layer : null, structures = here === "Structure", lighting = here === "Lighting", hazards = here === "Hazards", terrain = here === "Terrain", casting = here === "Tokens", finding = here === "Discoveries", laying = finding ? adding?.what ?? null : null, opened = finding && part ? finds.triggerAt(part) : undefined, putting = casting ? tokens.offers.find((o) => o.id === offer) : undefined, areas = lighting || hazards || terrain, picked = opened ?? pieces.find((p) => p.key === (part ?? sel)) ?? null;
  const tools = kinds.filter((k) => k.layer === layer), areaKind = tools.find((k) => k.area && k.is === areaIs) ?? tools.find((k) => k.area) ?? null;
  const shape = areas && isShape(tool) ? tool : (hazards || opened) && part ? aim : null, drawing = shape ? (tool ? areaKind : picked && of(picked)) : tool && structures ? kind.get(tool) ?? null : null;
  const spot = (e: { clientX: number; clientY: number }): Spot => { const m = svg.current?.getScreenCTM(), p = m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : { x: 0, y: 0 }; return { x: p.x, y: p.y }; };
  const inside = (p: Spot) => within(p, W, H), shownArea = (p: Piece): Drawn | null => { const v = p.values[of(p).line]; return of(p).area ? drawnIn(v) : null; };
  const lines = (but?: string, only: (k: Kind) => boolean = () => true) => now.current.flatMap((p) => { const l = p.key !== but && only(of(p)) && lineOf(of(p), p); return l ? [l] : []; });
  const walls = (but?: string) => lines(but, (k) => !goesIn(k) && k.built !== "levelTransition");
  /** Where an end goes: a door's or a window's onto the wall it's in, any other's to meet what's near. `from`: its other end. */
  const settle = (p: Spot, k: Kind, from: Spot | null, shift: boolean, but?: string): Spot => {
    if (goesIn(k)) {
      const mine = from && wallAt(from, walls(but), 0.2), on = mine ? wallAt(p, [mine.side], Infinity) : wallAt(p, walls(but), 22 * px);
      if (on) return inside(on.at);
    }
    const q = shift && from ? straight(from, p) : p;
    return inside(snapped(inside(q), lines(but), 10 * px));
  };
  /** The light the next one starts like: the last that was added or chosen here, or the last there is. */
  const like = () => { const all = now.current.filter((p) => of(p).layer === "Lighting" && of(p).area && p.is === drawing?.is); return all.find((p) => p.key === last.current) ?? all.at(-1); };
  /** A light like the last one, there; or a copy of one of the world's own. */
  const addLight = (k: Kind, at: Spot | Drawn): string => {
    const from = k.copies.find((c) => c.id === copy), was = from ? undefined : like(), name = nameKey(k), on = k.blanks.find((b) => b.light === "on"), area = "shape" in at ? at : lightAt(shape!, at, space, from ? areaOf(k, from) : was && areaOf(k, was)), start = startsAs(k, level.id, area, from);
    const key = add(k, was ? { ...start, ...was.values, ...(name ? { [name]: null } : {}), ...(on ? { [on.key]: start[on.key]! } : {}), ...(k.parts ? { [k.parts]: null } : {}), [k.line]: start[k.line]! } : start, from);
    if (was) for (const e of partsOf(was, now.current, k.parts)) addOne(key, of(e), e.values);
    return (last.current = key);
  };
  /** The hazard on this level that the next one's a copy of; what's a copy of the world's own is among the kind's. */
  const twin = () => (hazards ? now.current.find((p) => p.key === copy) : undefined);
  /** A new hazard there, or a copy of one: what sets that off is copied with it, as far from it as it was. */
  const addHazard = (k: Kind, at: Spot | Drawn): string => {
    const from = k.copies.find((c) => c.id === copy), was = from ? undefined : twin(), like = from ?? was, area = "shape" in at ? at : lightAt(shape!, at, space, like && areaOf(k, like), 0.5), start = startsAs(k, level.id, area, from), old = was && shownArea(was);
    const key = add(k, was ? { ...start, ...was.values, ...(k.parts ? { [k.parts]: null } : {}), [k.line]: start[k.line]! } : start, from);
    if (was) for (const t of partsOf(was, now.current, k.parts)) { const its = shownArea(t); addOne(key, of(t), { ...t.values, ...(its && old ? { [of(t).line]: kept(broughtTo(its, old, area)) } : {}) }); }
    return key;
  };
  /** The sort of ground that's drawn next: what was chosen, or what it starts as, or the first there is. */
  const sorts = terrain && areaKind ? typeIn(areaKind.blanks) : undefined, sort = sorts && (sorts.choices.includes(ground ?? "") ? ground! : typeof sorts.starts === "string" ? sorts.starts : sorts.choices[0] ?? null);
  /** Ground there: more of what's chosen, set as the last of that sort is, but for its name. */
  const addGround = (k: Kind, at: Spot | Drawn): string => {
    const was = now.current.filter((p) => p.is === k.is && (!sorts || (p.values[sorts.key] ?? sorts.starts) === sort)).at(-1), name = nameKey(k), start = startsAs(k, level.id, "shape" in at ? at : lightAt(shape!, at, space, was && areaOf(k, was), 0.5));
    return add(k, { ...start, ...was?.values, ...(name ? { [name]: null } : {}), ...(sorts ? { [sorts.key]: sort! } : {}), [k.line]: start[k.line]! });
  };
  const addArea = (k: Kind, at: Spot | Drawn) => (terrain ? addGround : hazards ? addHazard : addLight)(k, at);
  /** Something with an area or a line, or what sets a discovery off; and changing either. */
  const drawnAt = (key: string) => find(key) ?? finds.triggerAt(key), changed = (key: string, values: Piece["values"]) => (find(key) ? change : finds.change)(key, values);
  /** Where a trigger is, as it was drawn; the shape's put away with that. */
  const aimed = (at: Spot | Drawn) => { const p = drawnAt(part!); setAim(null); if (p) changed(p.key, { ...p.values, [of(p).line]: kept("shape" in at ? at : lightAt(aim!, at, space, areaOf(of(p), p), 0.25)) }); };
  /** What's being drawn or changed, as it is with the pointer here. */
  const reshaped = (d: Drag, e: PointerEvent): Place | null => {
    const p = spot(e);
    if (d.kind === "token" || d.kind === "find") { const t = (d.kind === "token" ? tokens : finds).find(d.key); return t ? { at: inside({ x: t.at.x + p.x - d.from.x, y: t.at.y + p.y - d.from.y }) } : null; }
    if (d.kind === "start") { const area = starting && dragged(starting, d.start, inside(p)); return area ? { area } : null; }
    if (d.kind === "draw" && shape) { const area = dragged(shape, d.start, inside(p)); return area && { area }; }
    if (d.kind === "draw" && drawing) return { line: [d.start, settle(p, drawing, d.start, e.shiftKey)] };
    if (d.kind !== "grip" && d.kind !== "move") return null;
    const piece = drawnAt(d.key), l = piece && lineOf(of(piece), piece), a = piece && shownArea(piece);
    if (a) return { area: d.kind === "grip" ? pulled(a, d.grip.split(" ")[0] as Grip, p) : { ...a, ...inside({ x: a.x + p.x - d.from.x, y: a.y + p.y - d.from.y }) } };
    if (!piece || !l) return null;
    if (d.kind === "move") { const by = { x: p.x - d.from.x, y: p.y - d.from.y }; return { line: goesIn(of(piece)) ? slid(l, by, walls(d.key), 22 * px, W, H) : shifted(l, by, W, H) }; }
    const n = Number(d.grip.split(" ")[1]);
    return { line: bent(l, d.grip, settle(p, of(piece), l[n ? n - 1 : 1]!, e.shiftKey, d.key)) };
  };
  /** Chooses what was clicked: a trigger is opened under its hazard. */
  const pick = (p: Piece) => { if (finding) return setSel(sel, p.key); if (p.in) return setSel(ownerOf(p)?.key ?? null, p.key); if (of(p).area) last.current = p.key; setSel(p.key); };
  /** Puts what's chosen there; it's what's open from then on, to say what it is. */
  const lay = (at: Spot) => { const k = finds.place(laying!, at); setAdding(null); setGhostAt(null); setSel(k); setJustPut(k); };
  // Wherever they are, Esc is the way out of putting something down.
  useEffect(() => {
    if (!adding) return;
    const out = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") { setAdding(null); setGhostAt(null); } };
    window.addEventListener("keydown", out);
    return () => window.removeEventListener("keydown", out);
  }, [adding]);
  const down = (e: PointerEvent<SVGSVGElement>) => {
    svg.current?.setPointerCapture(e.pointerId);
    const at = { x: e.clientX, y: e.clientY, from: spot(e), moved: false }, on = (e.target as Element).closest("[data-piece]")?.getAttribute("data-piece") ?? null, grip = (e.target as Element).closest("[data-grip]")?.getAttribute("data-grip");
    if (e.button === 2 || e.button === 1) return setDrag({ ...at, kind: "pan" });
    if (e.button !== 0) return;
    if (picking && url) { const { x, y } = at.from; if (x >= 0 && x <= W && y >= 0 && y <= H) void pickColor(x / W, y / H); return; }
    if (here && grip && on) return setDrag({ ...at, kind: "grip", key: on, grip });
    const does = mapping && (e.target as Element).closest("[data-guide]")?.getAttribute("data-guide");
    if (does === "move" || does === "size") return setDrag({ ...at, kind: "guide", does });
    const who = casting && !starting && (e.target as Element).closest("[data-token]")?.getAttribute("data-token");
    if (casting && starting) return setDrag({ ...at, kind: "start", start: inside(at.from) });
    if (putting || laying) return setDrag({ ...at, kind: "put" });
    const thing = finding && !drawing && (e.target as Element).closest("[data-find]")?.getAttribute("data-find");
    if (thing) return setDrag({ ...at, kind: "find", key: thing });
    if (who) return setDrag({ ...at, kind: "token", key: who });
    if (drawing && !drawing.full) return setDrag({ ...at, kind: "draw", start: shape ? inside(at.from) : settle(at.from, drawing, null, false), on });
    setDrag(here && on && (on === sel || (areas && !terrain) || (finding && on === part)) ? { ...at, kind: "move", key: on } : { ...at, kind: "press", on: here ? on : null });
  };
  const guided = (d: Drag & { kind: "guide" }, e: PointerEvent) => {
    const p = spot(e);
    if (d.does === "size") return setTrial(acrossAt((Math.hypot(p.x - token.x, p.y - token.y) * 2) / W, space));
    setGuide((g) => { const to = inside({ x: g.x * W + p.x - d.from.x, y: g.y * H + p.y - d.from.y }); return { x: to.x / W, y: to.y / H }; });
    setDrag({ ...d, from: p, moved: true });
  };
  const over = (e: PointerEvent<SVGSVGElement>) => {
    if (putting || laying) setGhostAt(inside(spot(e)));
    if (!drag || (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4)) return;
    if (drag.kind === "pan" || drag.kind === "press" || drag.kind === "put") { view.panBy(e.clientX - drag.x, e.clientY - drag.y); return setDrag({ ...drag, x: e.clientX, y: e.clientY, moved: true }); }
    if (!drag.moved) setDrag({ ...drag, moved: true });
    if (drag.kind === "guide") return guided(drag, e);
    setPlace(reshaped(drag, e));
  };
  const up = (e: PointerEvent<SVGSVGElement>) => {
    const d = drag, to = d?.moved ? reshaped(d, e) : null, l = to && "line" in to ? to.line : null, area = to && "area" in to ? to.area : null;
    setDrag(null);
    setPlace(null);
    if (!d || d.kind === "pan") return;
    if (d.kind === "put") { if (!d.moved && laying) lay(inside(d.from)); else if (!d.moved && putting) tokens.place(putting, inside(d.from)); return; }
    if (d.kind === "find") { if (to && "at" in to) finds.move(d.key, to.at); setJustPut(null); return setSel(d.key); }
    if (d.kind === "token") { if (to && "at" in to) tokens.move(d.key, to.at); return setSel(d.key); }
    if (d.kind === "start") { if (starting && (area || !d.moved)) startIn(area ?? lightAt(starting, d.start, space, undefined)); return; }
    if (d.kind === "guide") { if (d.moved && d.does === "size" && trial) measure(trial); return; }
    if (l && d.kind === "draw" && drawing) { if (lengthOf(l) > 0.3) { const from = drawing.copies.find((c) => c.id === copy); add(drawing, startsAs(drawing, level.id, l, from), from); setSel(null); } return; }
    if (d.kind === "draw" && aim && part && !tool) { if (area || !d.moved) aimed(area ?? d.start); return; }
    if (d.kind === "draw" && drawing && shape && (area || !d.moved) && !d.on) { addArea(drawing, area ?? d.start); return setSel(null); }
    if (area && d.kind === "draw" && drawing) { addArea(drawing, area); return setSel(null); }
    if (area && (d.kind === "grip" || d.kind === "move")) { const p = drawnAt(d.key)!; pick(p); return changed(d.key, { ...p.values, [of(p).line]: kept(area) }); }
    if (l && (d.kind === "grip" || d.kind === "move")) { const p = find(d.key)!; return change(d.key, { ...p.values, [of(p).line]: { points: l } }); }
    if (d.moved || d.kind === "grip") return;
    const on = d.kind === "move" ? d.key : d.on, p = on ? drawnAt(on) : undefined;
    if (p && e.shiftKey && structures && of(p).built !== "levelTransition" && !of(p).full) {
      const k = of(p), two = broken(lineOf(k, p)!, d.from), name = nameKey(k);
      if (two) { change(p.key, { ...p.values, [k.line]: { points: two[0] } }); add(k, { ...p.values, ...(name ? { [name]: null } : {}), [k.line]: { points: two[1] } }); }
    }
    if (p && of(p).area) setTool(null);
    if (p) pick(p);
    else setSel(null);
  };
  const away = (k: string) => { if (!opened) return remove(k); openPart(null); setAim(null); finds.take(k); };
  const key = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 200 : 60, by = e.shiftKey ? 5 : 1, piece = here && picked && !drawing ? picked : null, who = casting && sel && !putting && !starting ? tokens.find(sel) : undefined, thing = finding && sel && !laying && !opened ? finds.find(sel) : undefined;
    const nudge = (x: number, y: number) => { const k = of(piece!), l = lineOf(k, piece!), a = shownArea(piece!); if (a) return changed(piece!.key, { ...piece!.values, [k.line]: kept({ ...a, ...inside({ x: a.x + x, y: a.y + y }) }) }); if (l) change(piece!.key, { ...piece!.values, [k.line]: { points: goesIn(k) ? slid(l, { x, y }, walls(piece!.key), 0.2, W, H) : shifted(l, { x, y }, W, H) } }); };
    const go = (x: number, y: number) => () => (who ? tokens.move(who.key, inside({ x: who.at.x + x * by, y: who.at.y + y * by })) : thing ? finds.move(thing.key, inside({ x: thing.at.x + x * by, y: thing.at.y + y * by })) : piece ? nudge(x * by, y * by) : view.panBy(-x * step, -y * step));
    const keys: Record<string, () => void> = {
      "+": () => view.zoomBy(1.25), "=": () => view.zoomBy(1.25), "-": () => view.zoomBy(1 / 1.25), "0": view.fit, ArrowLeft: go(-1, 0), ArrowRight: go(1, 0), ArrowUp: go(0, -1), ArrowDown: go(0, 1),
      Escape: () => { if (picking) setPicking(false); else if (drag) { if (drag.kind === "guide") setTrial(null); setDrag(null); setPlace(null); } else if (starting) setStarting(null); else if (offer) setOffer(null); else if (adding) setAdding(null); else if (aim) setAim(null); else if (part) openPart(null); else if (sel) setSel(null); else setTool(null); },
      ...(piece ? { Delete: () => away(piece.key), Backspace: () => away(piece.key) } : {}),
      ...(who ? { Delete: () => { setSel(null); tokens.off([who.key]); }, Backspace: () => { setSel(null); tokens.off([who.key]); } } : {}),
      ...(thing ? { Delete: () => { setSel(null); finds.off([thing.key]); }, Backspace: () => { setSel(null); finds.off([thing.key]); } } : {}),
      ...(laying || putting || (casting && starting) ? { Enter: () => { const [x, y, w, h] = view.viewBox.split(" ").map(Number) as [number, number, number, number], mid = inside({ x: x + w / 2, y: y + h / 2 }); if (laying) return lay(mid); if (starting) return startIn(lightAt(starting, mid, space, undefined)); tokens.place(putting!, mid); } } : {}),
      // In the middle of what's shown; it's chosen, so the arrows move it from there.
      ...(drawing && !drawing.full ? { Enter: () => { const [x, y, w, h] = view.viewBox.split(" ").map(Number) as [number, number, number, number], mid = { x: x + w / 2, y: y + h / 2 }; if (aim && !tool) return aimed(inside(mid)); if (shape) { setSel(addArea(drawing, inside(mid))); return setTool(null); } const a = settle(mid, drawing, null, false), k = add(drawing, startsAs(drawing, level.id, [a, settle({ x: a.x + w / 10, y: a.y }, drawing, a, false)])); setTool(null); setSel(k); } } : {}),
    }, does = keys[e.key];
    if (does) { e.preventDefault(); does(); }
  };

  // As they are right now, with the one in hand where it is: the walls open around it, and light goes through it, while it's dragged.
  const inHand = drag?.moved && place && (drag.kind === "grip" || drag.kind === "move") ? { key: drag.key, place } : null;
  const shown = pieces.map((p) => { const l = lineOf(of(p), p); return { p, k: of(p), line: inHand && "line" in inHand.place && inHand.key === p.key ? inHand.place.line : l, ...stateOf(of(p), p) }; }).flatMap((x) => (x.line ? [{ ...x, line: x.line }] : []));
  /** What a hazard stops, and how far its harm gets, by its effects as they are now. */
  const byId = new Map(fx.effects.map((x) => [x.id, x])), hazardAt = (k: Kind, p: Pick<Piece, "values">) => effectsAt(k.blanks, p.values, byId, effects.blocking);
  const ghost = drag?.kind === "draw" && place && "line" in place && drawing ? place.line : null, inWalls = [...shown.filter((x) => goesIn(x.k)).map((x) => x.line), ...(ghost && goesIn(drawing!) ? [ghost] : [])];
  const marks = useMemo((): Mark[] => [...others, ...shown.map((x) => ({ id: x.p.key, name: "", at: x.line[0]!, line: x.line, blocks: x.blocks })), ...pieces.flatMap((p) => { const k = of(p), area = !p.in && (k.layer === "Hazards" || k.layer === "Terrain") && (inHand?.key === p.key && "area" in inHand.place ? inHand.place.area : shownArea(p)), { blocks } = k.layer === "Hazards" ? hazardAt(k, p) : stateOf(k, p); return area && blocks.length ? [{ id: p.key, name: "", at: area, area, blocks }] : []; })], [others, pieces, place, fx.effects]); // eslint-disable-line react-hooks/exhaustive-deps
  const cuts = useMemo(() => new Map(others.flatMap((m) => { const cut = m.area && cutOff(m.area, m.stoppedBy, marks); return cut ? [[m.id, cut] as const] : []; })), [others, marks]);
  const drawn = drag?.kind === "draw" && place && "area" in place && drawing ? place.area : null, as = drawn && lighting ? like() : null;
  const lamps = [...pieces.filter((p) => of(p).area && of(p).layer === "Lighting").map((p) => { const k = of(p), at = inHand?.key === p.key && "area" in inHand.place ? inHand.place.area : shownArea(p), parts = partsOf(p, pieces, k.parts); return { key: p.key, p, k, area: at, light: lightIn(k.blanks, p.values, parts.flatMap((e) => effectIn(of(e).does, of(e).blanks, e.values) ?? [])), stops: stopsOf(k) }; }),
    ...(drawn && lighting ? [{ key: "drawn", p: null, k: drawing!, area: drawn, light: lightIn(drawing!.blanks, as?.values ?? {}, as ? partsOf(as, pieces, drawing!.parts).flatMap((e) => effectIn(of(e).does, of(e).blanks, e.values) ?? []) : []), stops: stopsOf(drawing!) }] : [])];
  /** Where one is now, in hand or not. */
  const areaNow = (p: Piece) => (inHand?.key === p.key && "area" in inHand.place ? inHand.place.area : drawn && aim && !tool && p.key === part ? drawn : shownArea(p));
  const source = twin() ?? areaKind?.copies.find((c) => c.id === copy) ?? { values: {} };
  const dangers = [...pieces.filter((p) => !p.in && of(p).layer === "Hazards").map((p) => { const k = of(p); return { key: p.key, p: p as Piece | null, k, area: areaNow(p), sort: sortOf(k, p), reach: hazardAt(k, p).reach, triggers: partsOf(p, pieces, k.parts).map((t) => ({ p: t, area: areaNow(t) })) }; }),
    ...(drawn && hazards && tool ? [{ key: "drawn", p: null, k: drawing!, area: drawn, sort: sortOf(drawing!, source), reach: hazardAt(drawing!, source).reach, triggers: [] }] : [])];
  /** What it's told and drawn as: its sort, or what it is when that isn't said. */
  const asGround = (p: Piece) => sortOf(of(p), p) ?? kindName(of(p)), soil = pieces.filter((p) => of(p).layer === "Terrain").flatMap((p) => { const area = areaNow(p); return area ? [{ p, area, sort: asGround(p) }] : []; });
  const covers = Map.groupBy([...soil, ...(drawn && terrain ? [{ area: drawn, sort: sort ? nice(asWords(sort)) : kindName(drawing!) }] : [])], (g) => g.sort);
  const reach = useMemo(() => new Map(dangers.map((d) => [d.key, d.area && cutEach(d.area, d.reach, marks.filter((m) => m.id !== d.key))])), [pieces, place, marks, copy, fx.effects]); // eslint-disable-line react-hooks/exhaustive-deps
  /** What the grips are on: the open trigger, a hazard's or a discovery's, or else the chosen light or hazard. */
  const held = (areas || opened) && !drawing && picked && of(picked).area ? { key: picked.key, area: areaNow(picked) } : null;
  // Worked out again only when how something's lit has changed, and not as a name is typed.
  const litNow = JSON.stringify(lamps.flatMap((l) => (l.area && l.light && !l.light.off ? [{ ...l.light, off: undefined, id: l.key, area: l.area, cut: cutOff(l.area, l.stops, marks) }] : []))), lights = useMemo(() => JSON.parse(litNow) as Parameters<typeof LevelLight>[0]["lights"], [litNow]);
  const count = (l: Layer) => (l === "Tokens" ? tokens.here.length : l === "Discoveries" ? finds.here.length : HERE[l] ? pieces.filter((p) => !p.in && of(p).layer === l).length : others.filter((m) => layerOf(m) === l).length), says = layer ? HERE[layer] : undefined, mine = pieces.filter((p) => !p.in && of(p).layer === layer);
  const middle = ghost && { x: (ghost[0]!.x + ghost[1]!.x) / 2, y: (ghost[0]!.y + ghost[1]!.y) / 2 };

  /** The starting area, as it's drawn or as it is. */
  const begun = drag?.kind === "start" ? (place && "area" in place ? place.area : null) : begin?.area ?? null;

  /** What a hazard or some terrain is set to. */
  const areaSettings = (p: Piece) => <HazardSettings key={p.key} now={() => find(p.key)?.values ?? p.values} effects={of(p).layer === "Hazards" ? having : undefined} p={p} k={of(p)} triggers={partsOf(p, pieces, of(p).parts)} of={of} kinds={partKinds} open={part} toggle={(t) => { openPart(part === t ? null : t); setAim(null); setTool(null); }} tool={tool ? null : aim} draw={(s) => { setTool(null); setAim(aim === s ? null : s); setHidden((h) => { const n = new Set(h); n.delete("Hazards"); return n; }); }}
    unit={unit} home={homeOf(scope)} media={media} worldId={scope.worldId} change={change} add={(k) => { setTool(null); setSel(p.key, addOne(p.key, k, Object.fromEntries(k.blanks.map((b) => [b.key, b.starts])))); }} remove={remove} shapes={SHAPES} />;
  const hazard = hazards ? pieces.find((p) => p.key === sel && !p.in) : undefined;
  return (
    <div className="relative h-full min-h-[560px] overflow-hidden bg-map-ground" style={backdrop && !hidden.has("Background") ? { background: inTheDark(backdrop, hidden.has("Lighting") ? 1 : dark) } : undefined}>
      <svg ref={svg} viewBox={view.viewBox} preserveAspectRatio="xMidYMid meet" role="application" tabIndex={design ? -1 : 0} onKeyDown={key} onPointerDown={down} onPointerMove={over} onPointerUp={up} onPointerLeave={() => setGhostAt(null)} onPointerCancel={() => { if (drag?.kind === "guide" && drag.does === "size") setTrial(null); setDrag(null); setPlace(null); }} onContextMenu={(e) => e.preventDefault()}
        aria-label={`The map of ${level.name}. Scroll or press plus and minus to zoom, drag with the right button or use the arrows to pan, 0 for the whole map.${drawing ? ` ${shape ? "Click or drag to add" : "Drag to draw"} a ${kindName(drawing).toLowerCase()}, or press Enter for one in the middle.` : ""}`}
        style={url ? undefined : { visibility: "hidden" }} className={`absolute bottom-0 left-[224px] top-[98px] h-[calc(100%-98px)] touch-none select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber ${layer ? "w-[calc(100%-544px)]" : "w-[calc(100%-224px)]"} ${drawing || picking || starting || putting || laying ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"}`}>
        {image && backdrop && !hidden.has("Background") && <rect width={W} height={H} fill={backdrop} />}
        {image && !hidden.has("Map") && <image href={url!} width={W} height={H} preserveAspectRatio="none" />}
        {image && !hidden.has("Lighting") && <LevelLight lights={lights} without={dark} width={W} height={H} />}
        {image && !!px && others.map((m) => {
          const its = layerOf(m), mine = !!its && its === layer;
          if (its && hidden.has(its)) return null;
          return (
            <g key={m.id} className="pointer-events-none">
              {m.area ? <Outline area={m.area} cut={cuts.get(m.id)} px={px} className={m.ground ? "fill-fg/15 stroke-fg/60" : "fill-amber/20 stroke-amber"} /> : <circle cx={m.at.x} cy={m.at.y} r={13 * px} strokeWidth={3 * px} className="fill-surface-1 stroke-amber" />}
              {(mine || !m.area) && <text transform={`translate(${m.at.x} ${m.at.y}) scale(${px})`} y={m.area ? 4 : 28} textAnchor="middle" fontSize={12} fontWeight={600} strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: "stroke" }} className="fill-fg stroke-surface-1">{m.name}</text>}
            </g>
          );
        })}
        {image && !!px && !hidden.has("Terrain") && [...covers].map(([is, of]) => <Ground key={is} sort={is} areas={of.map((g) => g.area)} px={px} width={W} height={H} />)}
        {image && !!px && !hidden.has("Hazards") && dangers.map((d) => d.area && <g key={d.key} data-hazard={d.key} className="pointer-events-none"><HazardArea area={d.area} cut={reach.get(d.key) ?? null} color={colorOf(d.sort)} px={px} /></g>)}
        {image && !!px && !hidden.has("Structure") && <>
          {[...shown].sort((a, b) => Number(goesIn(a.k)) - Number(goesIn(b.k))).map(({ p, k, line: l, open, locked }) => (
            <g key={p.key} data-piece={structures ? p.key : undefined} className={structures && !drawing ? "cursor-pointer" : undefined}>
              <title>{calledIn(k, p)}</title>
              <StructureMark line={l} drawn={k.built === "wall" ? drawnOf(l, inWalls) : [l]} built={k.built} open={open} locked={locked} px={px} on={structures && p.key === sel} />
            </g>
          ))}
          {ghost && <g className="pointer-events-none"><StructureMark line={ghost} drawn={drawing!.built === "wall" ? drawnOf(ghost, inWalls) : [ghost]} built={drawing!.built} px={px} faint /></g>}
          {/* Where lines end, so that the next can meet them. */}
          {drawing && structures && shown.flatMap((x) => gripsOn(x.line).map((g) => <circle key={x.p.key + g.grip} cx={g.at.x} cy={g.at.y} r={4 * px} fill="#fff" stroke="#1b1307" strokeWidth={1.5 * px} className="pointer-events-none" />))}
          {structures && !drawing && shown.filter((x) => x.p.key === sel).flatMap((x) => gripsOn(x.line).map((g) => <g key={g.grip} data-piece={x.p.key} data-grip={g.grip} className="cursor-crosshair"><circle cx={g.at.x} cy={g.at.y} r={12 * px} fill="transparent" /><circle cx={g.at.x} cy={g.at.y} r={7 * px} fill="#ffc400" stroke="#1b1307" strokeWidth={2 * px} /></g>))}
          <Lands lands={lands} W={W} H={H} px={px} unit={unit} />
          {middle && <g transform={`translate(${middle.x} ${middle.y}) scale(${px})`} className="pointer-events-none"><rect x={-34} y={-42} width={68} height={24} rx={6} className="fill-canvas" /><text y={-25} textAnchor="middle" fontSize={13} fontWeight={600} className="fill-fg">{far(lengthOf(ghost!), unit)}</text></g>}
        </>}
        {image && !!px && lighting && lamps.map((l) => { const on = l.key === sel || !l.p; return l.area && (
          <g key={l.key}>
            {on && <g className="pointer-events-none" strokeDasharray={`${8 * px} ${6 * px}`}><Outline area={l.area} px={px * 0.7} color="#ffc400" className="fill-none" /></g>}
            <g data-piece={l.p ? l.key : undefined} className={drawing ? undefined : "cursor-pointer"}>{l.p && <title>{calledIn(l.k, l.p)}</title>}<LightMark at={l.area} color={l.light?.color} px={px} on={on} off={!!l.light?.off} /></g>
          </g>); })}
        {/* What sets a hazard off is joined to it, middle to middle, whether it's chosen or not (Loren, 2026-12-30). */}
        {image && !!px && !hidden.has("Hazards") && <g className={hazards ? undefined : "pointer-events-none"}>
          {dangers.flatMap((d) => d.triggers.map((t) => d.area && t.area && <Tie key={t.p.key} from={t.area} to={d.area} px={px} on={d.key === sel} />))}
          {dangers.flatMap((d) => d.triggers.map((t) => t.area && <g key={t.p.key} data-piece={hazards ? t.p.key : undefined} className={hazards && !drawing ? "cursor-pointer" : undefined}><title>{calledIn(of(t.p), t.p)}</title><TriggerMark area={t.area} px={px} on={hazards && t.p.key === part} /></g>))}
          {dangers.map((d) => { const on = hazards && (d.key === sel || !d.p); return d.area && (
            <g key={d.key}>
              {on && !part && <g className="pointer-events-none" strokeDasharray={`${8 * px} ${6 * px}`}><Outline area={d.area} px={px * 0.7} color="#ffc400" className="fill-none" /></g>}
              <g data-piece={hazards && d.p ? d.key : undefined} className={hazards && !drawing ? "cursor-pointer" : undefined}>{d.p && <title>{calledIn(d.k, d.p)}</title>}<HazardMark at={middleOf(d.area)} color={colorOf(d.sort)} px={px} on={on} /></g>
            </g>); })}
        </g>}
        {image && !!px && terrain && [...soil.filter((g) => g.p.key !== sel), ...soil.filter((g) => g.p.key === sel)].map(({ p, area }) => { const k = of(p), name = nameKey(k), own = name && String(p.values[name] ?? "").trim(); return (
          <g key={p.key} data-piece={p.key} className={drawing ? undefined : "cursor-pointer"}>
            <title>{calledIn(k, p)}</title><GroundHold area={area} name={own || asGround(p)} px={px} />
            {p.key === sel && <g className="pointer-events-none" strokeDasharray={`${8 * px} ${6 * px}`}><Outline area={area} px={px * 0.7} color="#ffc400" className="fill-none" /></g>}
          </g>); })}
        {image && !!px && !hidden.has("Discoveries") && <>
          {finding && sel && finds.triggersOf(sel).map((f) => { const p = finds.triggerAt(f.key)!, area = areaNow(p); return area && <g key={f.key} data-piece={f.key} className={drawing || laying ? "pointer-events-none" : "cursor-pointer"}><title>{calledIn(of(p), p)}</title><TriggerMark area={area} px={px} on /></g>; })}
          {[...finds.here.filter((f) => f.key !== sel), ...finds.here.filter((f) => f.key === sel)].map((f) => (
            <g key={f.key} data-find={f.key} className={!finding || laying ? "pointer-events-none" : "cursor-pointer"}><title>{finds.called(f)}</title><FindMark at={drag?.kind === "find" && drag.key === f.key && place && "at" in place ? place.at : f.at} sort={finds.kind(f.is)!.sort as Sort} name={finds.called(f)} px={px} on={finding && f.key === sel} /></g>))}
          {laying && ghostAt && <g className="pointer-events-none"><FindMark at={ghostAt} sort={adding!.sort} name={"thing" in laying ? laying.name : nice(asWords(laying.name))} px={px} faint /></g>}
        </>}
        {image && !!px && !hidden.has("Tokens") && <>
          {begun && <g data-start="" className="pointer-events-none"><Outline area={begun} px={px} color="#6fbf8f" className="fill-none" /><text transform={`translate(${middleOf(begun).x} ${middleOf(begun).y}) scale(${px})`} textAnchor="middle" fontSize={12} fontWeight={600} strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: "stroke" }} className="fill-fg stroke-surface-1">Starting area</text></g>}
          {[...tokens.here.filter((t) => t.key !== sel), ...tokens.here.filter((t) => t.key === sel)].map((t) => { const name = nameOf(tokens.kin(t.is), t.values); return (
            <g key={t.key} data-token={t.key} className={!casting || putting || starting ? "pointer-events-none" : "cursor-pointer"}><title>{name}</title><TokenMark at={drag?.kind === "token" && drag.key === t.key && place && "at" in place ? place.at : t.at} r={space / 2} px={px} name={name} url={assets.find((a) => a.id === t.art)?.url} on={casting && t.key === sel} /></g>); })}
          {putting && ghostAt && <g className="pointer-events-none"><TokenMark at={ghostAt} r={space / 2} px={px} name={putting.name} url={assets.find((a) => a.id === putting.art)?.url} faint /></g>}
        </>}
        {/* Over all of them, so that none is in the way of the chosen one's. */}
        {image && !!px && held?.area && [held].flatMap((l) => [...gripsOf(l.area!, 26 * px).map((g) => ({ ...g, id: g.grip as string })), ...(l.area!.shape === "cone" ? [{ grip: "side", id: "side other", at: cornersOf(l.area!)[1]!, does: "Widen or narrow" }] : [])].map((g) => <g key={g.id} data-piece={l.key} data-grip={g.id} className={g.grip === "turn" ? "cursor-grab" : "cursor-crosshair"}><title>{g.does}</title><circle cx={g.at.x} cy={g.at.y} r={12 * px} fill="transparent" /><circle cx={g.at.x} cy={g.at.y} r={7 * px} fill="#ffc400" stroke="#1b1307" strokeWidth={2 * px} /></g>))}
        {image && !!px && mapping && <TokenGuide at={token} r={space / more / 2} px={px} words={far(space, unit)} nudge={(x, y) => setGuide((g) => { const to = inside({ x: (g.x * W) + x, y: (g.y * H) + y }); return { x: to.x / W, y: to.y / H }; })} />}
        {drawn && <g transform={`translate(${drawn.x} ${drawn.y}) scale(${px})`} className="pointer-events-none"><rect x={-34} y={-50} width={68} height={24} rx={6} className="fill-canvas" /><text y={-33} textAnchor="middle" fontSize={13} fontWeight={600} className="fill-fg">{far(drawn.radius ?? drawn.length!, unit)}</text></g>}
      </svg>
      {!url && <DropPicture getting={getting} className={`bottom-10 left-[264px] top-[138px] ${layer ? "right-[360px]" : "right-10"}`} />}
      {bar && image && <div className="pointer-events-none absolute bottom-5 left-[244px] rounded-[6px] bg-surface-1/95 px-2 py-1.5 text-small text-fg"><div aria-hidden="true" className="mb-1 h-1.5 border-x border-b border-fg" style={{ width: (bar * perUnit) / more }} />{far(bar, unit)}</div>}

      <LevelSide area={area} layer={layer} hidden={hidden} count={count} toggle={(l) => setHidden((h) => { const n = new Set(h); if (!n.delete(l)) n.add(l); return n; })}
        open={(l) => { setDesign(null); setLayer(layer === l ? null : l); setTool(null); setPicking(false); setNote(null); setSel(null); setClearing(false); setQuery(""); setCopy(""); setAreaIs(null); setOffer(null); setGhostAt(null); setStarting(null); setAdding(null); setJustPut(null); }} />
      <LevelHead way={way} wide={!layer}><LevelName scope={scope} level={level} way={way} settled={() => tail.current} problem={setNote} save={(name) => queue(async () => { const r = await saveField(scope, level.id, level.named!, name); if (!r.ok) setNote(r.message); })} /></LevelHead>

      {layer && (
        <aside aria-label={layer} inert={!!design} className="absolute inset-y-0 right-0 flex w-80 flex-col overflow-hidden border-l border-line-subtle bg-surface-1">
          {(layer !== "Discoveries" || !url) && !hazard && <h2 className="m-0 px-4 pb-3 pt-3 text-heading text-fg">{layer}</h2>}
          {hazard && url ? <Step title={kindName(of(hazard))} from="Hazards" back={() => { setSel(null); setTool(null); setAim(null); }} action={<button type="button" onClick={() => remove(hazard.key)} className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-small text-danger">Remove</button>}>{areaSettings(hazard)}{note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}</Step>
            : layer === "Discoveries" && url ? <FindSettings finds={finds} effects={having} trigger={{ open: part, show: (k) => { openPart(k); setAim(null); }, kind: (is) => kind.get(is), tool: aim, draw: (s) => { setAim(aim === s ? null : s); setHidden((h) => { const n = new Set(h); n.delete("Discoveries"); return n; }); }, unit, shapes: SHAPES }} sel={sel} pick={(k) => { setSel(k); setAdding(null); setJustPut(null); setNote(null); }} adding={adding} add={(w) => { setAdding(w); setGhostAt(null); setSel(null); setNote(null); setHidden((h) => { const n = new Set(h); n.delete("Discoveries"); return n; }); }} campaign={!!scope.campaignId} level={level.id} library={{ worldId: scope.worldId, assets, added: (a) => setAssets((all) => [a, ...all]) }} home={homeOf(scope)} fresh={justPut} note={note} />
            : layer === "Map" ? <MapSettings getting={getting} pictures={assets.filter((a) => a.kind === "image")} picture={picture} choose={(a) => show(a.id)} clear={() => show(null)} across={trial ?? W} image={image} space={space} unit={unit} measure={measure} note={note} /> : layer === "Background" ? givenBackdrop ? <BackgroundSettings color={backdrop} set={tint} picking={picking} pick={url ? (on) => { setPicking(on); setNote(null); } : undefined} note={note} /> : <p className="m-0 px-4 text-small text-fg-secondary">This world’s system has no background color for a level yet. Open the system once, and it does.</p> : layer === "Tokens" && url ? <TokenSettings tokens={tokens} sel={sel} pick={(k) => { setSel(k); setOffer(null); setStarting(null); }} offer={offer} choose={(id) => { setOffer(id); setSel(null); setStarting(null); setHidden((h) => { const n = new Set(h); n.delete("Tokens"); return n; }); }} campaign={!!scope.campaignId} level={level.id} assets={assets} added={(a) => setAssets((all) => [a, ...all])} worldId={scope.worldId} home={homeOf(scope)} note={note}
            start={begin && { drawn: !!begin.area, elsewhere: begin.elsewhere, tool: starting, draw: (s) => { setStarting(starting === s ? null : s); setOffer(null); setSel(null); setHidden((h) => { const n = new Set(h); n.delete("Tokens"); return n; }); }, remove: () => startIn(null) }} /> : !url && (says || layer === "Tokens" || layer === "Discoveries") ? <p className="m-0 px-4 text-small text-fg-secondary">This level has no picture to work on yet. Drop one here, or choose one in the Map layer.</p> : !says ? null : <>
            <div className="flex flex-col gap-2.5 border-b border-line-subtle px-4 pb-3.5">
              {layer === "Lighting" && givenDark && <Illumination label={givenDark.label} value={dark} set={darken} />}
              {says.shapes && !!tools.length && <h3 className={`m-0 text-small font-semibold text-fg-secondary ${layer === "Lighting" ? "mt-1" : ""}`}>{terrain ? "Add terrain" : `Add a ${says.one}`}</h3>}
              {says.shapes && tools.length > 1 && <Select aria-label="What it is" value={areaKind?.is ?? ""} onChange={(e) => { setAreaIs(e.target.value); setCopy(""); }}>{tools.map((k) => <option key={k.is} value={k.is}>{kindName(k)}</option>)}</Select>}
              {sorts && !!sorts.choices.length && <Field id="ground-type" label={nice(asWords(sorts.label))}><Select value={sort ?? ""} onChange={(e) => setGround(e.target.value)}>{sorts.choices.map((c) => <option key={c} value={c}>{nice(asWords(c))}</option>)}</Select></Field>}
              {layer === "Hazards" && areaKind && !!(areaKind.copies.length || mine.some((p) => p.is === areaKind.is)) && <Field id="start-from" label="Start from"><Select value={copy} onChange={(e) => setCopy(e.target.value)}>
                <option value="">A new {kindName(areaKind).toLowerCase()}</option>
                {areaKind.copies.map((c) => <option key={c.id} value={c.id}>A copy of {c.name}</option>)}
                {mine.filter((p) => p.is === areaKind.is).map((p) => <option key={p.key} value={p.key}>A copy of {calledIn(areaKind, p)}, here</option>)}
              </Select></Field>}
              <div className="grid grid-cols-2 gap-2">
                {(says.shapes ? (tools.length ? SHAPES.map(([id, name]) => ({ id: id as string, name, full: !!areaKind?.full, icon: <ShapeIcon shape={id} /> })) : []) : tools.map((k) => ({ id: k.is, name: kindName(k), full: k.full, icon: <span aria-hidden="true" className="h-[5px] w-4 shrink-0 rounded-full" style={{ background: toneOf(k.built) }} /> }))).map((t) => <button key={t.id} type="button" aria-pressed={tool === t.id} disabled={t.full} onClick={() => { setTool(tool === t.id ? null : t.id); if (!says.shapes) setCopy(""); setSel(null); setHidden((h) => { const n = new Set(h); n.delete(layer); return n; }); }} className={`flex h-10 min-w-0 cursor-pointer items-center gap-2 rounded-[6px] border px-2.5 text-left text-small font-semibold text-fg disabled:cursor-default disabled:opacity-45 ${tool === t.id ? "border-amber bg-amber-tint" : "border-line bg-surface-2"}`}>{t.icon}<span className="truncate">{t.name}</span></button>)}
              </div>
              <p className="m-0 min-h-[54px] text-small text-fg-secondary">{!tools.length ? `This system has nothing to ${layer === "Lighting" ? "light a level with" : layer === "Hazards" ? "endanger a level with" : layer === "Terrain" ? "cover the ground with" : "draw on a level"}.` : layer === "Terrain" ? shape ? `Drag from ${shape === "circle" ? "its middle" : shape === "rectangle" ? "corner to corner" : "where it starts"} to say how much ground it covers. Then draw another: the shape stays on.` : `Choose ${sorts ? "a type and a shape" : "a shape"} to draw, or click some terrain on the map to change it.` : layer === "Hazards" ? shape && tool ? `Drag from ${shape === "circle" ? "its middle" : shape === "rectangle" ? "corner to corner" : "where it starts"} to draw it, or click to put one there.` : "Choose a shape to draw, or click a hazard or a trigger on the map to change it." : shape ? `${shape === "rectangle" ? "Click to put a light there, or drag from corner to corner to say how much it lights." : `Click to put a light there, or drag from ${shape === "circle" ? "its middle" : "where it is"} to say how far it reaches.`}${copy ? "" : " Then add another: each starts like the last one."}` : drawing ? goesIn(drawing) ? `Drag along a wall to put a ${kindName(drawing).toLowerCase()} in it. The wall opens around it.` : `Drag to draw a ${kindName(drawing).toLowerCase()}, then another. Ends that meet are joined. Hold Shift for a straight line.` : layer === "Lighting" ? "Choose a shape of light to add, or click a light on the map to change it." : "Choose what to draw, or click something on the map to change it. Shift-click a line to break it in two."}</p>
              {(structures || lighting) && !!drawing?.copies.length && <Select aria-label="Copy of" value={copy} onChange={(e) => setCopy(e.target.value)}><option value="">A new {kindName(drawing).toLowerCase()}</option>{drawing.copies.map((c) => <option key={c.id} value={c.id}>A copy of {c.name}</option>)}</Select>}
              {!!mine.length && (clearing ? (
                <div role="alertdialog" aria-label={`Clear ${says.all}`} className="flex flex-col gap-2.5 rounded-[6px] bg-danger-tint p-3">
                  <p className="m-0 text-small text-fg">Clear {mine.length === 1 ? `the 1 ${says.one}` : `all ${mine.length} ${says.many ?? says.all}`} on this level? This can’t be undone.</p>
                  <div className="flex gap-2"><Button kind="danger" onClick={clear}>Clear {mine.length === 1 ? "it" : "them all"}</Button><Button autoFocus onClick={() => setClearing(false)}>Keep {mine.length === 1 ? "it" : "them"}</Button></div>
                </div>
              ) : <Button kind="danger" className="w-full" onClick={() => { setClearing(true); setSel(null); setTool(null); }}>Clear {says.all}</Button>)}
              {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
            </div>
            <Rows key={layer} says={says} pieces={mine} of={of} sel={sel} query={query} setQuery={setQuery} pick={(k) => { setSel(k === sel ? null : k); if (layer === "Lighting") last.current = k; setTool(null); }}
              icon={(p) => { if (of(p).layer === "Terrain") return <span aria-hidden="true" className="ml-2.5 h-3.5 w-3.5 shrink-0 rounded-[3px]" style={{ background: lookOf(asGround(p)).color }} />; const d = dangers.find((x) => x.p === p); if (d) return <span aria-hidden="true" className="ml-2.5 h-3.5 w-3.5 shrink-0 rounded-[3px]" style={{ background: colorOf(d.sort) }} />; const l = lamps.find((x) => x.p === p); return l ? <LightSwitch color={l.light?.color} on={!l.light?.off} name={calledIn(l.k, p)} flip={(() => { const b = l.k.blanks.find((x) => x.light === "on"); return b && ((on: boolean) => change(p.key, { ...p.values, [b.key]: on })); })()} /> : null; }}
              size={(p) => { if (of(p).layer === "Terrain") { const k = of(p), at = areaOf(k, p), name = nameKey(k), own = name && String(p.values[name] ?? "").trim(); return terrainWords(!own ? at && areaWords(at, (n) => far(n, unit)) : sortOf(k, p) ?? (tools.length > 1 ? kindName(k) : null), at, stateOf(k, p).blocks); } const d = dangers.find((x) => x.p === p); if (d) return hazardWords(d.sort, d.area, d.triggers.length); const l = lamps.find((x) => x.p === p), line = lineOf(of(p), p); return l ? lightWords(l.area, l.light, (n) => far(n, unit)) : line ? far(lengthOf(line), unit) : "not drawn"; }}>
              {(p) => of(p).layer === "Terrain" ? areaSettings(p) : of(p).area ? <LightSettings key={p.key} p={p} k={of(p)} area={areaOf(of(p), p)} parts={partsOf(p, pieces, of(p).parts)} of={of} effects={partKinds} unit={unit} home={homeOf(scope)} media={media} worldId={scope.worldId} change={change} add={(k, from) => addOne(p.key, k, { ...Object.fromEntries(k.blanks.map((b) => [b.key, b.starts])), ...from?.values }, from)} remove={remove} /> : <Settings key={p.key} p={p} k={of(p)} unit={unit} home={homeOf(scope)} change={(v, soon) => change(p.key, v, soon)} remove={() => remove(p.key)} leadsTo={leadsTo} way={ways.find((w) => w.id === p.thing?.id)} newLevel={newLevel}
                media={media} worldId={scope.worldId} make={async (values) => { const r = await addHeld(scope, { in: newLevel!.in, is: newLevel!.is, values }); if (!r.ok) return r.message; const to = of(p).blanks.find((b) => b.leads === "to")!, is = find(p.key); if (is) change(p.key, { ...is.values, [to.key]: r.value.id }); return null; }}
                back={async (b) => { await tail.current; const r = await putBack(scope, b); if (!r.ok) return setNote(r.message); router.push(`${homeOf(scope)}/things/${b.in.thing}/map?on=${r.value.id}`); }} />}
            </Rows>
          </>}
        </aside>
      )}
      {design && <EffectInPlace className="absolute inset-y-0 left-[224px] right-0 z-20" {...fx} first={design.first} fresh={design.fresh} made={design.made} opened={design.chosen} back={{ to: design.from, go: () => setDesign(null) }} />}
      {image && <div className={`absolute bottom-5 ${layer ? "right-[340px]" : "right-5"}`}><ZoomControls view={view} /></div>}
      {note && ((!says && layer !== "Tokens" && layer !== "Discoveries") || !url) && layer !== "Map" && layer !== "Background" && <p role="alert" className="absolute left-1/2 top-[118px] m-0 -translate-x-1/2 rounded-[8px] border border-line bg-surface-1 px-4 py-2 text-small text-danger">{note}</p>}
    </div>
  );
}

/** What's on the level, by what it is and then its name, with the chosen one's settings open in its place. */
function Rows({ says, pieces, of, sel, query, setQuery, pick, icon, size, children }: { says: { one: string; all: string; none: string }; pieces: Piece[]; of: (p: Piece) => Kind; sel: string | null; query: string; setQuery: (q: string) => void; pick: (key: string) => void; /** What a light, a hazard or ground has before its name. */ icon: (p: Piece) => ReactNode; size: (p: Piece) => string; children: (p: Piece) => ReactNode }) {
  const list = useRef<HTMLUListElement>(null), was = useRef<{ key: string | null; name: string }>({ key: null, name: "" });
  useEffect(() => { if (sel) list.current?.querySelector(`[data-row="${sel}"]`)?.scrollIntoView({ block: "nearest" }); }, [sel]);
  const chosen = pieces.find((p) => p.key === sel), called = (p: Piece) => calledIn(of(p), p);
  // One that's being named keeps its place until it's let go.
  if (was.current.key !== sel) was.current = { key: sel, name: chosen ? called(chosen) : "" };
  const by = (p: Piece) => (p.key === sel ? was.current.name : called(p)), asked = query.trim().toLowerCase();
  const found = pieces.filter((p) => p.key === sel || called(p).toLowerCase().includes(asked)).map((p, i) => ({ p, i })).sort((a, b) => by(a.p).localeCompare(by(b.p)) || a.i - b.i).map((x) => x.p);
  return <>
    <div className="px-4 pb-1.5 pt-3"><h3 className="m-0 mb-1.5 text-small font-semibold text-fg-secondary">On this level</h3><Input type="search" aria-label={`Search ${says.all}`} placeholder={`Search ${says.all}`} value={query} onChange={(e) => setQuery(e.target.value)} /></div>
    <ul ref={list} className="m-0 min-h-0 flex-1 list-none overflow-auto px-2 pb-3 pt-1">
      {!pieces.length && <li className="px-2 text-small text-fg-secondary">{says.none}</li>}
      {!!pieces.length && !found.length && <li className="px-2 text-small text-fg-secondary">No {says.one} matches that.</li>}
      {found.map((p) => { const k = of(p), on = p.key === sel, before = icon(p); return (
        <li key={p.key} data-row={p.key} className={`rounded-[6px] ${on ? "outline outline-1 -outline-offset-1 outline-amber" : ""}`}>
          <div className="flex items-center">{before}<button type="button" aria-expanded={on} onClick={() => pick(p.key)} className="flex h-9 min-w-0 flex-1 cursor-pointer items-center gap-2.5 border-0 bg-transparent px-2 text-left text-small text-fg">{!before && <span aria-hidden="true" className="h-[5px] w-4 shrink-0 rounded-full" style={{ background: toneOf(k.built) }} />}<span className="min-w-0 flex-1 truncate">{called(p)}</span><span className="shrink-0 text-fg-secondary">{size(p)}</span></button></div>
          {on && children(p)}
        </li>); })}
    </ul>
  </>;
}

/** The settings of one that's on the level: each is saved as it's changed. */
function Settings({ p, k, home, change, remove, leadsTo, way, newLevel, media, worldId, make, back }: {
  p: Piece; k: Kind; unit: string; home: string; change: (values: HeldThing["values"], soon?: boolean) => void; remove: () => void; leadsTo: Choice[]; way: Way | undefined; newLevel: NewLevel | null; media: MediaAsset[]; worldId: string;
  /** Makes a level for it to lead to, or says why it couldn't. */ make: (values: HeldThing["values"]) => Promise<string | null>; back: (b: NonNullable<Way["back"]>) => Promise<void>;
}) {
  const v = p.values, at = (b: HeldBlank) => v[b.key] ?? b.starts, id = (b: HeldBlank) => `set-${b.key}`, name = nameKey(k), [making, setMaking] = useState(false), [busy, setBusy] = useState(false);
  const [assets, setAssets] = useState(media), library: Media = { worldId, assets, added: (a) => setAssets((all) => [a, ...all]) };
  const openable = k.blanks.find((b) => b.shuts === "openable"), can = canOpen(k, p), fixed = !!openable && !can;
  const yes = k.blanks.filter((b) => b.type === "yes-no" && !b.many && !b.keys && !b.leads), order = (b: HeldBlank) => (b.shuts === "openable" ? 0 : b.opens ? 1 : b.shuts === "locked" ? 2 : 3);
  const to = k.blanks.find((b) => b.leads === "to"), both = k.blanks.find((b) => b.leads === "both"), rest = k.blanks.filter((b) => b.key !== name && b.type !== "yes-no" && plainly(b)), more = k.blanks.some((b) => b.key !== k.line && b.leads === undefined && !b.keyed && !plainly(b));
  const check = (label: string, on: boolean, flip: (on: boolean) => void, off = false, key?: string) => <label key={key} className={`flex items-center gap-2 text-small text-fg ${off ? "opacity-45" : "cursor-pointer"}`}><input type="checkbox" className={CHECK} checked={on} disabled={off} onChange={(e) => flip(e.target.checked)} />{label}</label>;
  return (
    <div className="flex flex-col gap-3 px-2.5 pb-3 pt-1">
      {name && k.built !== "wall" && <Field id="set-name" label="Name"><Input value={String(v[name] ?? "")} maxLength={120} onChange={(e) => change({ ...v, [name]: e.target.value || null }, true)} /></Field>}
      {!!yes.length && <div className="flex flex-wrap gap-x-5 gap-y-2">{yes.sort((a, b) => order(a) - order(b)).map((b) => <span key={b.key} className={b.shuts === "openable" ? "w-full" : ""}>{check(b.shuts === "openable" ? "Can be opened" : b.label, b.shuts === "openable" ? can : at(b) === true && !(fixed && order(b) < 3), (on) => change(flipped(k, v, b, on)), fixed && (order(b) === 1 || order(b) === 2))}</span>)}</div>}
      {to && <>
        <Field id={id(to)} label="Leads to"><Select value={making ? "new" : String(v[to.key] ?? "")} onChange={(e) => { const x = e.target.value; setMaking(x === "new"); if (x !== "new") change({ ...v, [to.key]: x || null }); }}><option value="">Choose a level</option>{leadsTo.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}{newLevel && <option value="new">A new level</option>}</Select></Field>
        {making && newLevel && <Fresh of={newLevel} library={library} busy={busy} add={async (values) => { setBusy(true); const problem = await make(values).catch(() => "The level wasn’t added. Try again."); setBusy(false); if (!problem) setMaking(false); return problem; }} />}
        {both && check("Goes both ways", at(both) !== false, (on) => change({ ...v, [both.key]: on }))}
        {way?.out === "missing" && way.to && !making && <p className="m-0 flex flex-col items-start gap-2 text-small text-fg-secondary"><span><strong className="text-danger">The way back from {way.to.name} is missing.</strong></span>{way.back && <Button disabled={busy} onClick={async () => { setBusy(true); await back(way.back!); setBusy(false); }}>Add it at the same position</Button>}</p>}
        {way?.by && way.to && <p className="m-0 text-small text-fg-secondary">Comes out at {way.by.name} on {way.to.name}.</p>}
      </>}
      {k.built !== "levelTransition" && k.blanks.filter((b) => b.keyed && b.keys).map((b) => (
        <fieldset key={b.key} className="m-0 min-w-0 border-0 p-0"><legend className="mb-1.5 p-0 text-small text-fg-secondary">{b.label}</legend><div className="grid grid-cols-2 gap-2">{b.keys!.map((n) => { const has = (at(b) ?? {}) as Record<string, boolean | null>; return check(nice(asWords(n)), has[n] === true, (on) => change({ ...v, [b.key]: { ...Object.fromEntries(b.keys!.map((x) => [x, has[x] === true])), [n]: on } }), false, n); })}</div></fieldset>
      ))}
      {rest.map((b) => <HeldSetting key={b.key} id={id(b)} b={b} library={library} value={v} set={(s) => change({ ...v, ...valuesFrom([b], { [b.key]: s }) })} />)}
      {more && p.thing && <Link href={`${home}/things/${p.thing.id}`} className="text-small text-fg-secondary">Its other fields</Link>}
      <span><Button kind="danger" onClick={remove}>Remove</Button></span>
    </div>
  );
}
/** A new level, filled in where it's needed. */
function Fresh({ of, library, busy, add }: { of: NewLevel; library: Media; busy: boolean; add: (values: HeldThing["values"]) => Promise<string | null> }) {
  const [name, setName] = useState(""), [picture, setPicture] = useState(""), [problem, setProblem] = useState<string | null>(null);
  return (
    <div role="group" aria-label="New level" className="flex flex-col gap-2.5 rounded-[6px] border border-line p-3">
      {of.name && <Field id="new-level-name" label="New level’s name"><Input value={name} maxLength={120} autoFocus onChange={(e) => setName(e.target.value)} /></Field>}
      <div className="flex flex-col gap-1.5"><span className="text-label text-fg-secondary">Its map</span><MediaField {...library} label="Its map" value={picture} set={setPicture} /></div>
      <span><Button kind="primary" disabled={busy || (!!of.name && !name.trim())} onClick={async () => setProblem(await add({ ...(of.name ? { [of.name]: name.trim() } : {}), ...(picture ? { [of.picture]: picture } : {}) }))}>Add level</Button></span>
      {problem && <p role="alert" className="m-0 text-small text-danger">{problem}</p>}
    </div>
  );
}
