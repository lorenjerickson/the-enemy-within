"use client";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import type { HeldThing, HeldValue, MediaAsset } from "@wanderlust/contracts";
import { type Area, type Shape } from "@wanderlust/engine/system/area";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { Button, Field, Icon, Input } from "@wanderlust/ui";
import type { Fx } from "../lib/effects";
import { valuesFrom } from "../lib/held";
import { type Drawn, kept, middleOf } from "../lib/level-areas";
import type { Spot } from "../lib/level-board";
import { areaWords, effectsHad, typeIn, withEffects } from "../lib/level-hazards";
import { areaOf } from "../lib/level-lights";
import { far } from "../lib/level-scale";
import { nameKey, type Kind, type Piece } from "../lib/map-editor";
import { calledFx, EffectMenu, type Having, soundOrLook, useMenu } from "./EffectMenu";
import type { Media } from "./HeldEditor";
import { HeldSetting, plainly } from "./HeldSetting";
import { ShapeIcon, Sizes } from "./LightLayer";
import { Outline } from "./LevelPicture";

/** What the map editor's Hazards layer is made of: a hazard and what sets it off on the map, the line that joins them, and what each is set to. */
const CHECK = "h-4 w-4 accent-amber", told = (b: Kind["blanks"][number]) => nice(asWords(b.label));

/** All that a hazard takes up, or reaches before something stops it, striped in the color of its sort. */
export function HazardArea({ area, cut, color, px }: { area: Drawn; cut: Spot[][] | null; color: string; px: number }) {
  const id = useId();
  return <>
    <defs><pattern id={id} width={14 * px} height={14 * px} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={14 * px} height={14 * px} fill={color} fillOpacity={0.3} /><rect width={4.5 * px} height={14 * px} fill={color} fillOpacity={0.6} /></pattern></defs>
    <g style={area.shape === "line" ? undefined : { fill: `url(#${id})` }}><Outline area={area} cut={cut} px={px * 0.8} color={color} className="" /></g>
  </>;
}
/** Where a hazard is, to take hold of. */
export function HazardMark({ at, color, px, on }: { at: Spot; color: string; px: number; on: boolean }) {
  return <g transform={`translate(${at.x} ${at.y}) scale(${px})`}><circle r={14} fill="#0f1217" stroke={on ? "#ffc400" : "#f4f1ea"} strokeOpacity={on ? 1 : 0.35} strokeWidth={on ? 2.5 : 1} /><path d="M0 -7.5 8 6.3H-8Z" fill="none" stroke={color} strokeWidth={1.8} strokeLinejoin="round" /><path d="M0 -2.4V1.8M0 4V4.1" stroke={color} strokeWidth={1.8} strokeLinecap="round" /></g>;
}
/** Where a hazard is set off: its area, dashed, and its middle to take hold of. */
export function TriggerMark({ area, px, on }: { area: Drawn; px: number; on: boolean }) {
  const at = middleOf(area), color = on ? "#ffc400" : "#ffffff";
  return <>
    <g className="pointer-events-none"><Outline area={area} px={px * 1.6} color="#0b0d11" className={area.shape === "line" ? "" : "fill-fg/10"} /></g>
    <g strokeDasharray={`${2 * px} ${7 * px}`} strokeLinecap="round" className="pointer-events-none"><Outline area={area} px={px * 0.8} color={color} className="fill-none" /></g>
    <g transform={`translate(${at.x} ${at.y}) scale(${px})`} data-mark=""><circle r={10} fill="#0f1217" stroke={color} strokeWidth={on ? 2 : 1} /><path d="M1.3 -6-3.9 1.3H0L-1.3 6 3.9 -1.3H0Z" fill={color} /></g>
  </>;
}
/** The faint line from what sets a hazard off to the hazard, middle to middle. */
export const Tie = ({ from, to, px, on }: { from: Drawn; to: Drawn; px: number; on: boolean }) => { const a = middleOf(from), b = middleOf(to), at = { x1: a.x, y1: a.y, x2: b.x, y2: b.y }; return <g data-tie="" opacity={on ? 0.8 : 0.5} strokeLinecap="round" className="pointer-events-none"><line {...at} stroke="#0b0d11" strokeWidth={4 * px} /><line {...at} stroke="#dfe9f5" strokeWidth={1.8 * px} /></g>; };

