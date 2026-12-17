import Link from "next/link";
import { notFound } from "next/navigation";
import type { Location } from "@wanderlust/contracts";
import { must } from "../lib/api";
import { draftsAt, liveUrl, worldAudio, worldImages, type Place } from "../lib/scope";
import { LevelEditor } from "./LevelEditor";
import { LevelList, LocationForm } from "./LocationForm";
import { LiveRefresh } from "./LiveRefresh";
import { Card, CardGrid, Chip, EmptyState, Icon, LibraryToolbar, Section, buttonClasses } from "@wanderlust/ui";
import { DiscoveriesHere } from "./DiscoveryPages";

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
    p.scope.campaignId ? drafts.characters.list().then(must) : Promise.resolve([]),
  ]);
  const [terrain, hazards, triggers, gameEffects] = await Promise.all([
    drafts.terrain.list(id).then(must), drafts.hazards.list(id).then(must), drafts.triggers.list(id).then(must), drafts.effects.list().then(must),
  ]);
  // F5a: the discoveries made here (only those can be put on this place's maps, Q16) and where each already is.
  const [spots, discoveries] = await Promise.all([drafts.discoverySpots.list(id).then(must), drafts.discoveries.list().then(must)]);
  const madeHere = p.scope.campaignId ? "campaign" : "world";
  const placeable = discoveries.filter((d) => d.origin === madeHere).map((d) => ({ id: d.id, name: d.fields.name }));
  const placedElsewhere = discoveries.filter((d) => d.spot && d.spot.level !== id).map((d) => d.id);
  const cast = [
    ...characters.map((c) => ({ id: c.id, name: c.fields.name, kind: "character" as const })),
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
        structures={pieces} parts={{ tiles, lights, effects, ambient, sounds, notes, controls, placements, partyStart, terrain, hazards, triggers, spots }} cast={cast} discoveries={placeable} placedElsewhere={placedElsewhere}
        effects={gameEffects.map((e) => ({ id: e.id, name: String(e.fields.name) }))} partImages={partImages}
        audio={audio.map((a) => ({ id: a.id, name: a.name, url: a.url, use: a.use }))} scripts={scripts.map((x) => ({ id: x.id, name: String(x.fields.name) }))} levels={(all.find((l) => l.id === level.value.fields.location)?.levels ?? []).filter((l) => l.id !== id)} />
      <DiscoveriesHere p={p} kind="level" id={id} />
    </section>
  );
}
