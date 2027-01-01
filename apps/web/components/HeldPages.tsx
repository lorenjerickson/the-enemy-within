import "server-only";
import { Icon, buttonClasses } from "@wanderlust/ui";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { HeldList, MediaAsset } from "@wanderlust/contracts";
import { asking } from "../lib/asking";
import { drawnIn } from "../lib/level-areas";
import { castOf } from "../lib/level-tokens";
import { findsOf } from "../lib/level-finds";
import { goesToo, hasIt, nameIn, pickedBy, picksFor, shown, wayTo } from "../lib/held";
import { boardOf, startOn, whatIn } from "../lib/level-board";
import { piecesOf, type NewLevel } from "../lib/map-editor";
import { asWords, nice } from "@wanderlust/engine/system/phrases";
import { crumbsTo, locationsOf, nameOf, pageOf } from "../lib/locations";
import { areaOf, liveUrl, place, worldMedia } from "../lib/scope";
import { worldThings } from "../lib/things";
import { api } from "../lib/api";
import { blockersOf, effectsOf, isEffects } from "../lib/effects";
import { HeldEditor } from "./HeldEditor";
import { type Effects, WorldEffects } from "./WorldEffects";
import { LevelBeside } from "./LevelBeside";
import { isColor } from "../lib/level-background";
import { blockingOf } from "../lib/level-hazards";
import { LevelMapEditor } from "./LevelMapEditor";
import { NewLevelView } from "./LevelFrame";
import { Crumbs } from "./Crumbs";
import { LiveRefresh } from "./LiveRefresh";
import { TitleLibrary } from "./TitleLibrary";

/** The effects there are in a world, or a campaign, the system's with them, for their designer. */
async function effectsIn(w: string, all: HeldList[], media: Promise<MediaAsset[]>): Promise<Effects> {
  const [own, its] = await Promise.all([media, (await api()).world(w).media.fromSystem()]), from = its.ok ? its.value : undefined;
  return { effects: effectsOf(all, (x) => hasIt(all, x)), blockers: blockersOf(all), blocking: blockingOf(all.flatMap((l) => l.can)), ...(from ? { system: from.system } : {}), sounds: [...own.filter((m) => m.kind === "audio"), ...(from?.sounds ?? [])].map(({ id, name, url }) => ({ id, name, url })) };
}

