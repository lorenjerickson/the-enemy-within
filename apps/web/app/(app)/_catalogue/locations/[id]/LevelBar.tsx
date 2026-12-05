"use client";

import { useParams, useRouter } from "next/navigation";
import { deleteLevel, submitLevel } from "../actions";

/** One row: pick / remove the current level on the left, add a level above or below it on the right. */
export default function LevelBar({
  locationId,
  levels,
  currentId,
  readOnly = false,
}: {
  locationId: number;
  levels: { id: number; name: string }[];
  currentId: number;
  readOnly?: boolean; // a world map in a campaign (P5b-6b): pick a level to look at, nothing else
}) {
  const router = useRouter();
  const p = useParams<{ world?: string; campaign?: string }>();
  const base = `/world/${p.world ?? 1}${p.campaign ? `/campaign/${p.campaign}` : ""}`; // the area it's shown in
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>Level:</span>
      <select
        aria-label="Level"
        value={currentId}
        onChange={(e) => router.push(`${base}/locations/${locationId}?level=${e.target.value}`)}
        className="select select-sm w-40"
      >
        {levels.map((l) => (
          <option key={l.id} value={l.id}>{l.name}</option>
        ))}
      </select>
      {!readOnly && levels.length > 1 && (
        <form action={deleteLevel.bind(null, locationId, currentId)}>
          <button className="btn btn-sm btn-ghost text-error">Remove</button>
        </form>
      )}
      {!readOnly && <form key={levels.length} action={submitLevel.bind(null, locationId, currentId)} className="ml-auto flex items-center gap-2">
        <span>Add level</span>
        <input name="name" required placeholder="Name" aria-label="New level name" className="input input-sm w-32" />
        <select name="where" aria-label="Position" defaultValue="above" className="select select-sm w-24">
          <option value="above">above</option>
          <option value="below">below</option>
        </select>
        <button className="btn btn-sm">Add</button>
      </form>}
    </div>
  );
}
