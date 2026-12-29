import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Location } from "@wanderlust/contracts";
import { api, must } from "../lib/api";
import { draftsAt, liveUrl, worldAudio, worldImages, type Place } from "../lib/scope";
import { LevelEditor } from "./LevelEditor";
import { LevelList, LocationForm } from "./LocationForm";
import { LiveRefresh } from "./LiveRefresh";
import { Card, CardGrid, Chip, EmptyState, Icon, LibraryToolbar, Section, buttonClasses } from "@wanderlust/ui";
import { DiscoveriesHere } from "./DiscoveryPages";
import { AddMap, LocationMap, NewLocationForm, ScaleStep } from "./W2Location";
import { TokenSpaceWords } from "./SystemLists";
import { MapEditor } from "./W3MapEditor";

/**
 * A world's or a campaign's maps (F4a): locations as a tree of cards, a location's page with what's inside it and its
 * levels, and a level's page with its map. Routes: `maps`, `maps/new?parent=…`, `maps/<location>`, `maps/levels/<id>`.
 */

/** A location's full name from the top ("Altdorf › The Sleeping Dog"). */
function trail(all: Location[], id: string | null): Location[] {
  const byId = new Map(all.map((l) => [l.id, l]));
  const out: Location[] = [];
  for (let at = id ? byId.get(id) : undefined, n = 0; at && n <= all.length; at = at.fields.parent ? byId.get(at.fields.parent) : undefined, n++) out.unshift(at);
  return out;
}
const fullName = (all: Location[], id: string) => trail(all, id).map((l) => l.fields.name).join(" › ");
/** Every location inside `id`, at any depth. */
function inside(all: Location[], id: string): Set<string> {
  const out = new Set<string>();
  const walk = (p: string) => all.filter((l) => l.fields.parent === p && !out.has(l.id)).forEach((l) => { out.add(l.id); walk(l.id); });
  walk(id);
  return out;
}

/** A location's artwork: the map of its top level that has one (Figma's Atlas: each card shows its map). */
const artOf = (maps: Map<string, string | null>, l: Location) => [...l.levels].reverse().map((v) => maps.get(v.id)).find(Boolean) ?? null;

function LocationCards({ p, locations, all, maps, label = "Locations" }: { p: Place; locations: Location[]; all: Location[]; maps: Map<string, string | null>; label?: string }) {
  return (
    <CardGrid label={label}>
      {locations.map((l) => {
        const kids = all.filter((x) => x.fields.parent === l.id);
        const levels = l.levels.length ? `${l.levels.length} ${l.levels.length === 1 ? "level" : "levels"}` : "No levels yet";
        return (
          <Card
            key={l.id}
            link={Link}
            href={`${p.base}/maps/${l.id}`}
            image={artOf(maps, l)}
            placeholder={<Icon name="map" className="size-8" />}
            title={l.fields.name}
            meta={[all.find((x) => x.id === l.fields.parent)?.fields.name, levels, kids.length ? `${kids.length} inside` : null].filter(Boolean).join(" · ")}
            description={l.fields.description || undefined}
            chips={p.campaignName && (l.origin === "changed-here" || l.origin === "campaign") ? <Chip tone={l.origin === "campaign" ? "teal" : "amber"}>{l.origin === "campaign" ? "This campaign's" : "Changed here"}</Chip> : undefined}
          />
        );
      })}
    </CardGrid>
  );
}

/**
 * The Atlas (U3c): the top-level locations as cards, with search (a search finds a location at any depth, shown with
 * its full name) and Add location.
 */
