"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import type { HeldBlank, HeldThing, HeldValue, MediaAsset } from "@wanderlust/contracts";
import { type Area, type Shape, type Size, sizesOf } from "@wanderlust/engine/system/area";
import { LIGHT_FROM_TO } from "@wanderlust/engine/system/light";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { FALLOFF_K } from "@wanderlust/engine/structureLines";
import { Button, Field, Input, Select } from "@wanderlust/ui";
import { valuesFrom } from "../lib/held";
import { kept } from "../lib/level-areas";
import type { Spot } from "../lib/level-board";
import { effectWords } from "../lib/level-lights";
import { falloffWords } from "../lib/lighting";
import { kindName, nameKey, type Kind, type Piece } from "../lib/map-editor";
import type { Media } from "./HeldEditor";
import { HeldSetting, plainly } from "./HeldSetting";

/** What the map editor's Lighting layer is made of: a light on the map, how light the level is without any, and what one's set to. */
const CHECK = "h-4 w-4 accent-amber", SWATCH = "h-9 w-[84px] cursor-pointer rounded-[6px] border border-line bg-surface-2 p-1";
const told = (b: HeldBlank) => { const is = nice(asWords(b.label)); return /^fall off$/i.test(is) ? "Falloff" : is; };

/** Where a light is: seen on any picture, in its own color. One that's been put out has no rays, and a line through it. */
export function LightMark({ at, color = "#ffffff", px, on, off }: { at: Spot; color?: string; px: number; on: boolean; off: boolean }) {
  return (
    <g transform={`translate(${at.x} ${at.y}) scale(${px})`}>
      <circle r={14} fill="#0f1217" stroke={on ? "#ffc400" : "#f4f1ea"} strokeOpacity={on ? 1 : 0.35} strokeWidth={on ? 2.5 : 1} />
      <circle r={4.5} fill={off ? "none" : color} stroke={color} strokeWidth={off ? 1.8 : 0} />
      {off ? <path d="M-7.5 7.5 7.5 -7.5" stroke="#f0897a" strokeWidth={2} strokeLinecap="round" /> : Array.from({ length: 8 }, (_, i) => <path key={i} d="M0 -7.2V-9.8" transform={`rotate(${i * 45})`} stroke={color} strokeWidth={1.9} strokeLinecap="round" />)}
    </g>
  );
}
const ICON: Record<Shape, ReactNode> = { circle: <circle cx="10" cy="10" r="7" />, cone: <path d="M3 10 17 3.5v13Z" />, rectangle: <rect x="3" y="5" width="14" height="10" />, line: <path d="M3 16 17 4" /> };
export const ShapeIcon = ({ shape }: { shape: Shape }) => <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="#ffcf7a" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="shrink-0">{ICON[shape]}</svg>;

/** Puts a light out or on again, from its row. A system from before lights could be has only its color there. */
export function LightSwitch({ color = "#ffffff", on, name, flip }: { color?: string; on: boolean; name: string; flip: ((on: boolean) => void) | undefined }) {
  const dot = <span aria-hidden="true" className="h-3.5 w-3.5 rounded-full border-2" style={{ borderColor: color, background: on ? color : "transparent" }} />;
  if (!flip) return <span className="grid h-9 w-7 shrink-0 place-items-center">{dot}</span>;
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={`${name} is on`} title={on ? "Put it out" : "Turn it on"} onClick={() => flip(!on)} className="ml-1.5 flex h-9 shrink-0 cursor-pointer items-center border-0 bg-transparent p-0">
      <span className={`flex h-[18px] w-8 items-center rounded-full border px-px transition-[padding] ${on ? "justify-end border-transparent bg-amber-tint" : "justify-start border-line bg-surface-2"}`}>{dot}</span>
    </button>
  );
}

function Slide({ label, words, value, from, to, step, set, ends }: { label: string; words: string; value: number; from: number; to: number; step: number; set: (n: number) => void; ends?: [string, string] }) {
  return (
    <label className="block text-small text-fg-secondary">
      <span className="flex justify-between gap-2"><span>{label}</span><span className="text-fg">{words}</span></span>
      <input type="range" aria-label={label} aria-valuetext={words} min={from} max={to} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="m-0 mt-1.5 block w-full cursor-pointer accent-amber" />
      {ends && <span aria-hidden="true" className="mt-0.5 flex justify-between"><span>{ends[0]}</span><span>{ends[1]}</span></span>}
    </label>
  );
}
export const Illumination = ({ label, value, set }: { label: string; value: number; set: (n: number) => void }) => <Slide label={label} words={`${Math.round(value * 100)}%`} value={value} from={0} to={1} step={0.01} set={set} ends={["dark", "bright"]} />;

