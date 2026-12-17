import { LevelPage, LocationPage, MapsPage } from "../../../../../../../components/MapPages";
import { place } from "../../../../../../../lib/scope";

/** A world's maps (F4a): the locations, `new` (`?parent=…`), one location, or `levels/<id>`. */
export default async function WorldMaps({ params, searchParams }: {
  params: Promise<{ w: string; id?: string[] }>; searchParams: Promise<{ parent?: string; q?: string }>;
}) {
  const [{ w, id }, q] = await Promise.all([params, searchParams]);
  const p = await place(w);
  if (!id?.length) return <MapsPage p={p} q={q.q} />;
  if (id[0] === "levels" && id[1]) return <LevelPage p={p} id={id[1]} />;
  return <LocationPage p={p} id={id[0] === "new" ? null : id[0]!} parent={q.parent} />;
}
