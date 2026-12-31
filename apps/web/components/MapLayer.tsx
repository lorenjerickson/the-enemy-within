"use client";
import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from "react";
import { MEDIA_TYPES, type MediaAsset } from "@wanderlust/contracts";
import { Button, Field, Input } from "@wanderlust/ui";
import { generateMedia } from "../app/media-actions";
import type { Spot } from "../lib/level-board";
import { downOf, far } from "../lib/level-scale";
import { picturesIn, slideOf, slidTo } from "../lib/level-token";
import { uploadFile } from "../lib/upload";

/** Getting a level a picture that the world doesn't have yet: one from their computer, or one made from what they say it shows. */
export type Getting = { doing: { text: string; part?: number } | null; problem: string; upload: (f: File | undefined) => void; generate: (description: string) => Promise<boolean> };
export function useGetting(worldId: string, got: (a: MediaAsset) => void): Getting {
  const [doing, setDoing] = useState<Getting["doing"]>(null), [problem, setProblem] = useState("");
  const use = (r: { ok: true; value: MediaAsset } | { ok: false; message: string }) => { setDoing(null); if (r.ok) got(r.value); else setProblem(r.message); return r.ok; };
  return {
    doing, problem,
    upload: (f) => {
      if (!f || doing) return;
      setProblem("");
      if (!f.type.startsWith("image/")) return setProblem(`${f.name} isn’t a picture.`);
      setDoing({ text: `Uploading ${f.name}`, part: 0 });
      void uploadFile(worldId, f, "map", (part) => setDoing({ text: `Uploading ${f.name}`, part })).catch(() => ({ ok: false as const, message: `${f.name} couldn’t be sent. Try again.` })).then(use);
    },
    generate: async (description) => {
      setProblem("");
      setDoing({ text: "Generating the picture. This can take a minute or two." });
      return use(await generateMedia(worldId, description).catch(() => ({ ok: false as const, message: "The picture wasn’t made. Try again." })));
    },
  };
}
function Doing({ getting: { doing, problem } }: { getting: Getting }) {
  return <>
    {doing && <p role="status" className="m-0 text-small text-fg-secondary">{doing.text}{doing.part !== undefined && <>: {Math.round(doing.part * 100)}% <progress max={1} value={doing.part} className="w-full" /></>}</p>}
    {problem && <p role="alert" className="m-0 text-small text-danger">{problem}</p>}
  </>;
}

/** Where a level's map will be, while it has no picture: one can be dropped on it. */
export function DropPicture({ getting, className }: { getting: Getting; className: string }) {
  const [over, setOver] = useState(false), on = (is: boolean) => (e: DragEvent) => { e.preventDefault(); setOver(is); };
  return (
    <div data-drop="" onDragOver={on(true)} onDragLeave={on(false)} onDrop={(e) => { on(false)(e); getting.upload(e.dataTransfer.files[0]); }}
      className={`absolute grid place-items-center rounded-[10px] border-2 border-dashed p-6 text-center ${over ? "border-amber bg-amber-tint" : "border-line bg-surface-1/85"} ${className}`}>
      <div>{getting.doing ? <Doing getting={getting} /> : <><p className="m-0 mb-1.5 text-heading text-fg">Drop this level’s picture here</p><p className="m-0 text-small text-fg-secondary">A floor plan, a battle map or a sketch.</p></>}</div>
    </div>
  );
}

