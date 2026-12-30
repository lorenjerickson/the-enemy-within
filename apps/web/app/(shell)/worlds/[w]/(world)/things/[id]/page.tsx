import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { buttonClasses } from "@wanderlust/ui";
import { LevelBeside } from "../../../../../../../components/LevelBeside";
import { HeldEditor } from "../../../../../../../components/HeldEditor";
import { asking } from "../../../../../../../lib/asking";
import { goesToo, nameIn, pickedBy, picksFor, wayTo } from "../../../../../../../lib/held";
import { boardOf, whatIn } from "../../../../../../../lib/level-board";
import { place, worldMedia } from "../../../../../../../lib/scope";
import { worldThings } from "../../../../../../../lib/things";

/** One of the world's things that lives in another, or `new`: one made in a field of another, or of the world itself. */
export default async function WorldThingPage({ params, searchParams }: { params: Promise<{ w: string; id: string }>; searchParams: Promise<{ in?: string; field?: string; under?: string; is?: string; on?: string }> }) {
  const { w, id } = await params, { in: owner, field, under, is, on } = await searchParams, [p, { lists, own, all }] = await Promise.all([place(w), worldThings(w)]);
  const things = all.flatMap((l) => l.things), can = all.at(-1)!.can, blanksFor = (of: string) => can.find((c) => c.id === of)?.blanks ?? [];
  const page = (x: { id: string }) => (own && x.id === (own.thing.id || "world") ? `${p.base}/fields` : `${p.base}/things/${x.id}`);
  const thing = id === "new" ? null : things.find((t) => t.id === id);
  if (thing === undefined) notFound();
  if (thing && thing.in !== "*") redirect(own && thing.id === own.thing.id ? `${p.base}/fields` : `${p.base}/holds/${thing.in}/${thing.id}`);
  const holder = thing ? undefined : owner ? things.find((t) => t.id === owner) : things.find((t) => own && t.id === (own.thing.id || "world")), b = holder && (owner ? blanksFor(holder.is) : own!.of.blanks).find((x) => x.key === field);
  if (!thing && b?.type !== "pick") notFound();
  const kinds = b ? can.filter((c) => b.of.includes(c.id) && !c.general).sort((x, y) => x.name.localeCompare(y.name)) : [], of = can.find((c) => c.id === (thing ? thing.is : kinds.length === 1 ? kinds[0]!.id : kinds.some((k) => k.id === is) ? is : undefined));
  const way = thing ? wayTo(all, thing.id) : [...wayTo(all, holder!.id), holder!], back = way.at(-1);
  const [ask, media] = of ? await Promise.all([asking(w, of.blanks, all), of.blanks.some((x) => x.type === "media" || x.type === "condition") ? worldMedia(w) : []]) : [null, []];
  // A level's page has what's on it; with one of those open, its fields are beside the picture in place of the level's.
  const board = thing && of?.blanks.some((x) => x.place === "picture") ? boardOf(all, can, thing, (picture) => media.find((m) => m.id === picture)?.url ?? null) : null, spot = board && on ? board.placed.find((x) => x.thing.id === on) : undefined;
  if (board && on && !spot) redirect(page(thing!));
  const beside = spot && await (async () => {
    const own = can.find((c) => c.id === spot.thing.is)!, key = whatIn(own.blanks)?.key, what = key ? things.find((t) => t.id === spot.thing.values[key]) : undefined, shows = what ?? spot.thing, kind = all.flatMap((l) => l.can).find((c) => c.id === shows.is)!;
    return { shows, kind, more: !!what && own.blanks.length > 2, ask: await asking(w, kind.blanks, all), media: kind.blanks.some((x) => x.type === "media" || x.type === "condition") ? await worldMedia(w) : [] };
  })();
  /** A way to another level leaves from the one it's on. */
  const leaves = (c: { blanks: { leads?: string }[] }, on: { id: string; is: string; name: string }) => (c.blanks.some((x) => x.leads) && blanksFor(on.is).some((x) => x.place === "picture") ? { id: on.id, name: on.name } : null);
  const value = (place: string) => { const x = of?.blanks.find((y) => y.place === place); return x && thing ? thing.values[x.key] : null; };
  const query = (kind: string) => new URLSearchParams({ ...(owner ? { in: owner } : {}), field: field!, ...(under ? { under } : {}), is: kind });
  return (
    <section className="flex flex-col gap-4">
      <nav aria-label="Where it is" className="flex flex-wrap items-center gap-1.5 text-small text-fg-muted">
        <Link href={p.base} className="text-fg-muted no-underline hover:text-fg">{p.worldName}</Link>
        {way.filter((x) => page(x) !== `${p.base}/fields`).map((x) => <span key={x.id} className="contents"><span aria-hidden="true">›</span><Link href={page(x)} className="text-fg-muted no-underline hover:text-fg">{nameIn(all, x)}</Link></span>)}
      </nav>
      <h2 className="m-0 text-title text-fg">{thing ? thing.name : `${of ? `New ${of.name}` : "New"}, for ${b!.label}`}</h2>
      {thing?.source && <p className="m-0 text-small text-fg-secondary">Made from <Link href={`${p.base}/things/${thing.source.id}`} className="text-fg">{thing.source.name}</Link>. Changing one doesn’t change the other.</p>}
      {beside ? (
        <LevelBeside worldId={w} here={page(thing!)} level={thing!.name} board={board!} spot={spot!} name={beside.shows.name} more={beside.more} url={media.find((m) => m.id === value("picture"))?.url ?? null} across={Number(value("scale")) || null}
          editor={{ worldId: w, here: page(thing!), list: "*", of: beside.kind, initial: beside.shows, leaves: beside.shows === spot!.thing ? leaves(beside.kind, thing!) : null, picks: picksFor(all, beside.kind.blanks, beside.shows.id), media: beside.media, asking: beside.ask, pickedBy: [] }} />
      ) : of ? <HeldEditor board={board} key={thing?.id ?? `new-${owner}-${field}-${of.id}`} worldId={w} here={back ? page(back) : p.base} list="*" into={thing ? null : { thing: owner ?? null, field: field!, under: under ?? null }} of={of} initial={thing} picks={picksFor(all, of.blanks, thing?.id)} media={media} asking={ask}
        pickedBy={thing ? pickedBy(all, thing.id) : []} leaves={back ? leaves(of, back) : null} goes={thing ? goesToo(all, thing.id).map((t) => nameIn(all, t)) : []} />
        : <div className="flex flex-wrap gap-2">{kinds.map((c) => <Link key={c.id} href={`${p.base}/things/new?${query(c.id)}`} className={buttonClasses()}>{c.name}</Link>)}</div>}
    </section>
  );
}
