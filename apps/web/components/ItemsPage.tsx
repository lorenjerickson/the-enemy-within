import Link from "next/link";
import { must } from "../lib/api";
import { draftsAt, liveUrl, worldImages, type Place } from "../lib/scope";
import { ItemCards } from "./ItemCards";
import { LiveRefresh } from "./LiveRefresh";

/** A world's or a campaign's items, as cards, refreshed live. */
export async function ItemsPage({ p }: { p: Place }) {
  const [items, images] = await Promise.all([(async () => must(await (await draftsAt(p.scope)).items()))(), worldImages(p.scope.worldId)]);
  return (
    <section>
      <p className="actions"><Link className="button" href={`${p.base}/items/new`}>Add item</Link></p>
      <ItemCards items={items} base={p.base} campaign={!!p.campaignName} pictures={Object.fromEntries(images.map((a) => [a.id, a.url]))} />
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}