/** A number that's kept as it's typed, as long as it can be one; when it's left it's what was kept. */
function Num({ id, label, unit, value, least, set }: { id: string; label: string; unit: string; value: number | null; least?: number; set: (n: number) => void }) {
  const is = value === null ? "" : String(Math.round(value * 10) / 10), [text, setText] = useState(is), [typing, setTyping] = useState(false);
  useEffect(() => { if (!typing) setText(is); }, [is, typing]);
  return <span className="flex items-end gap-2 self-start text-small text-fg-secondary"><Field id={id} label={label} className="min-w-0"><Input type="number" step="any" min={least} className="w-[84px]" value={text} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} onChange={(e) => { setText(e.target.value); const n = Number(e.target.value); if (e.target.value.trim() && Number.isFinite(n) && (least === undefined || n >= least)) set(n); }} /></Field><span className="pb-2">{unit}</span></span>;
}
const SIZE: Record<Size, string> = { radius: "Radius", length: "Length", width: "Width" };
/** How big an area is and which way it faces, each kept as it's typed. `id`: whose it is. */
export const Sizes = ({ id, area, unit, set }: { id: string; area: Area; unit: string; set: (to: Partial<Area>) => void }) => <>
  {sizesOf(area.shape).map((s) => <Num key={s} id={`${id}-${s}`} label={s === "width" && area.shape === "cone" ? "Width at the end" : SIZE[s]} unit={unit} value={area[s] ?? null} least={0.5} set={(n) => set({ [s]: n })} />)}
  {area.shape !== "circle" && <Num id={`${id}-facing`} label="Facing" unit="°" value={area.facing ?? 0} set={(n) => set({ facing: ((n % 360) + 360) % 360 })} />}
</>;

/** One light's settings, each saved as it's changed, with its effects under them. */
export function LightSettings({ p, k, area, parts, of, effects, unit, home, media, worldId, change, add, remove }: {
  p: Piece; k: Kind; area: Area | null; parts: Piece[]; of: (p: Piece) => Kind; /** What it can be given. */ effects: Kind[]; unit: string; home: string; media: MediaAsset[]; worldId: string;
  change: (key: string, values: HeldThing["values"], soon?: boolean) => void; /** Gives it one more, or a copy of one of the world's own. */ add: (k: Kind, from?: HeldThing) => string; remove: (key: string) => void;
}) {
  const v = p.values, name = nameKey(k), its = (is: HeldBlank["light"]) => k.blanks.find((b) => b.light === is), color = its("color"), fades = its("fades"), [open, setOpen] = useState<string | null>(null);
  const [assets, setAssets] = useState(media), library: Media = { worldId, assets, added: (a) => setAssets((all) => [a, ...all]) };
  const set = (key: string, to: HeldValue, soon = true) => change(p.key, { ...v, [key]: to }, soon), reshape = (to: Partial<Area>) => area && set(k.line, kept({ ...area, ...to }));
  const rest = k.blanks.filter((b) => b.key !== name && !b.light && plainly(b)), more = k.blanks.some((b) => ![k.line, k.parts, name].includes(b.key) && !b.light && !plainly(b));
  const kinds = [...effects].filter((e) => k.blanks.find((b) => b.key === k.parts)?.of.includes(e.is)).sort((a, b) => kindName(a).localeCompare(kindName(b)));
  return (
    <div className="flex flex-col gap-3 px-2.5 pb-3 pt-1">
      {name && <Field id="set-name" label="Name"><Input value={String(v[name] ?? "")} maxLength={120} onChange={(e) => set(name, e.target.value || null)} /></Field>}
      <div className="grid grid-cols-2 gap-3">
        {area ? <Sizes id="set" area={area} unit={unit} set={reshape} /> : <p className="col-span-2 m-0 text-small text-fg-secondary">It isn’t on the map yet.</p>}
        {color && <Field id="set-color" label={told(color)}><input id="set-color" type="color" className={SWATCH} value={String(v[color.key] ?? color.starts ?? "#ffffff")} onChange={(e) => set(color.key, e.target.value)} /></Field>}
      </div>
      {fades && (() => { const is = v[fades.key] ?? fades.starts, n = typeof is === "number" ? is : FALLOFF_K; return <Slide label={told(fades)} words={falloffWords(n)} value={n} from={LIGHT_FROM_TO.fades[0]} to={LIGHT_FROM_TO.fades[1]} step={1} set={(x) => set(fades.key, x)} ends={["soft", "sharp"]} />; })()}
      {k.parts && !!(kinds.length || parts.length) && (
        <div role="group" aria-label="Effects" className="flex flex-col gap-1.5"><span className="text-small text-fg-secondary">Effects</span>
          {parts.map((e) => <Effect key={e.key} p={e} k={of(e)} library={library} open={open === e.key} toggle={() => setOpen(open === e.key ? null : e.key)} change={(to, soon) => change(e.key, to, soon)} remove={() => remove(e.key)} />)}
          <Select aria-label="Add an effect" value="" onChange={(e) => { const [is, from] = e.target.value.split(" "), what = kinds.find((x) => x.is === is); if (what) setOpen(add(what, what.copies.find((c) => c.id === from))); }}>
            <option value="">Add an effect…</option>
            {kinds.map((e) => <option key={e.is} value={e.is}>{kindName(e)}</option>)}
            {kinds.flatMap((e) => e.copies.map((c) => <option key={c.id} value={`${e.is} ${c.id}`}>A copy of {c.name}</option>))}
          </Select>
        </div>
      )}
      {rest.map((b) => <HeldSetting key={b.key} id={`set-${b.key}`} b={b} library={library} value={v} set={(s) => change(p.key, { ...v, ...valuesFrom([b], { [b.key]: s }) })} />)}
      {more && p.thing && <Link href={`${home}/things/${p.thing.id}`} className="text-small text-fg-secondary">Its other fields</Link>}
      <span><Button kind="danger" onClick={() => remove(p.key)}>Remove this light</Button></span>
    </div>
  );
}