type Had = { all: string[]; harmful: string[] };
type Change = (key: string, values: HeldThing["values"], soon?: boolean) => void;
/** The fields the designer gave one, in the order they're drawn: a yes or no is a box to tick. */
function Rest({ p, k, id, blanks, library, change }: { p: Piece; k: Kind; id: string; blanks: Kind["blanks"]; library: Media; change: Change }) {
  const v = p.values, small = (b: Kind["blanks"][number]) => b.type === "choice" && b !== typeIn(k.blanks);
  return <div className="grid grid-cols-2 gap-3">{blanks.map((b) => <div key={b.key} className={`min-w-0 ${small(b) && blanks.filter(small).length > 1 ? "" : "col-span-2"}`}>{b.type === "yes-no"
    ? <label className="flex cursor-pointer items-center gap-2 text-small text-fg"><input type="checkbox" className={CHECK} checked={(v[b.key] ?? b.starts) === true} onChange={(e) => change(p.key, { ...v, [b.key]: e.target.checked })} />{told(b)}</label>
    : <HeldSetting id={`${id}-${b.key}`} b={{ ...b, label: told(b) }} library={library} value={v} set={(s) => change(p.key, { ...v, ...valuesFrom([b], { [b.key]: s }) })} />}</div>)}</div>;
}
const Name = ({ p, k, id, change }: { p: Piece; k: Kind; id: string; change: Change }) => { const name = nameKey(k); return name ? <Field id={`${id}-name`} label="Name"><Input value={String(p.values[name] ?? "")} maxLength={120} onChange={(e) => change(p.key, { ...p.values, [name]: e.target.value || null }, true)} /></Field> : null; };

/** A part of a hazard that it can have any number of, with what adds one beside its name. */
const Part = ({ name, add, children }: { name: string; add: ReactNode; children: ReactNode }) => <section aria-label={name} className="flex flex-col gap-1.5 border-t border-line-subtle pt-3"><div className="flex items-center justify-between"><h3 className="m-0 text-body-strong text-fg">{name}</h3>{add}</div>{children}</section>;
const ADD = "cursor-pointer border-0 bg-transparent px-0 py-1 text-small font-semibold text-amber", NONE = <p className="m-0 text-small text-fg-muted">None yet</p>;
/** What's seen and heard of a hazard, and which of those cause its harm: that reaches as far as they do (Loren, 2027-01-01). */
function HazardEffects({ k, p, effects, name, set }: { k: Kind; p: Piece; effects: Having; /** What the hazard's called. */ name: string; set: (to: (had: Had) => Had) => void }) {
  const { menu, setMenu, box, keys } = useMenu(), id = useId(), { all, harmful } = effectsHad(k.blanks, p.values);
  // The first it has is what does its harm, until that's said otherwise.
  const give = (is: string) => set((had) => (had.all.includes(is) ? had : { all: [...had.all, is], harmful: had.all.length ? had.harmful : [is] }));
  /** Whichever is open is the one it has: a copy takes the place of what it's a copy of. */
  const open = (how: { id: string } | { make: Fx["kind"] }) => { let now = "id" in how ? how.id : null; setMenu(false); effects.open(how, name, (is) => { const was = now; now = is; if (!was) return give(is); if (was !== is) set((had) => { const to = (ids: string[]) => [...new Set(ids.map((x) => (x === was ? is : x)))]; return { all: to(had.all), harmful: to(had.harmful) }; }); }); };
  return (
    <Part name="Effects" add={<div ref={box} className="relative" onKeyDown={keys}><button type="button" id={`${id}-add`} aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(!menu)} className={ADD}>＋ Add an effect</button>{menu && <EffectMenu effects={effects} labelledBy={`${id}-add`} without={all} choose={(x) => { setMenu(false); give(x); }} open={open} />}</div>}>
      {all.map((is) => { const x = effects.all.find((e) => e.id === is); return x && (
        <div key={is} data-effect={is} className="flex flex-col gap-2 rounded-[6px] border border-line bg-surface-2 px-2.5 py-2">
          <div className="flex items-center gap-2 text-small"><span className="min-w-0 truncate text-fg">{calledFx(x)}</span><span className="flex-1 shrink-0 text-fg-muted">{soundOrLook(x)}</span><button type="button" aria-label={`Open ${calledFx(x)}`} onClick={() => open({ id: is })} className="cursor-pointer border-0 bg-transparent p-0 text-small font-semibold text-amber">Open</button><button type="button" aria-label={`Take ${calledFx(x)} off this hazard`} onClick={() => set((had) => ({ all: had.all.filter((y) => y !== is), harmful: had.harmful.filter((y) => y !== is) }))} className="flex cursor-pointer border-0 bg-transparent p-0 text-fg-secondary hover:text-fg"><Icon name="x" className="size-3.5" /></button></div>
          <label className="flex cursor-pointer items-center gap-2 text-small text-fg"><input type="checkbox" className={CHECK} checked={harmful.includes(is)} onChange={(e) => { const on = e.target.checked; set((had) => ({ all: had.all, harmful: on ? [...had.harmful, is] : had.harmful.filter((y) => y !== is) })); }} />Causes the harm</label>
        </div>); })}
      {!all.length && NONE}
    </Part>
  );
}

