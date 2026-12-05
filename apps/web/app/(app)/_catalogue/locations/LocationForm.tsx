import type { Location } from "@tew/domain";
import { withPaths } from "@tew/services/maps";
import type { WorldScope } from "@tew/services/scope";
import { services } from "@/lib/services";
import { submitLocation } from "./actions";

export const LOCATION_FORM_ID = "location-form";

/** Name, description and parent. A location can't be placed inside itself or one of its own sub-locations. */
export default function LocationForm({ scope, initial }: { scope: WorldScope; initial?: Location }) {
  const all = withPaths(services.maps.locations(scope)); // parents from this world only
  const excluded = new Set<number>();
  if (initial) {
    excluded.add(initial.id);
    let grew = true;
    while (grew) {
      grew = false;
      for (const l of all) if (l.parentId !== null && excluded.has(l.parentId) && !excluded.has(l.id)) { excluded.add(l.id); grew = true; }
    }
  }

  return (
    <form id={LOCATION_FORM_ID} action={submitLocation.bind(null, initial?.id ?? null)} className="space-y-3 max-w-2xl">
      {!initial && <h2 className="text-xl font-semibold">New location</h2>}
      <input name="name" placeholder="Name (e.g. San Francisco)" required defaultValue={initial?.name} className="input w-full" />
      <input name="description" placeholder="Short description" defaultValue={initial?.description} className="input w-full" />
      <select name="parentId" defaultValue={initial?.parentId ?? ""} className="select w-full">
        <option value="">Top level (no parent)</option>
        {all
          .filter((l) => !excluded.has(l.id))
          .map((l) => (
            <option key={l.id} value={l.id}>{l.path ? `${l.path} › ${l.name}` : l.name}</option>
          ))}
      </select>
      {/* Editing an existing location, the Save button lives in the page header instead (form={LOCATION_FORM_ID}). */}
      {!initial && <button className="btn btn-primary">Save location</button>}
    </form>
  );
}
