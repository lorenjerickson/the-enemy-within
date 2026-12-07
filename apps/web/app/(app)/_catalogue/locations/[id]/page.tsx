import { authoring } from "@/lib/db/runState";
import { FromWorldNotice, ReadOnly, fromWorld, worldPart } from "@/app/(app)/_catalogue/FromWorld";
import { baseOf, scopeOf, type Where } from "@/lib/where";
import type { LocationId } from "@tew/domain";
import { currentScope, services } from "@/lib/services";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";

import LocationForm, { LOCATION_FORM_ID } from "../LocationForm";
import LevelBar from "./LevelBar";
import LevelMap from "./LevelMap";

export default async function EditLocation({
  params,
  searchParams,
}: {
  params: Promise<{ id: string } & Where>;
  searchParams: Promise<{ level?: string; tab?: string }>;
}) {
  await connection();
  await requireGm();
  const base = baseOf(await params);
  const location = services.maps.location(scopeOf(await params), Number((await params).id) as LocationId); // only this world's
  if (!location) notFound();
  const scope = scopeOf(await params);
  const levels = services.maps.levels(authoring(scope.worldId, scope.campaignId), location.id); // the World area's as they are now; a campaign's at its pin
  const locked = fromWorld(scope, services.maps.locations(worldPart(scope)).map((l) => l.id), location.id);
  const inWorld = `/world/${scope.worldId}/locations/${location.id}`; // the map's own address in the world, for "Edit in the world"
  const { level: levelParam, tab: tabParam } = await searchParams;
  const level = levels.find((l) => l.id === Number(levelParam)) ?? levels[0];
  // One tab per slice of a location's data; the map is where most of the work happens, so it's first.
  const tab = TABS.find((t) => t.id === tabParam)?.id ?? "map";

  return (
    <div className="space-y-4">
      {locked && <FromWorldNotice href={tab === "details" ? `${inWorld}?tab=details` : inWorld} />}
      <div className="flex items-end gap-6 border-b border-base-300">
        <h2 className="text-xl font-semibold pb-2">{location.name}</h2>
        <div role="tablist" className="tabs tabs-border">
          {TABS.map((t) => (
            <Link key={t.id} role="tab" href={`${base}/locations/${location.id}?tab=${t.id}`} className={`tab ${tab === t.id ? "tab-active" : ""}`}>
              {t.label}
            </Link>
          ))}
        </div>
        {/* Saves the Details form from any tab; right-aligned with the editing surface. */}
        {!locked && <button form={LOCATION_FORM_ID} className="btn btn-primary btn-sm ml-auto mb-2">Save location</button>}
      </div>
      {/* Always rendered (hidden on other tabs) so the header's Save button works from any tab. */}
      <div className={tab === "details" ? "" : "hidden"}>
        <ReadOnly when={locked}><LocationForm scope={scope} initial={location} /></ReadOnly>
      </div>
      {tab === "details" ? null : (
      <div className="space-y-3">
        <div className="max-w-4xl">
          <LevelBar locationId={location.id} levels={levels.map(({ id, name }) => ({ id, name }))} currentId={level.id} readOnly={locked} />
        </div>
        <LevelMap locationId={location.id} level={level} levels={levels} readOnly={locked} campaignId={scope.campaignId} /* a world map in a campaign: the players' view, nothing to change */ />
      </div>
      )}
    </div>
  );
}

const TABS = [
  { id: "map", label: "Map" },
  { id: "details", label: "Details" },
] as const;