/** The settings of one hazard, or of one piece of terrain, each saved as it's changed, with what sets it off under them. */
export function HazardSettings({ effects, now, p, k, triggers, of, kinds, open, toggle, tool, draw, unit, home, media, worldId, change, add, remove, shapes }: {
  /** The effects it can have, for a hazard: terrain has none. */ effects?: Having; /** What it says by now. */ now: () => HeldThing["values"]; p: Piece; k: Kind; triggers: Piece[]; of: (p: Piece) => Kind; /** What can set one off. */ kinds: Kind[]; /** Which trigger's settings are open. */ open: string | null; toggle: (key: string) => void; /** The shape its area is being drawn as. */ tool: Shape | null; draw: (shape: Shape) => void;
  unit: string; home: string; media: MediaAsset[]; worldId: string; change: Change; add: (k: Kind) => void; remove: (key: string) => void; shapes: readonly (readonly [Shape, string])[];
}) {
  const v = p.values, name = nameKey(k), area = areaOf(k, p), type = typeIn(k.blanks), can = kinds.filter((x) => k.blanks.find((b) => b.key === k.parts)?.of.includes(x.is));
  const [assets, setAssets] = useState(media), library: Media = { worldId, assets, added: (a) => setAssets((all) => [a, ...all]) };
  const plain = k.blanks.filter((b) => b.key !== name && b !== type && plainly(b)), stops = effects ? [] : k.blanks.filter((b) => b.keyed && b.keys), more = k.blanks.some((b) => ![k.line, k.parts, name].includes(b.key) && !b.fx && !stops.includes(b) && !plainly(b));
  return (
    <div className={`flex flex-col gap-3 ${effects ? "" : "px-2.5 pb-3 pt-1"}`}>
      <Name p={p} k={k} id="set" change={change} />
      {type && <Rest p={p} k={k} id="set" blanks={[type]} library={library} change={change} />}
      {area ? <div className="grid grid-cols-2 gap-3"><Sizes id="set" area={area} unit={unit} set={(to) => change(p.key, { ...v, [k.line]: kept({ ...area, ...to }) }, true)} /></div> : <p className="m-0 text-small text-fg-secondary">It isn’t on the map yet.</p>}
      {!!plain.length && <Rest p={p} k={k} id="set" blanks={plain} library={library} change={change} />}
      {stops.map((b) => { const has = (v[b.key] ?? b.starts ?? {}) as Record<string, HeldValue>; return (
        <fieldset key={b.key} className="m-0 min-w-0 border-0 p-0"><legend className="mb-1.5 p-0 text-small text-fg-secondary">Blocks</legend><div className="grid grid-cols-2 gap-2">{b.keys!.map((n) => <label key={n} className="flex cursor-pointer items-center gap-2 text-small text-fg"><input type="checkbox" className={CHECK} checked={has[n] === true} onChange={(e) => change(p.key, { ...v, [b.key]: { ...Object.fromEntries(b.keys!.map((x) => [x, has[x] === true])), [n]: e.target.checked } })} />{nice(asWords(n))}</label>)}</div></fieldset>); })}
      {effects && <HazardEffects k={k} p={p} effects={effects} name={(name && String(v[name] ?? "").trim()) || "Hazard"} set={(to) => change(p.key, withEffects(k.blanks, now(), to(effectsHad(k.blanks, now()))))} />}
      {!!(can.length || triggers.length) && (
        <Part name="Triggers" add={<div className="flex flex-col items-end">{can.map((x) => <button key={x.is} type="button" onClick={() => add(x)} className={ADD}>＋ Add {can.length > 1 ? x.name : "a trigger"}</button>)}</div>}>
          {triggers.map((t) => <Trigger key={t.key} p={t} k={of(t)} library={library} home={home} unit={unit} open={open === t.key} toggle={() => toggle(t.key)} tool={tool} draw={draw} change={change} remove={() => remove(t.key)} shapes={shapes} />)}
          {!triggers.length && NONE}
        </Part>
      )}
      {more && p.thing && <Link href={`${home}/things/${p.thing.id}`} className="text-small text-fg-secondary">Its other fields</Link>}
      {!effects && <span><Button kind="danger" onClick={() => remove(p.key)}>Remove this terrain</Button></span>}
    </div>
  );
}

