import { MediaFilter } from "@wanderlust/contracts";
import { MediaLibrary } from "../../../../../../components/MediaLibrary";
import { api, must } from "../../../../../../lib/api";

/** A world's media library (G6): the Media tab beside Items. */
export default async function WorldMedia({ params, searchParams }: { params: Promise<{ w: string }>; searchParams: Promise<Record<string, string>> }) {
  const { w } = await params;
  const f = MediaFilter.safeParse(await searchParams);
  const filter = f.success ? f.data : {};
  const r = await (await api()).world(w).media.list(filter);
  if (!r.ok && r.error.error === "refused") return <p className="note">{r.error.message}</p>;
  const { assets } = await must(r);
  return <MediaLibrary w={w} assets={assets} kind={filter.kind ?? null} use={filter.use ?? null} />;
}
