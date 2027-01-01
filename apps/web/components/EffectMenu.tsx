"use client";
import { useEffect, useRef, useState } from "react";
import type { Fx } from "../lib/effects";

/** Choosing one of the effects there are, or making one: the same wherever something on a level has one. */
export type Having = { all: Fx[]; /** What the system that some come with is called. */ from?: string; open: (how: { id: string } | { make: Fx["kind"] }, from: string, chosen: (id: string) => void) => void };
export const calledFx = (x: Pick<Fx, "name">) => x.name || "No name", soundOrLook = (x: Pick<Fx, "kind">) => (x.kind === "visual" ? "Visual" : "Audio");
export const CELL = "flex h-9 w-full cursor-pointer items-center gap-1.5 rounded-[6px] border border-line bg-surface-2 px-2.5 text-left text-small text-fg hover:border-line-strong";
const ITEM = "block w-full cursor-pointer truncate rounded-[4px] border-0 bg-transparent px-2.5 py-1.5 text-left text-small text-fg hover:bg-amber-tint focus-visible:bg-amber-tint";
/** A menu under what opens it, for the keyboard too: `box` holds both. */
export function useMenu() {
  const [menu, setMenu] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setMenu(false); };
    box.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    addEventListener("pointerdown", away);
    return () => removeEventListener("pointerdown", away);
  }, [menu]);
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); setMenu(false); return box.current?.querySelector<HTMLElement>("[aria-haspopup]")?.focus(); }
    const by = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0, all = [...(box.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
    if (by) { e.preventDefault(); all[(all.indexOf(document.activeElement as HTMLElement) + by + all.length) % all.length]?.focus(); }
  };
  return { menu, setMenu, box, keys: menu ? keys : undefined };
}
/** Opened at the foot of a panel, it would be cut off. */
export const intoView = (el: HTMLElement | null) => { el?.scrollIntoView({ block: "nearest" }); };

export function EffectMenu({ effects, labelledBy, now, without = [], choose, open }: { effects: Having; labelledBy: string; /** The one that's chosen. */ now?: Fx; /** Those it has already. */ without?: string[]; choose: (id: string) => void; open: (how: { id: string } | { make: Fx["kind"] }) => void }) {
  const all = effects.all.filter((x) => !without.includes(x.id)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })), item = (says: string, does: () => void) => <button type="button" role="menuitem" onClick={does} className={ITEM}>{says}</button>;
  return (
    <div ref={intoView} role="menu" aria-labelledby={labelledBy} className="absolute right-0 top-full z-10 mt-1 w-[286px] rounded-[6px] border border-amber bg-surface-2 p-1 shadow-lg">
      {!!all.length && <div className="mb-1 max-h-[220px] overflow-auto border-b border-line-subtle pb-1">{all.map((x) => <button key={x.id} type="button" role="menuitem" aria-current={x === now || undefined} onClick={() => choose(x.id)} className={`${ITEM} flex items-center gap-2 ${x === now ? "bg-amber-tint" : ""}`}><span className="min-w-0 flex-1 truncate">{calledFx(x)}</span><span className="shrink-0 text-fg-muted">{soundOrLook(x)}{x.system && effects.from && ` · ${effects.from}`}</span></button>)}</div>}
      {now && item(`Open ${calledFx(now)}…`, () => open({ id: now.id }))}
      {item("Create a visual effect…", () => open({ make: "visual" }))}
      {item("Create an audio effect…", () => open({ make: "audio" }))}
    </div>
  );
}
