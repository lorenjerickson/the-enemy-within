"use client";
import { MEDIA_TYPES } from "@wanderlust/contracts";
import { FX_FROM_TO, type FxNumber, SHAPES } from "@wanderlust/engine/system/effect-fields";
import { type EffectLayer, plainLayer, PRESETS } from "@wanderlust/vfx/visual-effect";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { type Blocker, type Fx, freeName, type Layer, LOOK, type Look, type Patch, type Sound, type Start } from "../lib/effects";
import { EffectStage, EffectThumb } from "./EffectStage";
import { soundProblem } from "../lib/upload";
import "./effects.css";

/** What keeps the effects that are designed here: a system's drawing, or a world. Each that can be refused says why, or nothing. */
export type Keeper = {
  add: (start: Start & { look?: Look }) => Promise<string | undefined>;
  change: (id: string, p: Patch) => void;
  addLayer: (id: string, l: EffectLayer) => Promise<string | undefined>;
  changeLayer: (id: string, layer: string, p: Partial<EffectLayer>) => void;
  dropLayer: (id: string, layer: string) => void;
  /** Why one can't be removed, when it can't. */
  cant?: (fx: Fx) => string | undefined;
  remove: (id: string) => Promise<string | undefined>;
  upload: (id: string, file: File, progress: (part: number) => void) => Promise<string | undefined>;
};
type Props = { /** Whether all that was changed is kept, when nothing else on the page says. */ saving?: boolean; /** What these are in, when it's not the system. */ place?: "world" | "campaign";  /** Something that was changed here and couldn't be kept. */ trouble?: string;  effects: Fx[]; blockers: Blocker[]; sounds: Sound[]; unit: string; keeper: Keeper; /** What the system that some of them come with is called. */ from?: string; /** The one that's open, when the page says. */ first?: string; /** A new one is being made from the start. */ fresh?: boolean; /** Another is open now. */ opened?: (id: string) => void; /** The one that's open was just made, so it's named next. */ made?: boolean; /** Where it was opened from, when that's something that has it: it's not taken away from there. */ back?: { to: string; go: () => void } };
type Live = { id: string; layer?: string; p: Patch & Partial<EffectLayer> };

const SHAPE_NAMES: Record<(typeof SHAPES)[number], string> = { dot: "Dot", "soft dot": "Soft dot", streak: "Streak", shard: "Shard", ring: "Ring", zigzag: "Zigzag" };
/** Each number on a layer: what it's called, and how finely it's set. A slider goes as far as is useful; a typed number, as far as the engine takes. */
const NUMBERS: { is: FxNumber & keyof EffectLayer; name: string; step: number; unit: "s" | "/ s" | "far" | "far/s" | "°" | "°/s" | "" }[] = [
  { is: "amount", name: "Amount", step: 1, unit: "/ s" }, { is: "life", name: "Life", step: 0.1, unit: "s" }, { is: "sizeAtStart", name: "Size at start", step: 0.05, unit: "far" }, { is: "sizeAtEnd", name: "Size at end", step: 0.05, unit: "far" },
  { is: "opacityAtStart", name: "Opacity at start", step: 0.05, unit: "" }, { is: "opacityAtEnd", name: "Opacity at end", step: 0.05, unit: "" }, { is: "speed", name: "Speed", step: 0.1, unit: "far/s" }, { is: "direction", name: "Direction", step: 5, unit: "°" },
  { is: "spread", name: "Spread", step: 5, unit: "°" }, { is: "drag", name: "Drag", step: 0.05, unit: "" }, { is: "spin", name: "Spin", step: 10, unit: "°/s" }, { is: "variation", name: "Variation", step: 0.05, unit: "" },
];

