import { DiscoveriesPage, DiscoveryPage } from "../../../../../../../components/DiscoveryPages";
import { place } from "../../../../../../../lib/scope";

/** A world's discoveries (F5a): the list, `new` (`?on=kind:id` to start it attached to a thing), or one discovery. */
export default async function WorldDiscoveries({ params, searchParams }: { params: Promise<{ w: string; id?: string[] }>; searchParams: Promise<{ on?: string; q?: string }> }) {
  const [{ w, id }, { on, q }] = await Promise.all([params, searchParams]);
  const p = await place(w);
  if (!id?.length) return <DiscoveriesPage p={p} q={q} />;
  return <DiscoveryPage p={p} id={id[0] === "new" ? null : id[0]!} on={on} />;
}