/** One of a light's effects: what it is, and what it's set to once it's opened. */
function Effect({ p, k, library, open, toggle, change, remove }: { p: Piece; k: Kind; library: Media; open: boolean; toggle: () => void; change: (values: HeldThing["values"], soon?: boolean) => void; remove: () => void }) {
  const v = p.values, at = (b: HeldBlank) => v[b.key] ?? b.starts, its = (is: HeldBlank["effect"]) => k.blanks.find((b) => b.effect === is), set = (b: HeldBlank, to: HeldValue, soon = true) => change({ ...v, [b.key]: to }, soon);
  const name = nameKey(k), called = name && String(v[name] ?? "").trim(), colors = its("colors"), steady = its("steady"), has = colors ? ([at(colors) ?? []].flat() as (string | null)[]).filter((c): c is string => !!c) : [], rest = k.blanks.filter((b) => !b.effect && plainly(b));
  return (
    <div className="rounded-[6px] border border-line-subtle bg-surface-2">
      <button type="button" aria-expanded={open} onClick={toggle} className="flex h-9 w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent px-2.5 text-left text-small text-fg"><span className="truncate">{kindName(k)}{called ? ` “${called}”` : ""}</span><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="shrink-0 text-fg-secondary"><path d={open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6"} /></svg></button>
      {open && (
        <div className="flex flex-col gap-3 px-2.5 pb-3 pt-1">
          {colors && (
            <fieldset className="m-0 min-w-0 border-0 p-0"><legend className="mb-1.5 p-0 text-small text-fg-secondary">{told(colors)} it changes to, and back to its own</legend>
              <div className="flex flex-wrap items-center gap-2">
                {has.map((c, i) => <span key={i} className="flex items-center"><input type="color" aria-label={`Color ${i + 1}`} className="h-9 w-11 cursor-pointer rounded-[6px] border border-line bg-surface-1 p-1" value={c} onChange={(e) => set(colors, has.map((x, j) => (j === i ? e.target.value : x)))} /><button type="button" aria-label={`Remove color ${i + 1}`} onClick={() => set(colors, has.filter((_, j) => j !== i), false)} className="h-9 w-7 cursor-pointer border-0 bg-transparent text-body text-fg-secondary hover:text-fg">×</button></span>)}
                <Button onClick={() => set(colors, [...has, has.at(-1) ?? "#ff7a3c"], false)}>Add a color</Button>
              </div>
            </fieldset>
          )}
          {(["amount", "rate", "takes"] as const).map((is) => { const b = its(is); if (!b) return null; const { value, words } = effectWords(k.does!, is, at(b)), to = is === "takes" ? Math.max(5, value) : LIGHT_FROM_TO[is][1]; return <Slide key={is} label={told(b)} words={words} value={value} from={0} to={to} step={is === "rate" ? 0.1 : 0.01} set={(n) => set(b, n)} />; })}
          {steady && <label className="flex cursor-pointer items-center gap-2 text-small text-fg"><input type="checkbox" className={CHECK} checked={at(steady) === true} onChange={(e) => set(steady, e.target.checked, false)} />{told(steady)}, in a regular beat</label>}
          {rest.map((b) => <HeldSetting key={b.key} id={`set-${p.key}-${b.key}`} b={b} library={library} value={v} set={(s) => change({ ...v, ...valuesFrom([b], { [b.key]: s }) })} />)}
          <button type="button" onClick={remove} className="cursor-pointer self-start border-0 bg-transparent p-0 text-small font-semibold text-danger">Remove this effect</button>
        </div>
      )}
    </div>
  );
}
