import { EditorPage, LevelPage, LocationPage, LocationView, MapsPage, NewLocationPage, ScalePage } from "../../../../../../../components/MapPages";
import { place } from "../../../../../../../lib/scope";

/** A world's maps (F4a, W2): the locations, `new` (`?parent=…`), one location (its map; `/details`), `levels/<id>` (`/scale`, `/edit`). */
export default async function WorldMaps({ params, searchParams }: {
  params: Promise<{ w: string; id?: string[] }>; searchParams: Promise<{ parent?: string; q?: string; note?: string }>;
}) {
  const [{ w, id }, q] = await Promise.all([params, searchParams]);
  const p = await place(w);
  if (!id?.length) return <MapsPage p={p} q={q.q} />;
  if (id[0] === "levels" && id[1] && id[2] === "edit") return <EditorPage p={p} id={id[1]} />;
  if (id[0] === "levels" && id[1] && id[2] === "scale") return <ScalePage p={p} id={id[1]} />;
  if (id[0] === "levels" && id[1]) return <LevelPage p={p} id={id[1]} />;
  // W2: on the spine, a new location asks for its name and map; a location is its map (Figma frame 3); its form and
  // levels are its details.
  if (id[0] === "new") return <NewLocationPage p={p} parent={q.parent} />;
  if (id[1] === "details") return <LocationPage p={p} id={id[0]!} parent={q.parent} />;
  return <LocationView p={p} id={id[0]!} note={q.note} />;
}