/** One of the lists the system's World entity has, or its Campaign: what there is in it, `new`, or one of them. */
export async function HeldListPage({ params, searchParams }: { params: Promise<{ w: string; c?: string; list: string; id?: string[] }>; searchParams: Promise<{ q?: string; is?: string; from?: string }> }) {
  const { w, c, list: key, id } = await params, { q, is, from } = await searchParams, p = await place(w, c);
  const { lists, all } = await worldThings({ worldId: w, campaignId: c ?? null }), list = shown(lists).find((l) => l.key === decodeURIComponent(key));
  if (!list) notFound();
  if (isEffects(list)) {
    const its = await effectsIn(w, all, worldMedia(w));
    return (
      <>
        <WorldEffects scope={p.scope} here={`${p.base}/holds/${list.key}`} {...its} first={its.effects.some((x) => x.id === id?.[0]) ? id![0] : undefined} fresh={id?.[0] === "new"} />
        <LiveRefresh url={liveUrl()} scope={p.scope} />
      </>
    );
  }
  const here = `${p.base}/holds/${list.key}`, several = list.can.length > 1, both = !!c && !!list.characters, ours = (t: { in: string }) => t.in === list.key;
  const pick = (label: string, of?: string) => ({ label, href: `${here}?${new URLSearchParams({ ...(q ? { q } : {}), ...(of ? { from: of } : {}) })}`, active: from === of });
  if (!id?.length) return (
    <>
      <TitleLibrary entries={list.things.filter((t) => !both || !from || (from === "campaign") === ours(t)).map((t) => ({ id: t.id, name: t.name, meta: several ? t.what : undefined, ...(both ? { mark: ours(t) ? "Campaign" : "World" } : {}) }))}
        filters={both ? [pick("Any"), pick("World", "world"), pick("Campaign", "campaign")] : undefined} filter={both ? from : undefined} base={p.base} path={`holds/${list.key}`} noun={several ? `to ${list.label}` : list.can[0]!.name} plural={list.label} glyph="list" q={q} campaign={false}
        empty={`The system's ${list.key.startsWith("campaign:") ? "Campaign" : "World"} has a list called ${list.label}. What you add here is in this ${c ? "campaign" : "world"}.`} />
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </>
  );
  const thing = id[0] === "new" ? null : list.things.find((t) => t.id === id[0]);
  if (thing === undefined) notFound();
  const of = thing ? list.can.find((c) => c.id === thing.is) : several ? list.can.find((c) => c.id === is) : list.can[0];
  const [ask, media] = of ? await Promise.all([asking(w, of.blanks, all), of.blanks.some((b) => b.type === "media" || b.type === "condition") ? worldMedia(w) : []]) : [null, []];
  return (
    <section className="flex flex-col gap-4">
      <Link href={here} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> All {list.label}</Link>
      <h2 className="m-0 text-title text-fg">{thing ? thing.name : of ? `New ${of.name}` : `Add to ${list.label}`}</h2>
      {of ? <HeldEditor key={thing?.id ?? `new-${of.id}`} scope={p.scope} here={here} list={list.key} of={of} initial={thing} picks={picksFor(all, of.blanks, thing?.id)} media={media} asking={ask} pickedBy={thing ? pickedBy(all, thing.id) : []} goes={thing ? goesToo(all, thing.id).map((t) => nameIn(all, t)) : []} />
        : <div className="flex flex-wrap gap-2">{list.can.filter((c) => !c.general).map((c) => <Link key={c.id} href={`${here}/new?is=${encodeURIComponent(c.id)}`} className={buttonClasses()}>{c.name}</Link>)}</div>}
    </section>
  );
}

