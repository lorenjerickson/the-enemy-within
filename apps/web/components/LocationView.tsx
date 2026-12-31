"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type ReactNode } from "react";
import type { HeldBlank, HeldThing, HeldValue, MediaAsset, ScopeRef } from "@wanderlust/contracts";
import { cx } from "@wanderlust/ui";
import { addHeld, addPart, removeNow, saveField } from "../app/holds-actions";
import { valuesFrom } from "../lib/held";
import { homeOf } from "../lib/held-at";
import { far } from "../lib/level-scale";
import type { Crumb } from "../lib/locations";
import { useConfirm } from "./Confirm";
import { Crumbs } from "./Crumbs";
import { HeldSetting } from "./HeldSetting";
import { NewTitle, SavedArea, SavedTitle } from "./SavedText";
import { useTokenSpace } from "./SystemLists";

/** One of the pictures on the page: a level, or a location in this one. */
export type Card = { id: string; name: string; url: string | null; /** How far across a level is. */ across?: number | null; /** How many levels a location has. */ levels?: number };
/** Something written about it: the field, what that holds, and what's there. */
export type Written = { field: string; label: string; is: string; id: string | null; parts: { key: string; label: string; value: string }[] };

/**
 * A location, and what it holds: what's written about it, its levels and the locations in it. Everything's saved as it's
 * changed. A new one is the same page, empty: naming it makes it, and until then there's nothing else to do to it.
 */
