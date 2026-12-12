import Link from "next/link";
import { notFound } from "next/navigation";
import { draftsAt, liveUrl, worldImages, type Place } from "../lib/scope";
import { must } from "../lib/api";
import { ItemEditor } from "./ItemEditor";

/** One item's page, or a new one's (id "new"). */
export async function ItemPage({ p, id }: { p: Place; id: string | null }) {
  let item = null;
  if (id) {
    const r = await (await draftsAt(p.scope)).item(id);
    if (!r.ok && r.error.error === "not-found") notFound();
    item = await must(r);
  }
  return (
    <section>
      <p className="crumbs"><Link href={`${p.base}/items`}>{p.campaignName ? `${p.campaignName}: items` : "Items"}</Link></p>
      <h2>{item ? item.fields.name : "New item"}</h2>
      <ItemEditor key={item?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={item} images={await worldImages(p.scope.worldId)} />
    </section>
  );
}
