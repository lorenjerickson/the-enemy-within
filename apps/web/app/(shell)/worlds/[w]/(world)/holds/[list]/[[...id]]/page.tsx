import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon, buttonClasses } from "@wanderlust/ui";
import { HeldEditor } from "../../../../../../../../components/HeldEditor";
import { LiveRefresh } from "../../../../../../../../components/LiveRefresh";
import { TitleLibrary } from "../../../../../../../../components/TitleLibrary";
import { asking } from "../../../../../../../../lib/asking";
import { api, must } from "../../../../../../../../lib/api";
import { pickedBy, picksFor } from "../../../../../../../../lib/held";
import { liveUrl, place, worldMedia } from "../../../../../../../../lib/scope";

/** One of the lists the system's World entity has: what the world has in it, `new`, or one of them. */
export default async function WorldHoldsPage({ params, searchParams }: { params: Promise<{ w: string; list: string; id?: string[] }>; searchParams: Promise<{ q?: string; is?: string }> }) {
  const { w, list: key, id } = await params, { q, is } = await searchParams, p = await place(w);
  const lists = await must(await (await api()).world(w).holds.lists()), list = lists.find((l) => l.key === decodeURIComponent(key));
  if (!list) notFound();
  const here = `${p.base}/holds/${list.key}`, several = list.can.length > 1;
  if (!id?.length) return (
    <>
      <TitleLibrary entries={list.things.map((t) => ({ id: t.id, name: t.name, meta: several ? t.what : undefined }))} base={p.base} path={`holds/${list.key}`} noun={several ? `to ${list.label}` : list.can[0]!.name} plural={list.label} glyph="list" q={q} campaign={false}
        empty={`The system's World has a list called ${list.label}. What you add here is in this world.`} />
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </>
  );
  const thing = id[0] === "new" ? null : list.things.find((t) => t.id === id[0]);
  if (thing === undefined) notFound();
  const of = thing ? list.can.find((c) => c.id === thing.is) : several ? list.can.find((c) => c.id === is) : list.can[0];
  // World itself can have it picked too.
  const own = thing ? (await must(await (await api()).world(w).holds.own())).own : null;
  const all = own ? [...lists, { key: "", label: "", can: [{ ...own.of, onMap: false }], things: [own.thing] }] : lists;
  const [ask, media] = of ? await Promise.all([asking(w, of.blanks, lists), of.blanks.some((b) => b.type === "media" || b.type === "condition") ? worldMedia(w) : []]) : [null, []];
  return (
    <section className="flex flex-col gap-4">
      <Link href={here} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> All {list.label}</Link>
      <h2 className="m-0 text-title text-fg">{thing ? thing.name : of ? `New ${of.name}` : `Add to ${list.label}`}</h2>
      {of ? <HeldEditor key={thing?.id ?? `new-${of.id}`} worldId={w} here={here} list={list.key} of={of} initial={thing} picks={picksFor(lists, of.blanks)} media={media} asking={ask} pickedBy={thing ? pickedBy(all, thing.id) : []} />
        : <div className="flex flex-wrap gap-2">{list.can.map((c) => <Link key={c.id} href={`${here}/new?is=${encodeURIComponent(c.id)}`} className={buttonClasses()}>{c.name}</Link>)}</div>}
    </section>
  );
}