/** One of the world's things that lives in another, or `new`: one made in a field of another, or of the world itself. */
export async function HeldThingPage({ params, searchParams }: { params: Promise<{ w: string; c?: string; id: string }>; searchParams: Promise<{ in?: string; field?: string; under?: string; is?: string; on?: string }> }) {
  const { w, c, id } = await params, { in: owner, field, under, is, on } = await searchParams, [p, { lists, own, campaign, all }] = await Promise.all([place(w, c), worldThings({ worldId: w, campaignId: c ?? null })]);
  const things = all.flatMap((l) => l.things), can = all.at(-1)!.can, blanksFor = (of: string) => can.find((c) => c.id === of)?.blanks ?? [];
  const page = (x: { id: string }) => (own && x.id === (own.thing.id || "world") ? `${p.base}/fields` : campaign && x.id === (campaign.thing.id || "campaign") ? `${p.base}/own` : `${p.base}/things/${x.id}`), itself = owner === "campaign" ? campaign : owner ? null : own;
  const thing = id === "new" ? null : things.find((t) => t.id === id);
  if (thing === undefined) notFound();
  // A location has its own page, and so has a new one; a level is its map.
  const l = locationsOf(all, own), shownAt = (x: { id: string; is: string }) => (l.isLocation(x) || l.isLevel(x) ? pageOf(l, p.base, x) : page(x));
  if (thing && thing.in === "*" && l.isLocation(thing)) redirect(pageOf(l, p.base, thing));
  if (thing && thing.in !== "*") redirect([own, campaign].some((x) => x && x.thing.id === thing.id) ? page(thing) : `${p.base}/holds/${shown(lists).find((l) => l.things.some((t) => t.id === thing.id))?.key ?? thing.in}/${thing.id}`);
  const holder = thing ? undefined : itself ? things.find((t) => t.id === (itself.thing.id || (owner ? "campaign" : "world"))) : things.find((t) => t.id === owner), b = holder && (itself ? itself.of.blanks : blanksFor(holder.is)).find((x) => x.key === field);
  if (!thing && b?.type !== "pick") notFound();
  const kinds = b ? can.filter((c) => b.of.includes(c.id) && !c.general).sort((x, y) => x.name.localeCompare(y.name)) : [], of = can.find((c) => c.id === (thing ? thing.is : kinds.length === 1 ? kinds[0]!.id : kinds.some((k) => k.id === is) ? is : undefined));
  if (!thing && b === l.root) redirect(`${p.base}/locations`);
  if (!thing && holder && b === l.inner(holder)) redirect(`${p.base}/locations/new?in=${holder.id}`);
  if (!thing && holder && b?.place === "levels") redirect(`${p.base}/things/new/map?in=${holder.id}`);
  const way = thing ? wayTo(all, thing.id) : [...wayTo(all, holder!.id), holder!], back = way.at(-1);
  const [ask, media] = of ? await Promise.all([asking(w, of.blanks, all), of.blanks.some((x) => x.type === "media" || x.type === "condition") ? worldMedia(w) : []]) : [null, []];
  // A level's page has what's on it; with one of those open, its fields are beside the picture in place of the level's.
  const board = thing && of?.blanks.some((x) => x.place === "picture") ? boardOf(all, can, thing, (picture) => media.find((m) => m.id === picture)?.url ?? null, startOn(campaign, thing.id)) : null, spot = board && on ? board.placed.find((x) => x.thing.id === on) : undefined;
  if (board && on && !spot) redirect(page(thing!));
  if (spot?.line || spot?.token || spot?.found || ((spot?.light || spot?.danger === "hazard" || spot?.ground) && spot.area)) redirect(`${page(thing!)}/map?on=${spot.thing.id}`);
  const beside = spot && await (async () => {
    // The area a campaign's party starts in is a field of the campaign: it's the only one of those that's here.
    if (spot.own) return { shows: { ...spot.thing, name: spot.name }, kind: { ...campaign!.of, name: spot.name, blanks: campaign!.of.blanks.filter((b) => b.key === spot.key) }, more: false, ask: null, media: [] };
    const own = can.find((c) => c.id === spot.thing.is)!, key = whatIn(own.blanks)?.key, what = key ? things.find((t) => t.id === spot.thing.values[key]) : undefined, shows = what ?? spot.thing, kind = all.flatMap((l) => l.can).find((c) => c.id === shows.is)!;
    return { shows, kind, more: !!what && own.blanks.length > 2, ask: await asking(w, kind.blanks, all), media: kind.blanks.some((x) => x.type === "media" || x.type === "condition") ? await worldMedia(w) : [] };
  })();
  /** A way to another level leaves from the one it's on. */
  const leaves = (c: { blanks: { leads?: string }[] }, on: { id: string; is: string; name: string }) => (c.blanks.some((x) => x.leads) && blanksFor(on.is).some((x) => x.place === "picture") ? { id: on.id, name: on.name } : null);
  const value = (place: string) => { const x = of?.blanks.find((y) => y.place === place); return x && thing ? thing.values[x.key] : null; };
  const query = (kind: string) => new URLSearchParams({ ...(owner ? { in: owner } : {}), field: field!, ...(under ? { under } : {}), is: kind });
  return (
    <section className="flex flex-col gap-4">
      <Crumbs way={[{ name: p.campaignName ?? p.worldName, href: p.base }, ...way.filter((x) => ![`${p.base}/fields`, `${p.base}/own`].includes(page(x))).map((x) => ({ name: nameIn(all, x), href: shownAt(x) }))]} />
      <h2 className="m-0 text-title text-fg">{thing ? thing.name : `${of ? `New ${of.name}` : "New"}, for ${b!.label}`}</h2>
      {thing?.source && <p className="m-0 text-small text-fg-secondary">Made from <Link href={`${p.base}/things/${thing.source.id}`} className="text-fg">{thing.source.name}</Link>. Changing one doesn’t change the other.</p>}
      {beside ? (
        <LevelBeside scope={p.scope} here={page(thing!)} level={thing!.name} board={board!} spot={spot!} name={beside.shows.name} more={beside.more} url={media.find((m) => m.id === value("picture"))?.url ?? null} across={Number(value("scale")) || null}
          editor={{ scope: p.scope, here: page(thing!), list: spot!.own ? null : "*", campaign: spot!.own, of: beside.kind, initial: beside.shows, leaves: beside.shows === spot!.thing ? leaves(beside.kind, thing!) : null, picks: picksFor(all, beside.kind.blanks, beside.shows.id), media: beside.media, asking: beside.ask, pickedBy: [] }} />
      ) : of ? <HeldEditor board={board} key={thing?.id ?? `new-${owner}-${field}-${of.id}`} scope={p.scope} here={back ? shownAt(back) : p.base} list="*" into={thing ? null : { thing: owner ?? null, field: field!, under: under ?? null }} of={of} initial={thing} picks={picksFor(all, of.blanks, thing?.id)} media={media} asking={ask}
        pickedBy={thing ? pickedBy(all, thing.id) : []} leaves={back ? leaves(of, back) : null} goes={thing ? goesToo(all, thing.id).map((t) => nameIn(all, t)) : []} />
        : <div className="flex flex-wrap gap-2">{kinds.map((c) => <Link key={c.id} href={`${p.base}/things/new?${query(c.id)}`} className={buttonClasses()}>{c.name}</Link>)}</div>}
    </section>
  );
}

