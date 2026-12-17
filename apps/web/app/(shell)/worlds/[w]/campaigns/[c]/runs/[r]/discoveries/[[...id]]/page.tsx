import { DiscoveriesPage, DiscoveryPage } from "../../../../../../../../../../components/DiscoveryPages";
import { place } from "../../../../../../../../../../lib/scope";

/** A run's discoveries (F5a), for its GM: the world's and the campaign's as the run sees them, and the run's own. */
export default async function RunDiscoveries({ params, searchParams }: { params: Promise<{ w: string; c: string; r: string; id?: string[] }>; searchParams: Promise<{ on?: string; q?: string }> }) {
  const [{ w, c, r, id }, { on, q }] = await Promise.all([params, searchParams]);
  const p = await place(w, c, r);
  if (!id?.length) return <DiscoveriesPage p={p} q={q} />;
  return <DiscoveryPage p={p} id={id[0] === "new" ? null : id[0]!} on={on} />;
}