type Its = { p: Piece; k: Kind; library: Media; home: string; unit: string; tool: Shape | null; draw: (shape: Shape) => void; change: Change; shapes: readonly (readonly [Shape, string])[] };
/** What a trigger is set to: its own area, drawn on the map, and what the system says about it. */
export function TriggerFields({ p, k, library, home, unit, tool, draw, change, shapes }: Its) {
  const name = nameKey(k), area = areaOf(k, p), id = `set-${p.key}`, rest = k.blanks.filter((b) => b.key !== name && plainly(b)), more = k.blanks.some((b) => ![k.line, name].includes(b.key) && !plainly(b)), shape = tool ?? area?.shape;
  return <>
    <Name p={p} k={k} id={id} change={change} />
    <div role="group" aria-label="Its area"><span className="mb-1.5 block text-small text-fg-secondary">Its area</span>
      <div className="grid grid-cols-4 gap-1.5">{shapes.map(([s, called]) => <button key={s} type="button" aria-pressed={s === shape} onClick={() => draw(s)} className={`flex cursor-pointer flex-col items-center gap-1 rounded-[6px] border px-0 py-1.5 text-[11px] font-semibold text-fg ${s === shape ? "border-amber bg-amber-tint" : "border-line bg-surface-1"}`}><ShapeIcon shape={s} />{called}</button>)}</div>
      {(tool || !area) && <p className="m-0 mt-1.5 text-small text-fg-secondary">{tool ? "Drag on the map to draw it, or click to put it there." : "Choose a shape, then draw it on the map."}</p>}
    </div>
    {area && <div className="grid grid-cols-2 gap-3"><Sizes id={id} area={area} unit={unit} set={(to) => change(p.key, { ...p.values, [k.line]: kept({ ...area, ...to } as Area) }, true)} /></div>}
    <Rest p={p} k={k} id={id} blanks={rest} library={library} change={change} />
    {more && p.thing && <Link href={`${home}/things/${p.thing.id}`} className="text-small text-fg-secondary">Its other fields</Link>}
  </>;
}
/** What sets a hazard off, under it: opened, it's what that's set to. */
function Trigger({ open, toggle, remove, ...its }: Its & { open: boolean; toggle: () => void; remove: () => void }) {
  const { p, k, unit } = its, name = nameKey(k), area = areaOf(k, p);
  return (
    <div data-trigger={p.key} className="rounded-[6px] border border-line bg-canvas">
      <button type="button" aria-expanded={open} onClick={toggle} className="flex h-9 w-full cursor-pointer items-center gap-2 border-0 bg-transparent px-2.5 text-left text-small text-fg"><span className="min-w-0 flex-1 truncate">{(name && String(p.values[name] ?? "").trim()) || "Trigger"}</span><span className="shrink-0 text-fg-secondary">{areaWords(area, (n) => far(n, unit))}</span><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="shrink-0 text-fg-secondary"><path d={open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} /></svg></button>
      {open && (
        <div className="flex flex-col gap-3 px-2.5 pb-3 pt-1">
          <TriggerFields {...its} />
          <button type="button" onClick={remove} className="cursor-pointer self-start border-0 bg-transparent p-0 text-small font-semibold text-danger">Remove this trigger</button>
        </div>
      )}
    </div>
  );
}
