import { LevelPage, LocationPage, MapsPage } from "../../../../../../../../../components/MapPages";
import { place } from "../../../../../../../../../lib/scope";

/** A campaign's maps (F4a): the world's and its own locations, `new` (`?parent=…`), one location, or `levels/<id>`. */
export default async function CampaignMaps({ params, searchParams }: {
  params: Promise<{ w: string; c: string; id?: string[] }>; searchParams: Promise<{ parent?: string; q?: string }>;
}) {
  const [{ w, c, id }, q] = await Promise.all([params, searchParams]);
  const p = await place(w, c);
  if (!id?.length) return <MapsPage p={p} q={q.q} />;
  if (id[0] === "levels" && id[1]) return <LevelPage p={p} id={id[1]} />;
  return <LocationPage p={p} id={id[0] === "new" ? null : id[0]!} parent={q.parent} />;
}
