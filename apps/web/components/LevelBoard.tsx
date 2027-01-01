"use client";
import type { HeldThing, HeldValue, ScopeRef } from "@wanderlust/contracts";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { homeOf } from "../lib/held-at";
import { Button, buttonClasses, Select } from "@wanderlust/ui";
import { addHeld, putOn, saveHeld, saveOwn } from "../app/holds-actions";
import { isShape, type Shape } from "@wanderlust/engine/system/area";
import { kept as areaKept, SHAPE_NAMES } from "../lib/level-areas";
import { type Board, type Placed, type Spot, type Tool } from "../lib/level-board";
import type { Back } from "../lib/level-ways";
import { putBack } from "../lib/way-back";
import { LevelWays } from "./LevelWays";
import { type Mark, LevelPicture } from "./LevelPicture";

export type Keep = () => Promise<HeldThing | null>;

const DRAW: Record<Shape, string> = { rectangle: "Now drag from one corner to the other.", circle: "Now drag from its middle to its edge.", cone: "Now drag from its point to its far end.", line: "Now drag from one end to the other." };
/**
 * A level's picture with what's on it. To add something the GM says what it is, then clicks where it goes; it's the
 * level's from then on, and what's built there is drawn in the map editor. Its fields open beside the picture. On the level a campaign starts on, the area its party starts in is drawn the same way, and is the campaign's. Something with an area is drawn there, in the shape the GM
 * chooses. Dragging something changes its position or its area and nothing else.
 */