export async function MapsPage({ p, q }: { p: Place; q?: string }) {
  const drafts = await draftsAt(p.scope);
  const all = await must(await drafts.locations.list());
  const maps = new Map((await must(await drafts.levels.list())).map((v) => [v.id, v.mapUrl ?? null]));
  const top = all.filter((l) => !l.fields.parent || !all.some((x) => x.id === l.fields.parent));
  const term = q?.trim().toLowerCase() ?? "";
  const found = term ? all.filter((l) => `${l.fields.name} ${l.fields.description}`.toLowerCase().includes(term)) : top;
  const add = <Link className={buttonClasses("primary")} href={`${p.base}/maps/new`}>Add location</Link>;
  return (
    <section className="flex flex-col gap-4">
      <LibraryToolbar link={Link} search={{ placeholder: "Search locations", value: q, action: `${p.base}/maps` }}>{add}</LibraryToolbar>
      {!all.length ? (
        <EmptyState title="No locations yet" glyph="map" action={add}>A location is a place with maps: a town, an inn, a forest. Each of its levels is one map.</EmptyState>
      ) : !found.length ? (
        <EmptyState title="No locations match" glyph="search">Try another search.</EmptyState>
      ) : (
        <LocationCards p={p} locations={term ? found.map((l) => ({ ...l, fields: { ...l.fields, name: fullName(all, l.id) } })) : found} all={all} maps={maps} />
      )}
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}

/** One location's page, or a new one's (id null, perhaps inside `parent`): its form, what's inside it, its levels. */
export async function LocationPage({ p, id, parent }: { p: Place; id: string | null; parent?: string }) {
  const drafts = await draftsAt(p.scope);
  const all = await must(await drafts.locations.list());
  const location = id ? all.find((l) => l.id === id) : null;
  if (id && !location) notFound();
  const blocked = id ? new Set([id, ...inside(all, id)]) : new Set<string>();
  const parents = all.filter((l) => !blocked.has(l.id)).map((l) => ({ id: l.id, name: fullName(all, l.id) })).sort((a, b) => a.name.localeCompare(b.name));
  const up = trail(all, location ? location.fields.parent : parent ?? null);
  const allLevels = location ? await must(await drafts.levels.list()) : [];
  const levels = location ? allLevels.filter((l) => l.fields.location === location.id) : [];
  const kids = location ? all.filter((l) => l.fields.parent === location.id) : [];
  return (
    <section className="flex flex-col gap-4">
      <nav aria-label="Where it is" className="flex flex-wrap items-center gap-1 text-small text-fg-muted">
        <Link href={`${p.base}/maps`} className="inline-flex items-center gap-1 text-fg-muted no-underline hover:text-fg"><Icon name="back" /> All locations</Link>
        {up.map((l) => <span key={l.id} className="inline-flex items-center gap-1"><Icon name="chevR" /><Link href={`${p.base}/maps/${l.id}`} className="text-fg-muted no-underline hover:text-fg">{l.fields.name}</Link></span>)}
      </nav>
      <h2 className="m-0 text-title text-fg">{location ? location.fields.name : "New location"}</h2>
      <LocationForm key={location?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={location ?? null} parents={parents} parent={parent ?? null} />
      {location && (
        <>
          <LevelList scope={p.scope} base={p.base} location={location.id} levels={levels} />
          <Section title={`Inside ${location.fields.name}`} action={<Link className={buttonClasses("secondary")} href={`${p.base}/maps/new?parent=${location.id}`}>Add a location inside</Link>}>
            {kids.length ? <LocationCards p={p} locations={kids} all={all} maps={new Map(allLevels.map((v) => [v.id, v.mapUrl ?? null]))} label={`Inside ${location.fields.name}`} /> : <span className="text-small text-fg-secondary">Nothing inside it yet.</span>}
          </Section>
        </>
      )}
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}

/** One level's page: its look and its map, with the scale marker and measuring, and its structures (F4b). */
export async function LevelPage({ p, id }: { p: Place; id: string }) {
  const drafts = await draftsAt(p.scope);
  const level = await drafts.levels.get(id);
  if (!level.ok) notFound();
  const all = await must(await drafts.locations.list());
  const up = trail(all, level.value.fields.location);
  const pieces = await must(await drafts.structures.list(id));
  const [tiles, lights, effects] = await Promise.all([drafts.tiles.list(id).then(must), drafts.lights.list(id).then(must), drafts.mapEffects.list(id).then(must)]);
  const [ambient, sounds, notes, controls, scripts, audio] = await Promise.all([
    drafts.ambient.list(id).then(must), drafts.sounds.list(id).then(must), drafts.notes.list(id).then(must), drafts.controls.list(id).then(must),
    drafts.scripts.list().then(must), worldAudio(p.scope.worldId),
  ]);
  const [placements, partyStart, creatures, characters] = await Promise.all([
    drafts.placements.list(id).then(must), drafts.partyStart.list(id).then(must), drafts.creatures.list().then(must),
    drafts.characters.list().then(must), // C1b: a world places its characters too
  ]);
  const [terrain, hazards, triggers, gameEffects] = await Promise.all([
    drafts.terrain.list(id).then(must), drafts.hazards.list(id).then(must), drafts.triggers.list(id).then(must), drafts.effects.list().then(must),
  ]);
  // F5a: the discoveries made here (only those can be put on this place's maps, Q16) and where each already is.
  const [spots, discoveries] = await Promise.all([drafts.discoverySpots.list(id).then(must), drafts.discoveries.list().then(must)]);
  const madeHere = p.scope.campaignId ? "campaign" : "world";
  const placeable = discoveries.filter((d) => d.origin === madeHere).map((d) => ({ id: d.id, name: d.fields.name }));
  const placedElsewhere = discoveries.filter((d) => d.spot && d.spot.level !== id).map((d) => d.id);
  // On a system of the designer's own, what's in World's lists that the system has on a map.
  const held = p.ownSystem && !p.scope.campaignId ? await must(await (await api()).world(p.scope.worldId).holds.lists()) : [];
  const cast = p.ownSystem ? held.flatMap((l) => l.things.filter((t) => l.can.some((c) => c.id === t.is && c.onMap)).map((t) => ({ id: t.id, name: t.name, kind: "thing" as const, list: l.label }))) : [
    ...characters.map((c) => ({ id: c.id, name: c.fields.name, kind: "character" as const, own: c.origin === "campaign" })),
    ...creatures.map((c) => ({ id: c.id, name: String(c.fields.name), kind: "creature" as const })),
  ].sort((a, b) => a.name.localeCompare(b.name));
  // Images uploaded for maps or backgrounds, and the one it has now whatever its use. Any image can be a tile (F4c).
  const allImages = await worldImages(p.scope.worldId);
  const partImages = allImages.map((a) => ({ id: a.id, name: a.name, url: a.url, use: a.use }));
  const images = allImages
    .filter((a) => a.use === "map" || a.use === "background" || a.id === level.value.fields.map)
    .map((a) => ({ id: a.id, name: a.name, url: a.url }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section>
      <p className="crumbs">
        <Link href={`${p.base}/maps`}>{p.campaignName ? `${p.campaignName}: maps` : "Maps"}</Link>
        {up.map((l) => <span key={l.id}> › <Link href={`${p.base}/maps/${l.id}`}>{l.fields.name}</Link></span>)}
      </p>
      <h2>{level.value.fields.name}</h2>
      <LevelEditor key={level.value.id} scope={p.scope} base={p.base} url={liveUrl()} initial={level.value} images={images}
        structures={pieces} parts={{ tiles, lights, effects, ambient, sounds, notes, controls, placements, partyStart, terrain, hazards, triggers, spots }} cast={cast} ownSystem={p.ownSystem} discoveries={placeable} placedElsewhere={placedElsewhere}
        effects={gameEffects.map((e) => ({ id: e.id, name: String(e.fields.name) }))} partImages={partImages}
        audio={audio.map((a) => ({ id: a.id, name: a.name, url: a.url, use: a.use }))} scripts={scripts.map((x) => ({ id: x.id, name: String(x.fields.name) }))} levels={(all.find((l) => l.id === level.value.fields.location)?.levels ?? []).filter((l) => l.id !== id)} />
      <DiscoveriesHere p={p} kind="level" id={id} />
    </section>
  );
}

/** W2: a new location in a world, on the spine (Figma page 1): its name and its map, then the scale step. */
export async function NewLocationPage({ p, parent }: { p: Place; parent?: string }) {
  return (
    <>
      <h1 className="m-0 text-display text-fg">A new location</h1>
      <NewLocationForm scope={p.scope} base={p.base} parent={parent ?? null} />
    </>
  );
}

/** W2: a level's scale, set by fitting the circle over one token's space; Done opens its location. */
export async function ScalePage({ p, id }: { p: Place; id: string }) {
  const drafts = await draftsAt(p.scope);
  const level = await drafts.levels.get(id);
  if (!level.ok) notFound();
  if (!level.value.mapUrl) redirect(`${p.base}/maps/${level.value.fields.location}`);
  const location = `${p.base}/maps/${level.value.fields.location}`;
  return <ScaleStep scope={p.scope} level={level.value} mapUrl={level.value.mapUrl} done={location} back={{ label: "Back to the location", href: location }} />;
}

/** W3, the map editor (frame 4), on the Lighting layer: a measured map is needed first (the scale step otherwise). */
export async function EditorPage({ p, id }: { p: Place; id: string }) {
  const drafts = await draftsAt(p.scope);
  const level = await drafts.levels.get(id);
  if (!level.ok) notFound();
  const back = `${p.base}/maps/${level.value.fields.location}`;
  if (!level.value.mapUrl) redirect(back);
  if (!level.value.fields.pixelsPerFoot) redirect(`${p.base}/maps/levels/${id}/scale`);
  const [location, lights, walls] = await Promise.all([drafts.locations.get(level.value.fields.location), drafts.lights.list(id).then(must), drafts.structures.list(id).then(must)]);
  return <MapEditor scope={p.scope} level={level.value} mapUrl={level.value.mapUrl} lights={lights} walls={walls} back={back} levelPage={`${p.base}/maps/levels/${id}`}
    locationName={location.ok ? location.value.fields.name : level.value.fields.name} />;
}

/**
 * W2, Location (Figma page 1, frames 3 and 3b): the map fills the view, with the location's name and scale over it,
 * and the first thing it's missing: its map, its scale, or its lighting ("Add illumination", the map editor's Lighting layer, W3). The location's details and levels are one click away.
 */
export async function LocationView({ p, id, note }: { p: Place; id: string; note?: string }) {
  const drafts = await draftsAt(p.scope);
  const all = await must(await drafts.locations.list());
  const location = all.find((l) => l.id === id);
  if (!location) notFound();
  const levels = (await must(await drafts.levels.list())).filter((l) => l.fields.location === id);
  const shown = levels.find((l) => l.mapUrl) ?? null;
  const [lights, walls] = shown ? await Promise.all([drafts.lights.list(shown.id).then(must), drafts.structures.list(shown.id).then(must)]) : [[], []];
  const details = <Link href={`${p.base}/maps/${id}/details`} className={buttonClasses("ghost")}>Details and levels</Link>;
  const home = <Link href={p.base} className="text-small text-fg-secondary no-underline hover:text-fg">← {p.worldName}</Link>;
  if (!shown) {
    return (
      <div className="flex flex-col gap-5 px-4 pt-4 pb-6 md:px-12 md:pt-11">
        {home}
        <header className="flex items-center justify-between gap-4">
          <h1 className="m-0 text-display text-fg">{location.fields.name}</h1>
          {details}
        </header>
        <section aria-label="What's missing first" className="flex max-w-[640px] flex-col gap-4 rounded-[8px] border border-amber bg-amber-tint px-5 py-4">
          <div className="flex flex-col gap-0.5">
            <h2 className="m-0 text-body-strong text-fg">{location.fields.name} has no map yet</h2>
            <p className="m-0 text-small text-fg-secondary">A first campaign needs a location the party can see.</p>
          </div>
          {note && <p role="alert" className="m-0 text-small text-danger">{note}</p>}
          <AddMap scope={p.scope} base={p.base} location={id} level={levels[0] ?? null} />
        </section>
      </div>
    );
  }
  const scaled = !!shown.fields.pixelsPerFoot;
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden" style={{ background: shown.fields.background }}>
      <LocationMap mapUrl={shown.mapUrl!} label={`${location.fields.name}: ${shown.fields.name}, its map`} background={shown.fields.background}
        light={shown.fields.pixelsPerFoot ? { lights, walls, perFoot: shown.fields.pixelsPerFoot, illumination: shown.fields.illumination } : undefined} />
      <div className="absolute left-5 top-5 flex max-w-[calc(100%-40px)] flex-col items-start gap-3">
        <span className="rounded-[8px] bg-surface-1/95 px-3 py-1">{home}</span>
        <header className="flex flex-wrap items-center gap-3 rounded-[8px] border border-line bg-surface-1/95 px-3 py-2">
          <h1 className="m-0 text-heading text-fg">{location.fields.name}</h1>
          <Link href={`${p.base}/maps/levels/${shown.id}/scale`} title="Set the scale again" className="rounded-[4px] bg-surface-2 px-2 py-0.5 text-small text-fg-secondary no-underline hover:text-fg">
            {scaled ? <>Scale: a character token&apos;s space = <TokenSpaceWords /> (measured)</> : "Scale: not set yet"}
          </Link>
          {scaled && <Link href={`${p.base}/maps/levels/${shown.id}/edit`} className={buttonClasses("ghost")}>Edit lighting</Link>}
          {details}
        </header>
        {!scaled ? (
          <section aria-label="What's missing first" className="flex items-center gap-3 rounded-[8px] border border-line bg-surface-1/95 px-3 py-2">
            <Icon name="info" />
            <p className="m-0 text-small text-fg">This map has no scale yet, so nothing on it can be measured.</p>
            <Link href={`${p.base}/maps/levels/${shown.id}/scale`} className={buttonClasses("primary")}>Set the scale</Link>
          </section>
        ) : !lights.length ? (
          <section aria-label="What's missing first" className="flex items-center gap-3 rounded-[8px] border border-line bg-surface-1/95 px-3 py-2">
            <Icon name="info" />
            <p className="m-0 text-small text-fg">{shown.fields.illumination >= 1 ? "This map has no lighting yet, so every token sees all of it." : "This map has no light sources yet."}</p>
            <Link href={`${p.base}/maps/levels/${shown.id}/edit`} className={buttonClasses("primary")}>Add illumination</Link>
          </section>
        ) : null}
      </div>
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </div>
  );
}