/** Where a level's picture comes from: their computer, what they say it shows, or the world's own media. */
function Pictures({ getting, pictures, chosen, choose }: { getting: Getting; pictures: MediaAsset[]; chosen: string | null; choose: (a: MediaAsset) => void }) {
  const file = useRef<HTMLInputElement>(null), [says, setSays] = useState(""), [query, setQuery] = useState(""), busy = !!getting.doing, found = picturesIn(pictures, query);
  return <>
    <Button className="w-full" icon="upload" disabled={busy} onClick={() => file.current?.click()}>Upload a picture</Button>
    <input ref={file} type="file" aria-label="Upload a picture" accept={Object.values(MEDIA_TYPES).flat().filter((t) => t.startsWith("image/")).join(",")} hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; getting.upload(f); }} />
    <form className="flex flex-col items-start gap-2" onSubmit={async (e) => { e.preventDefault(); if (says.trim() && (await getting.generate(says.trim()))) setSays(""); }}>
      <div className="w-full"><Field id="picture-says" label="Or describe one"><textarea rows={2} maxLength={4000} value={says} onChange={(e) => setSays(e.target.value)} placeholder="A roadside inn at night, seen from above" className="min-h-[62px] w-full resize-y rounded-[6px] border border-line bg-surface-2 px-2.5 py-2 text-small text-fg" /></Field></div>
      <Button type="submit" disabled={busy || !says.trim()}>Generate</Button>
    </form>
    <Doing getting={getting} />
    {!!pictures.length && <div>
      <h4 className="m-0 mb-1.5 text-small font-normal text-fg-secondary">Or use one from this world</h4>
      <Input type="search" aria-label="Search pictures" placeholder="Search pictures" value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul className="m-0 mt-2.5 grid list-none grid-cols-2 gap-x-2 gap-y-2.5 p-0">{found.map((a) => <li key={a.id}><button type="button" disabled={busy} aria-pressed={a.id === chosen} onClick={() => choose(a)} className={`w-full cursor-pointer rounded-[8px] border-0 bg-transparent p-1 text-left text-small text-fg ${a.id === chosen ? "outline outline-2 outline-amber" : "hover:bg-surface-2"}`}><img src={a.url} alt="" loading="lazy" className="block h-[84px] w-full rounded-[5px] object-cover" /><span className="mt-1 block truncate">{a.name}</span></button></li>)}</ul>
      {!found.length && <p className="m-0 mt-2.5 text-small text-fg-secondary">No picture matches that.</p>}
    </div>}
  </>;
}

/** The Map layer: the level's picture, and how big it is, told by a token on it. `measure`: `soon` while it's still being typed or slid. */
export function MapSettings({ getting, pictures, picture, choose, clear, across, image, space, unit, measure, note }: {
  getting: Getting; pictures: MediaAsset[]; picture: MediaAsset | null; choose: (a: MediaAsset) => void; clear: () => void;
  across: number; image: { width: number; height: number } | null; space: number; unit: string; measure: (across: number, soon: boolean) => void; note: string | null;
}) {
  const [changing, setChanging] = useState(false), [clearing, setClearing] = useState(false), [typed, setTyped] = useState<string | null>(null);
  useEffect(() => { setChanging(false); setClearing(false); }, [picture?.id]);
  const from = <Pictures getting={getting} pictures={pictures} chosen={picture?.id ?? null} choose={(a) => (a.id === picture?.id ? setChanging(false) : choose(a))} />, h3 = "m-0 text-small font-semibold text-fg-secondary";
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-auto">
      <section className={`flex flex-col gap-3.5 px-4 pb-4 ${picture && !changing ? "border-b border-line-subtle" : ""}`}>
        <h3 className={h3}>Picture</h3>
        {picture ? <div className="flex items-center gap-3"><img src={picture.url} alt="" className="h-[70px] w-[104px] shrink-0 rounded-[5px] object-cover" /><div className="flex min-w-0 flex-col items-start gap-2"><span className="max-w-full truncate text-small font-semibold text-fg">{picture.name}</span><Button aria-expanded={changing} onClick={() => setChanging(!changing)}>{changing ? "Keep this picture" : "Change picture"}</Button></div></div> : null}
        {(!picture || changing) && from}
      </section>
      {picture && !changing && <>
        <section className="flex flex-col gap-3.5 px-4 py-3.5">
          <h3 className={h3}>Token size</h3>
          <p className="m-0 text-small text-fg-secondary">Make the token look right next to the doors and furniture. Drag its edge, or use the slider. Drag its middle to try it somewhere else.</p>
          <div className="flex items-center gap-2.5"><Dot size={12} /><input type="range" aria-label="Token size on the picture" min={0} max={100} step={0.5} value={slideOf(across, space)} aria-valuetext={`The picture is ${far(across, unit)} across`} onChange={(e) => measure(slidTo(Number(e.target.value), space), true)} className="min-w-0 flex-1 accent-amber" /><Dot size={24} /></div>
          <p className="m-0 text-small text-fg-secondary">A token takes up {far(space, unit)} in your system.</p>
          <Field id="picture-across" label="The whole picture is"><span className="flex items-center gap-2 text-small text-fg"><span className="w-[92px]"><Input id="picture-across" type="number" min={0} step="any" value={typed ?? String(across)} onChange={(e) => { setTyped(e.target.value); const n = Number(e.target.value); if (n > 0) measure(n, true); }} onBlur={() => setTyped(null)} /></span>{unit} across{image ? ` and ${far(downOf(across, image), unit)} down` : ""}</span></Field>
          {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
        </section>
        <div className="mt-auto border-t border-line-subtle px-4 py-3.5">{clearing ? (
          <div role="alertdialog" aria-label="Clear map" className="flex flex-col gap-2.5 rounded-[6px] bg-danger-tint p-3">
            <p className="m-0 text-small text-fg">Take the picture off this level? What you’ve drawn is kept, and shows again when the level has a picture.</p>
            <div className="flex gap-2"><Button kind="danger" onClick={clear}>Clear it</Button><Button autoFocus onClick={() => setClearing(false)}>Keep it</Button></div>
          </div>
        ) : <Button kind="danger" className="w-full" onClick={() => setClearing(true)}>Clear map</Button>}</div>
      </>}
      {note && (!picture || changing) && <p role="alert" className="m-0 px-4 pb-4 text-small text-danger">{note}</p>}
    </div>
  );
}
const Dot = ({ size }: { size: number }) => <span aria-hidden="true" className="shrink-0 rounded-full" style={{ width: size, height: size, background: "#5b7fa6" }} />;

