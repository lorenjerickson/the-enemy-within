import { DiscoveriesPage, DiscoveryPage } from "../../../../../../../../../components/DiscoveryPages";
import { place } from "../../../../../../../../../lib/scope";

/** A campaign's discoveries (F5a): its own and the world's, `new`, or one discovery. */
export default async function CampaignDiscoveries({ params, searchParams }: { params: Promise<{ w: string; c: string; id?: string[] }>; searchParams: Promise<{ on?: string }> }) {
  const [{ w, c, id }, { on }] = await Promise.all([params, searchParams]);
  const p = await place(w, c);
  if (!id?.length) return <DiscoveriesPage p={p} />;
  return <DiscoveryPage p={p} id={id[0] === "new" ? null : id[0]!} on={on} />;
}
