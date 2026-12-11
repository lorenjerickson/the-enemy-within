import Link from "next/link";
import { must } from "../lib/api";
import { draftsAt, liveUrl, type Place } from "../lib/scope";
import { ItemCards } from "./ItemCards";
import { LiveRefresh } from "./LiveRefresh";

/** A world's or a campaign's items, as cards, refreshed live. */
export async function ItemsPage({ p }: { p: Place }) {
  const items = await must(await (await draftsAt(p.scope)).items());
  return (
    <section>
      <p className="actions"><Link className="button" href={`${p.base}/items/new`}>Add item</Link></p>
      <ItemCards items={items} base={p.base} campaign={!!p.campaignName} />
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}