export function LevelBoard({ scope, board, chosen = null, beside, url, across, unit, keep, without }: {
  scope: ScopeRef; board: Board | null; chosen?: string | null; /** Whose fields are beside it. */ beside?: string; url: string | null; across: number | null; unit: string;
  /** Saves what's beside it, before that's left. */ keep: Keep; /** How light the level is with no lights on, when that's being changed. */ without?: number | null;
}) {
  const router = useRouter(), [busy, start] = useTransition(), [note, setNote] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool | null>(null), [what, setWhat] = useState(""), [shape, setShape] = useState<Shape | "">(""), [from, setFrom] = useState("");
  const copy = tool?.copies.find((c) => c.id === from), stamp = from ? copy?.stamp : tool?.stamp;
  const [placed, setPlaced] = useState<Placed[]>(board?.placed ?? []);
  useEffect(() => { setPlaced(board?.placed ?? []); }, [board]);
  const here = `${homeOf(scope)}/things/${board?.id}`, open = (id: string) => router.push(`${here}${placed.some((p) => p.thing.id === id && (p.line || p.light || p.token || p.found)) ? "/map" : ""}?on=${id}`);
  const stop = () => { setTool(null); setWhat(""); setShape(""); setFrom(""); setNote(null); };
  const place = (at: Spot | HeldValue) => tool && !busy && start(async () => {
    if (!(await keep())) return;
    const r = tool.own ? await saveOwn(scope, tool.own, { ...tool.own.values, [tool.key]: at }, true) : await addHeld(scope, { in: { thing: board!.id, field: tool.field, under: null }, is: tool.is, ...(from ? { from } : {}), values: { ...tool.says, [tool.key]: at, ...(tool.what && what ? { [tool.what.key]: what } : {}) } });
    if (!r.ok) return setNote(r.message);
    stop();
    open(r.value.id);
  });
  const change = (to: Mark) => {
    const id = to.id, p = placed.find((x) => x.thing.id === id)!, show = (thing: Placed["thing"], as: Pick<Placed, "at" | "area" | "line">) => setPlaced((all) => all.map((x) => (x.thing.id === id ? { ...x, thing, at: as.at, area: as.area, line: as.line } : x)));
    if (busy) return;
    setNote(null);
    show(p.thing, to);
    start(async () => {
      if (p.token) {
        const r = await putOn(scope, id, { level: { id: board!.id, field: p.token }, at: to.at });
        if (r.ok) return show(r.value.thing, to);
        show(p.thing, p);
        return setNote(r.message);
      }
      // When it's what's open beside the picture, what's been filled in there is kept too.
      const kept = id === beside ? await keep() : p.thing;
      if (!kept) return show(p.thing, p);
      const values = { ...kept.values, [p.key]: to.line ? { points: to.line } : to.area ? areaKept(to.area) : to.at }, r = p.own ? await saveOwn(scope, kept, values, true) : await saveHeld(scope, kept, values);
      if (r.ok) return show(r.value, to);
      show(kept, p);
      setNote(r.message);
    });
  };
  /** Puts the way back where the way here is, or as near as it fits on that picture, and opens it there to be moved. */
  const addBack = (b: Back) => !busy && start(async () => {
    if (!(await keep())) return;
    setNote(null);
    const r = await putBack(scope, b);
    if (!r.ok) return setNote(r.message);
    router.push(`${homeOf(scope)}/things/${b.in.thing}?on=${r.value.id}`);
  });
  const off = placed.filter((p) => !p.at), choose = !!tool?.what && !what, shapes = !!tool && tool.area !== undefined && !shape && !stamp;
  return (
    <div className="flex flex-col gap-2" aria-busy={busy}>
      <LevelPicture background={board?.background} none="This level has no picture yet. Edit the map to give it one." lands={board?.ways.coming.filter((c) => !c.back)} without={without === undefined ? board?.without : without} url={url} across={across} unit={unit} marks={placed.flatMap((p) => (p.at ? [{ id: p.thing.id, name: p.name, at: p.at, area: p.area, line: p.line, built: p.built, open: p.open, locked: p.locked, stoppedBy: p.stoppedBy, reach: p.reach, blocks: p.blocks, ground: p.ground, light: p.light, unnamed: p.name === p.thing.what, leads: p.leads }] : []))} chosen={chosen} placing={!tool || choose || shapes ? null : stamp ? "spot" : shape || "spot"} stoppedBy={copy?.stoppedBy ?? tool?.stoppedBy} place={(at) => place(stamp ? areaKept({ ...stamp, ...at }) : at)} draw={(area) => place(areaKept(area))} change={change}
        open={(id) => start(async () => { if (await keep()) open(id); })}>
        {(ready) => board && (
          <div className="flex min-h-9 flex-wrap items-center gap-2">
            {!tool && <Link href={`${here}/map`} className={buttonClasses("primary")} onClick={async (e) => { e.preventDefault(); if (await keep()) router.push(`${here}/map`); }}>Edit the map</Link>}
            {!tool ? board.tools.map((t) => <Button key={t.field + t.is} type="button" disabled={!ready} onClick={() => { setTool(t); setShape(t.area ?? ""); setNote(null); }}>Add {t.name}</Button>) : <>
              {tool.what && <Select aria-label={tool.what.label} className="w-auto" value={what} onChange={(e) => setWhat(e.target.value)}>
                <option value="">{tool.what.choices.length ? `Choose what it is…` : `Nothing to choose yet`}</option>
                {tool.what.choices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>}
              {!!tool.copies.length && <Select aria-label="Copy of" className="w-auto" value={from} onChange={(e) => { setFrom(e.target.value); setShape(tool.copies.find((c) => c.id === e.target.value)?.area ?? tool.area ?? ""); }}>
                <option value="">New {tool.name}</option>
                {tool.copies.map((c) => <option key={c.id} value={c.id}>A copy of {c.name}</option>)}
              </Select>}
              {tool.area !== undefined && !stamp && <Select aria-label="Shape" className="w-auto" value={shape} onChange={(e) => setShape(isShape(e.target.value) ? e.target.value : "")}>
                <option value="">Choose a shape…</option>
                {SHAPE_NAMES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </Select>}
              <span role="status" className="text-small text-fg-secondary">{choose ? (tool.what!.choices.length ? "" : "The world has none. Add one to it first.") : shapes ? "" : stamp ? "Now click where it goes." : shape ? DRAW[shape] : "Now click where it goes."}</span>
              <Button type="button" kind="ghost" onClick={stop}>Cancel</Button>
            </>}
            {!ready && <span className="text-small text-fg-muted">Once the level has a picture and a scale, you can put things on it.</span>}
          </div>
        )}
      </LevelPicture>
      {board && <LevelWays level={board.id} ways={board.ways} busy={busy} add={addBack} go={(thing, on) => start(async () => { if (await keep()) router.push(`${homeOf(scope)}/things/${thing}${on ? `?on=${on}` : ""}`); })} />}
      {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
      {!!off.length && <p className="m-0 flex flex-wrap items-center gap-2 text-small text-fg-secondary">Not on the picture yet: {off.map((p) => <Button key={p.thing.id} type="button" kind="ghost" onClick={() => open(p.thing.id)}>{p.name}</Button>)}</p>}
    </div>
  );
}