export function LocationView({ scope, way, location, make, name, written, rest, media, levels, inner, goes, first = false }: {
  scope: ScopeRef; way: Crumb[]; location: HeldThing | null; /** Where a new one goes, and what it is. */ make?: { in: { thing: string | null; field: string; under: null }; is: string }; /** The field its name's in. */ name: string | null;
  written: Written[]; /** What else the designer gave it. */ rest: HeldBlank[]; media: MediaAsset[]; levels: Card[] | null; /** Nothing when its system doesn't put locations in others. */ inner: Card[] | null; /** What goes with it when it's removed. */ goes: string; /** The world has none yet. */ first?: boolean;
}) {
  const router = useRouter(), confirm = useConfirm(), { unit } = useTokenSpace(), home = homeOf(scope), id = location?.id, off = !location;
  const [note, setNote] = useState(""), [assets, setAssets] = useState(media), tail = useRef<Promise<unknown>>(Promise.resolve()), waits = useRef(0), made = useRef<Record<string, string>>({});
  /** One after another, so that what's written first is there for what's written next. */
  const queue = (does: () => Promise<{ ok: true } | { ok: false; message: string }>) => {
    waits.current++;
    setNote("");
    tail.current = tail.current.then(does).then((r) => { if (!r.ok) setNote(r.message); }, () => setNote("That wasn’t saved. Check your connection, then try again.")).finally(() => { if (!--waits.current) router.refresh(); });
  };
  const keep = (field: string, value: HeldValue) => queue(() => saveField(scope, id!, field, value));
  const write = (w: Written, key: string, s: string) => queue(async () => {
    const there = w.id ?? made.current[w.field];
    if (there) return saveField(scope, there, key, s || null);
    const r = await addPart(scope, id!, w.field, { is: w.is, values: { [key]: s || null } });
    if (r.ok) made.current[w.field] = r.value.made.id;
    return r;
  });
  const remove = async () => {
    if (!(await confirm({ title: `Remove ${location!.name}?`, message: `${goes}It stays in published versions.`, confirm: "Remove", danger: true }))) return;
    await tail.current;
    const r = await removeNow(scope, id!);
    if (r.ok) router.push(way.at(-1)!.href === home ? `${home}/locations` : way.at(-1)!.href);
    else setNote(r.message);
  };
  return (
    <section aria-label={location?.name ?? "New location"} className="flex flex-col gap-6">
      <header className="flex flex-col gap-1.5">
        <Crumbs way={way} />
        <div className="flex items-center gap-4">
          {location ? name ? <SavedTitle label="Name of this location" value={location.name} save={(s) => keep(name, s)} /> : <h1 className="m-0 min-w-0 flex-1 truncate text-display text-fg">{location.name}</h1>
            : <NewTitle label="Name this location" make={async (s) => { const r = await addHeld(scope, { ...make!, values: name ? { [name]: s } : {} }); if (!r.ok) return r.message; return () => router.replace(`${home}/locations/${r.value.id}`); }} />}
          {location && <button type="button" onClick={remove} className="h-8 shrink-0 cursor-pointer rounded-[6px] border-0 bg-transparent px-2.5 text-small text-danger hover:bg-danger-tint">Remove location</button>}
        </div>
        {first && <p className="m-0 text-small text-fg-secondary">Start with the place that holds everything else: a region, a city, or just one building.</p>}
        {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
      </header>
      {written.map((w) => <Part key={w.field} title={w.label}><div className="grid gap-3.5 md:grid-cols-[repeat(auto-fit,minmax(200px,1fr))]">{w.parts.map((p) => <SavedArea key={p.key} id={`${w.field}-${p.key}`} label={p.label} disabled={off} value={p.value} save={(s) => write(w, p.key, s)} />)}</div></Part>)}
      {!!rest.length && location && <div className="grid items-start gap-3.5 md:grid-cols-3">{rest.map((b) => <HeldSetting key={b.key} id={`own-${b.key}`} b={b} library={{ worldId: scope.worldId, assets, added: (a) => setAssets((all) => [a, ...all]) }} value={location.values} set={(s) => keep(b.key, valuesFrom([b], { [b.key]: s })[b.key]!)} />)}</div>}
      {levels && <Part title="Levels"><Cards cards={levels} to={(c) => `${home}/things/${c.id}/map`} says={(c) => (c.across ? `${far(c.across, unit)} across` : c.url ? "" : "No picture yet")} more="New level" href={id ? `${home}/things/new/map?in=${id}` : null} /></Part>}
      {inner && <Part title={`Locations in ${location?.name ?? "it"}`}><Cards cards={inner} to={(c) => `${home}/locations/${c.id}`} says={(c) => (c.levels === 1 ? "1 level" : `${c.levels || "No"} levels`)} more="New location" href={id ? `${home}/locations/new?in=${id}` : null} /></Part>}
    </section>
  );
}
const Part = ({ title, children }: { title: string; children: ReactNode }) => <section className="flex flex-col gap-2.5"><h2 className="m-0 text-title text-fg">{title}</h2>{children}</section>;
function Cards({ cards, to, says, more, href }: { cards: Card[]; to: (c: Card) => string; says: (c: Card) => string; more: string; href: string | null }) {
  const plus = "grid min-h-[196px] place-items-center rounded-[8px] border border-dashed border-line text-body-strong text-fg no-underline";
  return (
    <ul className="m-0 grid list-none gap-3.5 p-0 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {cards.map((c) => <li key={c.id}><Link href={to(c)} className="flex h-full min-h-[196px] flex-col gap-2 rounded-[8px] border border-line-subtle bg-surface-1 p-2 text-fg no-underline hover:border-line hover:bg-surface-2">
        {c.url ? <img src={c.url} alt="" loading="lazy" className="block h-[140px] w-full rounded-[5px] object-cover" /> : <span className="block h-[140px] rounded-[5px] bg-map-ground" />}
        <span className="flex min-w-0 flex-col px-1 pb-1"><span className="truncate text-body-strong">{c.name}</span>{says(c) && <span className="text-small text-fg-secondary">{says(c)}</span>}</span>
      </Link></li>)}
      <li>{href ? <Link href={href} className={cx(plus, "h-full hover:border-amber hover:bg-surface-1")}><span>＋ {more}</span></Link> : <span aria-disabled="true" className={cx(plus, "h-full opacity-50")}>＋ {more}</span>}</li>
    </ul>
  );
}