/** The effects there are, the one that's open and what's being changed on it, for the three parts of the designer. */
export function useDesigner(props: Props) {
  // As they're listed: the visual ones, then the sounds, each by name.
  const { keeper } = props, effects = [...props.effects].sort((a, b) => b.kind.localeCompare(a.kind) || a.name.localeCompare(b.name)), [chosen, setChosen] = useState(props.first ?? effects[0]?.id ?? ""), [layerId, openLayer] = useState(""), [starting, start] = useState(!!props.fresh), [live, setLive] = useState<Live | null>(null), [busy, setBusy] = useState(false), [problem, setProblem] = useState(""), [named, setNamed] = useState(!!props.made);
  const kept = effects.find((x) => x.id === chosen) ?? effects[0];
  // What's being dragged shows before it's kept, and until what's kept says so too.
  useEffect(() => setLive(null), [props.effects]);
  const open = kept && live?.id === kept.id ? (live.layer ? { ...kept, layers: kept.layers.map((l) => (l.id === live.layer ? { ...l, ...(live.p as Partial<Layer>) } : l)) } : { ...kept, ...(live.p as Partial<Fx>) }) : kept;
  const choose = (id: string) => { setChosen(id); openLayer(""); start(false); setProblem(""); setNamed(false); props.opened?.(id); };
  const doing = async <T,>(what: () => Promise<T>): Promise<T> => { setBusy(true); setProblem(""); try { return await what(); } finally { setBusy(false); } };
  const add = (s: Start & { look?: Look }) => doing(async () => { const id = await keeper.add({ ...s, name: freeName(s.name, effects) }); if (id) { choose(id); setNamed(true); } else setProblem("It wasn’t made. Try again."); });
  const change = (p: Patch) => { if (kept) { setLive({ id: kept.id, p }); keeper.change(kept.id, p); } };
  const rename = (name: string) => { if (!kept || name === kept.name) return; if (effects.some((x) => x.id !== kept.id && !!x.system === !!kept.system && x.name.trim().toLowerCase() === name.trim().toLowerCase())) return setProblem(`There’s already an effect called ${name}.`); setProblem(""); change({ name }); };
  return { ...props, effects, open, layer: open?.layers.find((l) => l.id === layerId), starting, busy, problem, named, choose, openLayer, start, add, change, rename, setProblem, doing,
    show: (p: Live["p"], layer?: string) => { if (kept) setLive({ id: kept.id, ...(layer ? { layer } : {}), p }); },
    changeLayer: (layer: string, p: Partial<EffectLayer>) => { if (kept) { setLive({ id: kept.id, layer, p }); keeper.changeLayer(kept.id, layer, p); } } };
}
type Designer = ReturnType<typeof useDesigner>;

