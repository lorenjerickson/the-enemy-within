"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import type { MediaAsset, ScopeRef } from "@wanderlust/contracts";
import { NavHeader } from "@wanderlust/ui";
import { addHeld, removeNow } from "../app/holds-actions";
import { homeOf } from "../lib/held-at";
import type { Crumb } from "../lib/locations";
import { LAYERS, type Layer, type NewLevel } from "../lib/map-editor";
import { useConfirm } from "./Confirm";
import { Crumbs } from "./Crumbs";
import { DropPicture, MapSettings } from "./MapLayer";
import { NewTitle, SavedTitle } from "./SavedText";
import { useTokenSpace } from "./SystemLists";

/** The world or campaign a level's in, as its other pages have it at the top left. */
export type Area = { title: string; subtitle: string; back: { label: string; href: string } };

/** What's down the left of a level's map: whose it is, and the layers. */
export function LevelSide({ area, layer, hidden, count, toggle, open }: { area: Area; layer: Layer | null; hidden: ReadonlySet<Layer>; count: (l: Layer) => number; /** Without these there's no level yet. */ toggle?: (l: Layer) => void; open?: (l: Layer) => void }) {
  return (
    <aside className="absolute inset-y-0 left-0 flex w-[224px] flex-col border-r border-line-subtle bg-surface-1 px-2 py-2.5">
      <NavHeader link={Link} {...area} />
      <nav aria-label="Layers" className={`min-h-0 overflow-auto ${open ? "" : "opacity-50"}`}>
        <h2 className="m-0 mb-1 px-2 text-small font-semibold text-fg">Layers</h2>
        <ul className="m-0 list-none p-0">{LAYERS.map((l) => { const on = layer === l, eye = !hidden.has(l); return (
          <li key={l} className="flex items-center">
            <button type="button" disabled={!toggle} aria-pressed={eye} aria-label={`Show ${l}`} title={eye ? `Hide ${l}` : `Show ${l}`} onClick={() => toggle?.(l)} className={`grid h-8 w-9 shrink-0 cursor-pointer place-items-center border-0 bg-transparent p-0 disabled:cursor-default ${eye ? "text-fg-secondary" : "text-fg-muted"}`}>
              <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" opacity={eye ? 1 : 0.5} />{eye ? <circle cx="12" cy="12" r="3" /> : <path d="M4 20 20 4" />}</svg>
            </button>
            <button type="button" disabled={!open} aria-pressed={on} onClick={() => open?.(l)} className={`flex h-8 min-w-0 flex-1 cursor-pointer items-center justify-between rounded-[6px] border-0 px-2 text-left text-small disabled:cursor-default ${on ? "bg-amber-tint font-semibold text-fg" : "bg-transparent text-fg enabled:hover:bg-surface-2"}`}><span>{l}</span>{" "}{!!count(l) && <span className="font-normal text-fg-secondary">{count(l)}</span>}</button>
          </li>); })}</ul>
      </nav>
    </aside>
  );
}

/** Over a level's map: the way to it, its name and what's done to it as a whole. As high as the map starts below it. */
export const HEAD = 98;
export function LevelHead({ way, wide, children }: { way: Crumb[]; /** Nothing's open on the right. */ wide: boolean; children: ReactNode }) {
  return (
    <header style={{ height: HEAD }} className={`absolute left-[224px] top-0 z-10 flex flex-col gap-1 border-b border-line-subtle bg-canvas px-7 pt-5 ${wide ? "right-0" : "right-80"}`}>
      <Crumbs way={way} />
      <div className="flex items-start gap-4">{children}</div>
    </header>
  );
}
/** A level's name, and removing it. `settled`: once what's on its way is saved. */
export function LevelName({ scope, level, way, save, settled, problem }: { scope: ScopeRef; level: { id: string; name: string; /** Its system's field for that. */ named: string | null }; way: Crumb[]; save: (name: string) => void; settled: () => Promise<unknown>; problem: (s: string) => void }) {
  const router = useRouter(), confirm = useConfirm();
  const remove = async () => {
    if (!(await confirm({ title: `Remove ${level.name}?`, message: "Everything drawn on it goes too. It stays in published versions.", confirm: "Remove", danger: true }))) return;
    await settled();
    const r = await removeNow(scope, level.id);
    if (r.ok) router.push(way.at(-1)!.href);
    else problem(r.message);
  };
  return <>
    {level.named ? <SavedTitle label="Name of this level" value={level.name} save={save} /> : <h1 className="m-0 min-w-0 flex-1 truncate text-display text-fg">{level.name}</h1>}
    <button type="button" onClick={remove} className="mt-1.5 h-8 shrink-0 cursor-pointer rounded-[6px] border-0 bg-transparent px-2.5 text-small text-danger hover:bg-danger-tint">Remove level</button>
  </>;
}

const none = () => {};
/** A level that isn't there yet: its map as it'll be, with nothing to do to it until it has a name. */
export function NewLevelView({ scope, area, way, of, pictures }: { scope: ScopeRef; area: Area; way: Crumb[]; of: NewLevel; pictures: MediaAsset[] }) {
  const router = useRouter(), { unit } = useTokenSpace(), getting = { doing: null, problem: "", upload: none, generate: async () => false };
  return (
    <div className="relative h-full min-h-[560px] overflow-hidden bg-map-ground">
      <LevelSide area={area} layer="Map" hidden={new Set()} count={() => 0} />
      <LevelHead way={way} wide={false}><NewTitle label="Name this level" make={async (s) => { const r = await addHeld(scope, { in: of.in, is: of.is, values: of.name ? { [of.name]: s } : {} }); if (!r.ok) return r.message; return () => router.replace(`${homeOf(scope)}/things/${r.value.id}/map`); }} /></LevelHead>
      <div inert className="opacity-50"><DropPicture getting={getting} className="bottom-10 left-[264px] right-[360px] top-[138px]" /></div>
      <aside inert aria-label="Map" className="absolute inset-y-0 right-0 flex w-80 flex-col overflow-hidden border-l border-line-subtle bg-surface-1">
        <h2 className="m-0 px-4 pb-3 pt-3 text-heading text-fg">Map</h2>
        <div className="flex min-h-0 flex-1 flex-col opacity-50"><MapSettings getting={getting} pictures={pictures} picture={null} choose={none} clear={none} across={0} image={null} space={1} unit={unit} measure={none} note={null} /></div>
      </aside>
    </div>
  );
}
