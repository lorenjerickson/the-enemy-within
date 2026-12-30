"use client";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Select } from "@wanderlust/ui";
import { addHeld, saveHeld } from "../app/holds-actions";
import { within, type Board, type Placed, type Spot, type Tool } from "../lib/level-board";
import type { Keep } from "./HeldEditor";
import { LevelPicture } from "./LevelPicture";

/**
 * A level's picture with what's on it. To add something the GM says what it is, then clicks where it goes; it's the
 * level's from then on, and its fields open beside the picture. Dragging something changes its position and nothing else.
 */
export function LevelBoard({ worldId, board, chosen = null, beside, url, across, unit, keep }: {
  worldId: string; board: Board | null; chosen?: string | null; /** Whose fields are beside it. */ beside?: string; url: string | null; across: number | null; unit: string;
  /** Saves what's beside it, before that's left. */ keep: Keep;
}) {
  const router = useRouter(), [busy, start] = useTransition(), [note, setNote] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool | null>(null), [what, setWhat] = useState("");
  const [placed, setPlaced] = useState<Placed[]>(board?.placed ?? []);
  useEffect(() => { setPlaced(board?.placed ?? []); }, [board]);
  const here = `/worlds/${worldId}/things/${board?.id}`, open = (id: string) => router.push(`${here}?on=${id}`);
  const stop = () => { setTool(null); setWhat(""); setNote(null); };
  const place = (at: Spot, size: { across: number; down: number }) => tool && !busy && start(async () => {
    if (!(await keep())) return;
    const r = await addHeld(worldId, { in: { thing: board!.id, field: tool.field, under: null }, is: tool.is, values: { [tool.position]: within(at, size.across, size.down), ...(tool.what && what ? { [tool.what.key]: what } : {}) } });
    if (!r.ok) return setNote(r.message);
    stop();
    open(r.value.id);
  });
  const move = (id: string, to: Spot, size: { across: number; down: number }) => {
    const p = placed.find((x) => x.thing.id === id)!, at = within(to, size.across, size.down), show = (thing: Placed["thing"], where: Spot | null) => setPlaced((all) => all.map((x) => (x.thing.id === id ? { ...x, thing, at: where } : x)));
    if (busy) return;
    setNote(null);
    show(p.thing, at);
    start(async () => {
      // When it's what's open beside the picture, what's been filled in there is kept too.
      const kept = id === beside ? await keep() : p.thing;
      if (!kept) return show(p.thing, p.at);
      const r = await saveHeld(worldId, kept, { ...kept.values, [p.position]: at });
      if (r.ok) return show(r.value, at);
      show(kept, p.at);
      setNote(r.message);
    });
  };
  const off = placed.filter((p) => !p.at), choose = tool?.what && !what;
  return (
    <div className="flex flex-col gap-2" aria-busy={busy}>
      <LevelPicture url={url} across={across} unit={unit} marks={placed.flatMap((p) => (p.at ? [{ id: p.thing.id, name: p.name, at: p.at }] : []))} chosen={chosen} placing={!!tool && !choose} place={place} move={move}
        open={(id) => start(async () => { if (await keep()) open(id); })}>
        {(ready) => board && !!board.tools.length && (
          <div className="flex min-h-9 flex-wrap items-center gap-2">
            {!tool ? board.tools.map((t) => <Button key={t.field + t.is} type="button" disabled={!ready} onClick={() => { setTool(t); setNote(null); }}>Add {t.name}</Button>) : <>
              {tool.what && <Select aria-label={tool.what.label} className="w-auto" value={what} onChange={(e) => setWhat(e.target.value)}>
                <option value="">{tool.what.choices.length ? `Choose what it is…` : `Nothing to choose yet`}</option>
                {tool.what.choices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>}
              <span role="status" className="text-small text-fg-secondary">{choose ? (tool.what!.choices.length ? "" : "The world has none. Add one to it first.") : "Now click where it goes."}</span>
              <Button type="button" kind="ghost" onClick={stop}>Cancel</Button>
            </>}
            {!ready && <span className="text-small text-fg-muted">Once the level has a picture and a scale, you can put things on it.</span>}
          </div>
        )}
      </LevelPicture>
      {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
      {!!off.length && <p className="m-0 flex flex-wrap items-center gap-2 text-small text-fg-secondary">Not on the picture yet: {off.map((p) => <Button key={p.thing.id} type="button" kind="ghost" onClick={() => open(p.thing.id)}>{p.name}</Button>)}</p>}
    </div>
  );
}