/** One token on the picture, to see how big things are next to it. It's only there while the scale is being set. `r` and `at` are as the level's drawn. */
export function TokenGuide({ at, r, px, words, nudge }: { at: Spot; r: number; px: number; words: string; nudge: (x: number, y: number) => void }) {
  const keys: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const key = (e: KeyboardEvent) => { const by = keys[e.key]; if (!by) return; e.preventDefault(); e.stopPropagation(); nudge(...by); };
  return (
    <g>
      <g data-guide="move" tabIndex={0} role="button" aria-label={`A token, ${words} across. Use the arrows to move it.`} onKeyDown={key} className="cursor-grab focus-visible:outline-none [&:focus-visible_.edge]:stroke-fg">
        <circle cx={at.x} cy={at.y} r={r} fill="#33506f" stroke="#0f1217" strokeWidth={6 * px} />
        <circle cx={at.x} cy={at.y} r={r} fill="none" stroke="#ffc400" strokeWidth={3 * px} className="edge" />
        <g transform={`translate(${at.x} ${at.y}) scale(${r / 25})`} fill="#dfe8f2"><circle cx={0} cy={-7} r={6.5} /><path d="M-12 14c0-9 5-13 12-13s12 4 12 13z" /></g>
      </g>
      <text transform={`translate(${at.x} ${at.y + r}) scale(${px})`} y={19} textAnchor="middle" fontSize={12} fontWeight={600} strokeWidth={4} strokeLinejoin="round" style={{ paintOrder: "stroke" }} className="pointer-events-none fill-fg stroke-surface-1">Token, {words}</text>
      {/* All of its edge can be taken hold of, and one spot of it says so. */}
      <g data-guide="size" className="cursor-ew-resize"><title>Resize</title><circle cx={at.x} cy={at.y} r={r} fill="none" stroke="transparent" pointerEvents="stroke" strokeWidth={8 * px} /><circle cx={at.x + r} cy={at.y} r={12 * px} fill="transparent" /><circle cx={at.x + r} cy={at.y} r={6 * px} fill="#ffc400" stroke="#1b1307" strokeWidth={2 * px} /></g>
    </g>
  );
}