/** Every effect, the visual ones and the sounds, and how to make another. */
export function EffectList({ d }: { d: Designer }) {
  const group = (kind: Fx["kind"], title: string, make: () => void) => (
    <section aria-label={title}>
      <header><h3>{title}</h3><button type="button" className="fx-add" disabled={d.busy} aria-label={`New ${title.toLowerCase()} effect`} onClick={make}>＋ New</button></header>
      {d.effects.filter((x) => x.kind === kind).map((x) => (
        <button key={x.id} type="button" className="fx-item" aria-pressed={!d.starting && x.id === d.open?.id} onClick={() => d.choose(x.id)}>
          {kind === "visual" ? <EffectThumb layers={x.layers} intensity={x.intensity} fallOff={x.fallOff} /> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10v4M8 6v12M13 3v18M18 8v8M22 11v2" /></svg>}
          <span>{x.name || "No name"}</span>{x.system && d.from && <small>{d.from}</small>}
        </button>
      ))}
    </section>
  );
  return <div className="fx-list">{group("visual", "Visual", () => d.start(true))}{group("audio", "Audio", () => void d.add({ name: "New sound", kind: "audio", layers: [] }))}</div>;
}

/** The effect that's open: its name, and how it looks or how far it's heard. */
export function EffectView({ d }: { d: Designer }) {
  if (!d.open) return <div className="fx-view"><p className="fx-none">There are no effects yet. Make a visual one, or a sound.</p></div>;
  return <div className="fx-view"><Name key={d.open.id + d.named} d={d} fx={d.open} /><EffectStage fx={d.open} /></div>;
}
function Name({ d, fx }: { d: Designer; fx: Fx }) {
  const [text, setText] = useState(fx.name), ref = useRef<HTMLInputElement>(null);
  useEffect(() => setText(fx.name), [fx.name]);
  useEffect(() => { if (d.named) ref.current?.select(); }, [d.named]);
  const done = () => { const name = text.trim(); setText(fx.name); if (name) d.rename(name); };
  return <div className="fx-title">{fx.system ? <h2>{fx.name}</h2> : <input ref={ref} aria-label="Name" maxLength={60} value={text} onChange={(e) => setText(e.target.value)} onBlur={done} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") { setText(fx.name); } }} />}{d.saving !== undefined && <span role="status">{d.saving ? "Saving…" : "Saved"}</span>}</div>;
}

/** What the open effect is made of, a step at a time: all of it, or one of its layers; or what a new one starts from. */
export function EffectPanel({ d }: { d: Designer }) {
  const body = d.starting ? <Starts d={d} /> : !d.open ? null : d.layer ? <OneLayer key={d.layer.id} d={d} fx={d.open} l={d.layer} /> : <Whole key={d.open.id} d={d} fx={d.open} />;
  return <div className="fx-panel">{(d.problem || d.trouble) && <p role="alert" className="fx-problem">{d.problem || d.trouble}</p>}{body}</div>;
}
/** The way back to what it was opened from. */
function Back({ d }: { d: Designer }) { return d.back ? <button type="button" className="fx-back" autoFocus={!d.named} onClick={d.back.go}>← {d.back.to}</button> : null; }
function Starts({ d }: { d: Designer }) {
  const look = (name: string, layers: EffectLayer[], called: string) => <button key={name} type="button" disabled={d.busy} onClick={() => void d.add({ name: called, kind: "visual", layers })}><EffectThumb layers={name === "Blank" ? [] : layers.map((l, i) => ({ ...l, id: String(i) }))} />{name}</button>;
  return (
    <>
      <div>{d.back ? <Back d={d} /> : d.open && <button type="button" className="fx-back" onClick={() => d.start(false)}>← {d.open.name}</button>}<h2>New visual effect</h2></div>
      <p>Start from one of these, then change anything about it.</p>
      <div className="fx-presets">{look("Blank", [plainLayer()], "New effect")}{PRESETS.map((p) => look(p.name, p.layers, p.name))}</div>
    </>
  );
}
function Whole({ d, fx }: { d: Designer; fx: Fx }) {
  const [asking, ask] = useState(false), what = fx.kind === "visual" ? "Visual effect" : "Audio effect", locked = !!fx.system;
  const number = (is: "intensity" | "fallOff" | "volume", name: string) => <Slide key={is} is={is} name={name} step={0.05} value={fx[is]} show={(n) => d.show({ [is]: n })} keep={(n) => d.change({ [is]: n })} />;
  const copy = () => void d.add({ name: fx.name, kind: fx.kind, layers: fx.layers.map(({ id: _, ...l }) => l), look: fx });
  return (
    <>
      <div><Back d={d} /><div className="fx-head"><h2>{what}</h2>{!locked && !d.back && !asking && <button type="button" className="fx-drop" onClick={() => { const why = d.keeper.cant?.(fx); if (why) d.setProblem(why); else ask(true); }}>Remove</button>}</div></div>
      {asking && <div className="fx-note" role="group" aria-label={`Remove ${fx.name}?`}><p>{fx.usedBy.length ? `${fx.name} is used by ${said(fx.usedBy)}. Remove it?` : `Remove ${fx.name}?`}</p><div><button type="button" className="fx-drop" disabled={d.busy} onClick={() => void d.doing(async () => { const bad = await d.keeper.remove(fx.id); ask(false); if (bad) d.setProblem(bad); else d.choose(""); })}>Remove it</button><button type="button" onClick={() => ask(false)}>Keep it</button></div></div>}
      {locked && <div className="fx-note"><p>This one comes from {d.from ?? "the system"}. You can use it as it is, or make a copy for this {d.place ?? "world"} and change that.</p><div><button type="button" disabled={d.busy} onClick={copy}>Make a copy</button></div></div>}
      <fieldset disabled={locked}>
        {fx.kind === "visual" ? <>
          <section><h3>The whole effect</h3>{number("intensity", "Intensity")}{number("fallOff", "Falloff")}</section>
          <section>
            <header><h3>Layers</h3>{!locked && <button type="button" className="fx-add" disabled={d.busy} onClick={() => void d.doing(async () => { const id = await d.keeper.addLayer(fx.id, plainLayer()); if (id) d.openLayer(id); })}>＋ Add a layer</button>}</header>
            {fx.layers.map((l) => { const says = <><i aria-hidden="true">{l.colors.slice(0, 4).map((c, i) => <b key={i} style={{ background: c }} />)}</i><span>{SHAPE_NAMES[l.shape]}</span><em>{l.amount} a second{locked ? "" : " ›"}</em></>; return locked ? <div key={l.id} className="fx-layer">{says}</div> : <button key={l.id} type="button" className="fx-layer" onClick={() => d.openLayer(l.id)}>{says}</button>; })}
            {!fx.layers.length && <p>It has no layers, so there’s nothing to see.</p>}
          </section>
        </> : <><SoundField d={d} fx={fx} /><section>{number("volume", "Volume")}{number("fallOff", "Falloff")}<label className="fx-check"><input type="checkbox" checked={fx.loops} onChange={(e) => d.change({ loops: e.target.checked })} />Loops</label></section></>}
        {([["blockedBy", "Blocked by", "What stops it from reaching further"], ["blocks", "Blocks", "What it stops, at its edge"]] as const).map(([is, title, help]) => (
          <section key={is} role="group" aria-label={title}><div><h3>{title}</h3><p>{help}</p></div>
            <div className="fx-checks">{d.blockers.map((b) => <label key={b.key} className="fx-check"><input type="checkbox" checked={fx[is].includes(b.key)} onChange={(e) => d.change({ [is]: e.target.checked ? [...fx[is], b.key] : fx[is].filter((x) => x !== b.key) })} />{b.label[0]?.toUpperCase() + b.label.slice(1)}</label>)}</div>
          </section>
        ))}
      </fieldset>
    </>
  );
}
const said = (all: string[]) => (all.length > 3 ? `${all.slice(0, 2).join(", ")} and ${all.length - 2} more` : all.length > 1 ? `${all.slice(0, -1).join(", ")} and ${all.at(-1)}` : all[0]);

/** The sound an effect plays: one there is, or one that's uploaded. */
function SoundField({ d, fx }: { d: Designer; fx: Fx }) {
  const file = useRef<HTMLInputElement>(null), player = useRef<HTMLAudioElement>(null), [playing, setPlaying] = useState(false), [part, setPart] = useState<number | null>(null), [silent, setSilent] = useState(false), sound = d.sounds.find((s) => s.id === fx.media);
  useEffect(() => { if (player.current) player.current.volume = Math.min(1, fx.volume); }, [fx.volume]);
  useEffect(() => { setPlaying(false); setSilent(false); player.current?.pause(); }, [fx.media, fx.id]);
  const play = () => { const a = player.current; if (!a) return; if (playing) return a.pause(); a.volume = Math.min(1, fx.volume); setSilent(false); a.play().catch(() => setSilent(true)); };
  const upload = async (f: File) => { const wrong = soundProblem(f); if (wrong) return d.setProblem(wrong); setPart(0); const bad = await d.doing(() => d.keeper.upload(fx.id, f, setPart)).catch(() => "It wasn’t uploaded. Try again."); setPart(null); d.setProblem(bad ?? ""); };
  return (
    <section>
      <h3>Sound</h3>
      <select aria-label="Sound" value={sound ? fx.media : ""} onChange={(e) => d.change({ media: e.target.value })}><option value="">None yet</option>{[...d.sounds].sort((a, b) => a.name.localeCompare(b.name)).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
      <div className="fx-row"><button type="button" disabled={!sound?.url} onClick={play}>{playing ? "Stop" : "Play"}</button>{!fx.system && <button type="button" disabled={d.busy} onClick={() => file.current?.click()}>Upload a sound</button>}</div>
      {part !== null && <p role="status">Uploading: {Math.round(part * 100)}%</p>}
      {silent && <p role="alert">This sound couldn’t be played.</p>}
      <audio ref={player} src={sound?.url} loop={fx.loops} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
      <input ref={file} type="file" hidden aria-label="Upload a sound" accept={MEDIA_TYPES.audio.join(",")} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
    </section>
  );
}

function OneLayer({ d, fx, l }: { d: Designer; fx: Fx; l: Layer }) {
  const keep = (p: Partial<EffectLayer>) => d.changeLayer(l.id, p), units = { s: "s", "/ s": "/ s", far: d.unit, "far/s": `${d.unit}/s`, "°": "°", "°/s": "°/s", "": "" };
  const check = (is: "glows" | "middle", name: string) => <label className="fx-check"><input type="checkbox" checked={l[is]} onChange={(e) => keep({ [is]: e.target.checked })} />{name}</label>;
  return (
    <>
      <div><button type="button" className="fx-back" onClick={() => d.openLayer("")}>← {fx.name}</button><div className="fx-head"><h2>Layer</h2><button type="button" className="fx-drop" onClick={() => { d.openLayer(""); d.keeper.dropLayer(fx.id, l.id); }}>Remove</button></div></div>
      <div className="fx-row" role="group" aria-label="Shape">{SHAPES.map((s) => <button key={s} type="button" aria-pressed={l.shape === s} onClick={() => keep({ shape: s })}>{SHAPE_NAMES[s]}</button>)}</div>
      <section role="group" aria-label="Colors"><h3>Colors</h3><div className="fx-row">
        {l.colors.map((c, i) => <Swatch key={i} label={`Color ${i + 1}`} value={c} show={(v) => d.show({ colors: l.colors.with(i, v) }, l.id)} keep={(v) => keep({ colors: l.colors.with(i, v) })} />)}
        {l.colors.length < 8 && <button type="button" className="fx-add" onClick={() => keep({ colors: [...l.colors, "#ffffff"] })}>＋ Color</button>}
        {l.colors.length > 1 && <button type="button" className="fx-drop" onClick={() => keep({ colors: l.colors.slice(0, -1) })}>Remove last</button>}
      </div></section>
      <div>{NUMBERS.map((n) => <Slide key={n.is} is={n.is} name={n.name} step={n.step} unit={units[n.unit]} value={l[n.is]} show={(v) => d.show({ [n.is]: v }, l.id)} keep={(v) => keep({ [n.is]: v })} />)}</div>
      <div className="fx-checks">{check("glows", "Glows")}{check("middle", "Starts in the middle")}</div>
    </>
  );
}
/** A number that's shown as it's dragged, and kept once it's let go. */
function Slide({ is, name, value, step, unit = "", show, keep }: { is: FxNumber; name: string; value: number; step: number; unit?: string; show: (n: number) => void; keep: (n: number) => void }) {
  const [min, max] = FX_FROM_TO[is], at = useRef(value), from = useRef(value), [n, setN] = useState(value);
  useEffect(() => { at.current = from.current = value; setN(value); }, [value]);
  const moved = useRef(false), done = () => { if (moved.current) { moved.current = false; keep(at.current); } };
  const words = `${Math.round(n * 100) / 100}${unit ? (unit.startsWith("°") ? "" : " ") + unit : ""}`;
  return <label className="fx-slide"><span>{name}</span><input type="range" min={min} max={max} step={step} value={n} aria-valuetext={words} onChange={(e) => { at.current = Number(e.target.value); moved.current = true; setN(at.current); show(at.current); }} onPointerUp={done} onKeyUp={done} onBlur={done} /><output>{words}</output></label>;
}
/** A color, shown as it's picked and kept once the picker is closed. */
function Swatch({ label, value, show, keep }: { label: string; value: string; show: (v: string) => void; keep: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null), latest = useRef(keep);
  latest.current = keep;
  useEffect(() => { const el = ref.current!, done = () => latest.current(el.value); el.addEventListener("change", done); return () => el.removeEventListener("change", done); }, []);
  useEffect(() => { ref.current!.value = value; }, [value]);
  return <input ref={ref} type="color" aria-label={label} defaultValue={value} onInput={(e) => show(e.currentTarget.value)} />;
}

/** The one that something has, over what it was opened from: how it looks or sounds, and what it's made of. */
export function EffectInPlace({ className, ...props }: Props & { className: string }) {
  const d = useDesigner(props);
  // There's nothing to see of a new one yet, so what's under it still shows.
  return <div role="region" aria-label="Effect" className={`fx-place ${d.starting ? "fx-starting" : ""} ${className}`}>{!d.starting && <EffectView d={d} />}<aside aria-label="Effect"><EffectPanel d={d} /></aside></div>;
}
/** The three parts side by side, for a page that has nothing else. */
export function EffectDesigner({ children, ...props }: Props & { children?: ReactNode }) {
  const d = useDesigner(props);
  return <div className="fx-page"><aside aria-label="Effects"><h2>Effects</h2><EffectList d={d} /></aside><EffectView d={d} /><aside aria-label="Effect"><EffectPanel d={d} /></aside>{children}</div>;
}