/** A level's map editor. Without a picture there's nothing to draw on, so it asks for that first. */
export async function LevelMapPage({ params, searchParams }: { params: Promise<{ w: string; c?: string; id: string }>; searchParams: Promise<{ on?: string; in?: string }> }) {
  const { w, c, id } = await params, { on, in: into } = await searchParams, [p, { own, campaign, all }, media] = await Promise.all([place(w, c), worldThings({ worldId: w, campaignId: c ?? null }), worldMedia(w)]);
  const l = locationsOf(all, own), home = p.campaignName ?? p.worldName;
  if (id === "new") {
    const holder = into ? l.things.get(into) : undefined, field = holder && l.levels(holder), is = field && l.kinds(field)[0];
    if (!is) notFound();
    return <NewLevelView scope={p.scope} area={areaOf(p)} way={crumbsTo(l, all, p.base, home, holder!.id, true)} of={{ in: { thing: holder!.id, field: field!.key, under: null }, is: is.id, name: nameOf(is.blanks), picture: is.blanks.find((b) => b.place === "picture")?.key ?? "" }} pictures={media.filter((a) => a.kind === "image")} />;
  }
  const can = all.at(-1)!.can, level = all.flatMap((l) => l.things).find((t) => t.id === id), blanks = can.find((x) => x.id === level?.is)?.blanks ?? [], its = (is: string) => { const b = blanks.find((x) => x.place === is); return b ? level!.values[b.key] : null; };
  if (!level || !blanks.some((b) => b.place === "picture")) notFound();
  const picture = blanks.find((b) => b.place === "picture")!, around = blanks.find((b) => b.place === "background"), color = around && (level.values[around.key] ?? around.starts);
  const board = boardOf(all, can, level, (picture) => media.find((m) => m.id === picture)?.url ?? null, startOn(campaign, id)), { kinds, parts, pieces } = piecesOf(all, can, level), dark = blanks.find((b) => b.light === "without"), cast = castOf(all, can, level), finds = findsOf(all, can, level), effects = await effectsIn(w, all, Promise.resolve(media));
  // Where a campaign's party starts, when its system says so.
  const party = (is: "level" | "area") => campaign?.of.blanks.find((b) => b.party === is)?.key, [startsOn, startsIn] = [party("level"), party("area")], onto = !startsOn ? undefined : all.flatMap((l) => l.things).find((t) => t.id === campaign!.thing.values[startsOn]), start = startsOn && startsIn ? { area: onto?.id === id ? drawnIn(campaign!.thing.values[startsIn]) : null, elsewhere: onto && onto.id !== id ? nameIn(all, onto) : null } : null;
  // A new level goes where this one is: in its location.
  const at = wayTo(all, id).at(-1), field = can.find((x) => x.id === at?.is)?.blanks.find((b) => b.place === "levels" && b.many && b.of.includes(level.is)), name = blanks.find((b) => b.key === "name" && b.type === "text")?.key ?? null;
  const newLevel: NewLevel | null = at && field ? { in: { thing: at.id, field: field.key, under: null }, is: level.is, name, picture: blanks.find((b) => b.place === "picture")!.key } : null;
  const to = kinds.flatMap((k) => k.blanks).find((b) => b.leads === "to");
  return (
    <LevelMapEditor key={id} effects={effects} live={liveUrl()} scope={p.scope} level={{ id, name: level.name, named: name }} area={areaOf(p)} way={crumbsTo(l, all, p.base, home, id)} picture={{ key: picture.key, id: media.some((m) => m.id === its("picture")) ? String(its("picture")) : null }} across={Number(its("scale")) || 0} background={around ? { key: around.key, value: isColor(color) ? color : null } : null} without={dark ? { key: dark.key, label: nice(asWords(dark.label)), value: board.without } : null} kinds={kinds} parts={parts} pieces={pieces}
      others={board.placed.flatMap((x) => (x.at && !x.line && !x.own && !x.token && !x.found && !pieces.some((p) => p.key === x.thing.id) ? [{ id: x.thing.id, name: x.name, at: x.at, area: x.area, stoppedBy: x.stoppedBy, blocks: x.blocks, ground: x.ground, light: x.light, trigger: x.danger === "trigger", own: x.own }] : []))} lands={board.ways.coming.filter((x) => !x.back)} ways={board.ways.ways}
      leadsTo={to ? picksFor(all, [to])[to.key]!.filter((x) => x.id !== id) : []} newLevel={newLevel} media={media} chosen={on && ((on === "start" && start) || pieces.some((x) => x.key === on) || cast.here.some((x) => x.key === on) || finds?.here.some((x) => x.key === on)) ? on : null} cast={cast} finds={finds} start={start} />
  );
}

/** World's own fields, as its system's World entity has them, filled in for this world. */
export async function WorldFieldsPage({ params, campaign = false }: { params: Promise<{ w: string; c?: string }>; /** Campaign's own fields, not World's. */ campaign?: boolean }) {
  const { w, c } = await params, [p, { all, ...has }] = await Promise.all([place(w, c), worldThings({ worldId: w, campaignId: c ?? null })]);
  const it = campaign ? has.campaign : has.own, root = campaign ? null : locationsOf(all, has.own).root?.key;
  if (!it) notFound();
  // The world's location has its own place on the left.
  const own = { ...it, of: { ...it.of, blanks: it.of.blanks.filter((b) => b.key !== root) } };
  const [ask, media] = await Promise.all([asking(w, own.of.blanks, all), own.of.blanks.some((b) => b.type === "media" || b.type === "condition") ? worldMedia(w) : []]);
  return (
    <section className="flex flex-col gap-4">
      <Link href={p.base} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> {p.campaignName ?? p.worldName}</Link>
      <HeldEditor scope={p.scope} here={p.base} list={null} campaign={campaign} of={own.of} initial={own.thing} picks={picksFor(all, own.of.blanks)} media={media} asking={ask} pickedBy={[]} />
    </section>
  );
}
