import "server-only";
import { notFound, redirect } from "next/navigation";
import type { HeldThing } from "@wanderlust/contracts";
import { goesToo, nameIn } from "../lib/held";
import { wordsIn } from "../lib/level-finds";
import { crumbsTo, goesWith, locationsOf, partsOf } from "../lib/locations";
import { liveUrl, place, worldMedia } from "../lib/scope";
import { worldThings } from "../lib/things";
import { plain } from "../lib/plain";
import { LiveRefresh } from "./LiveRefresh";
import { LocationView, type Card } from "./LocationView";

/** The world's outermost location, one of those in it, or `new`: one in another, or the first there is. */
export async function LocationPage({ params, searchParams }: { params: Promise<{ w: string; c?: string; id?: string[] }>; searchParams: Promise<{ in?: string }> }) {
  const { w, c, id } = await params, { in: into } = await searchParams, [p, { own, all }, media] = await Promise.all([place(w, c), worldThings({ worldId: w, campaignId: c ?? null }), worldMedia(w)]);
  const l = locationsOf(all, own), url = (x: unknown) => media.find((m) => m.id === x)?.url ?? null;
  if (id && id.length > 1) notFound();
  if (!id && l.first) redirect(`${p.base}/locations/${l.first.id}`);
  const fresh = !id || id[0] === "new", holder = fresh && into ? l.things.get(into) : undefined, there = fresh ? null : l.things.get(id[0]!);
  // There's one outermost location, so another goes in one that's there.
  if (id && fresh && !into) redirect(`${p.base}/locations`);
  if (there === undefined || (there && !l.isLocation(there)) || (into && !holder)) notFound();
  const field = holder ? l.inner(holder) : l.root;
  if (fresh && !field) notFound();
  const is = there?.is ?? (l.kinds(field!).find(l.isKind) ?? notFound()).id, has = partsOf(l, is);
  const pictures = (t: HeldThing) => { const of = l.kind.get(t.is)?.blanks ?? [], at = (place: string) => { const b = of.find((x) => x.place === place); return b ? t.values[b.key] : null; }; return { url: url(at("picture")), across: Number(at("scale")) || null }; };
  const levels = (t: HeldThing) => l.those(t, l.levels(t)).map((x): Card => ({ id: x.id, name: x.name, ...pictures(x) }));
  return (
    <>
      <LocationView key={there?.id ?? `new-${into ?? ""}`} scope={p.scope} way={crumbsTo(l, all, p.base, p.campaignName ?? p.worldName, there?.id ?? into ?? null, fresh)} location={there ? { ...there, name: nameIn(all, there) } : null}
        make={fresh ? { in: { thing: holder?.id ?? null, field: field!.key, under: null }, is } : undefined} name={has.name} media={media} first={fresh && !holder} rest={has.rest.filter(plain)}
        written={has.written.map(({ b, of }) => { const at = there ? there.values[b.key] : null, t = typeof at === "string" ? l.things.get(at) : undefined; return { field: b.key, label: b.label, is: of.id, id: t?.id ?? null, parts: wordsIn(of.blanks).map((x) => ({ ...x, value: String(t?.values[x.key] ?? "") })) }; })}
        levels={has.levels && (there ? levels(there) : [])} inner={has.inner && (there ? l.those(there, has.inner).map((x) => { const its = levels(x); return { id: x.id, name: x.name, url: its.find((y) => y.url)?.url ?? null, levels: its.length }; }) : [])}
        goes={there ? goesWith(l, goesToo(all, there.id)) : ""} />
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </>
  );
}
