"use client";
import Link from "next/link";
import type { ScopeRef } from "@wanderlust/contracts";
import { useState, useTransition, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { homeOf } from "../lib/held-at";
import { Button } from "@wanderlust/ui";
import { removeHeld, saveOwn } from "../app/holds-actions";
import type { Board, Placed } from "../lib/level-board";
import { useConfirm } from "./Confirm";
import { HeldEditor } from "./HeldEditor";
import { LevelBoard } from "./LevelBoard";
import { useTokenSpace } from "./SystemLists";

/** A level's picture with one of the things on it open: its fields are beside the picture. `more`: how it's placed says more than what it is and where. */
export function LevelBeside({ scope, here, level, board, spot, name, more, url, across, editor }: { scope: ScopeRef; here: string; level: string; board: Board; spot: Placed; name: string; more: boolean; url: string | null; across: number | null; editor: Omit<ComponentProps<typeof HeldEditor>, "around"> }) {
  const router = useRouter(), confirm = useConfirm(), { unit } = useTokenSpace(), [busy, start] = useTransition(), [note, setNote] = useState<string | null>(null);
  const remove = async () => {
    if (!(await confirm({ title: `Take ${name} off ${level}?`, message: spot.own ? "The party won’t have a place to start here until another is drawn. It stays in published versions." : "It’s gone from the level, with anything that’s only in it. It stays in published versions.", confirm: "Take it off", danger: true }))) return;
    start(async () => { const r = spot.own ? await saveOwn(scope, spot.thing, { ...spot.thing.values, [spot.key]: null }, true) : await removeHeld(scope, spot.thing); if (r.ok) router.push(here); else setNote(r.message); });
  };
  return <HeldEditor key={editor.initial!.id} {...editor} around={(form, keep) => (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <LevelBoard scope={scope} board={board} chosen={spot.thing.id} beside={editor.initial!.id} keep={keep} url={url} across={across} unit={unit} />
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex items-center justify-between gap-2"><h3 className="m-0 min-w-0 truncate text-body font-semibold text-fg">{name}</h3><Link href={here} className="shrink-0 text-small text-fg-secondary">Back to {level}</Link></div>
        {form}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
          {more ? <Link href={`${homeOf(scope)}/things/${spot.thing.id}`} className="text-small text-fg-secondary">How it’s placed</Link> : <span />}
          <Button type="button" kind="danger" disabled={busy} onClick={remove}>Take off {level}</Button>
        </div>
        {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
      </div>
    </div>
  )} />;
}
