import Link from "next/link";
import { notFound } from "next/navigation";
import { draftsAt, liveUrl, worldImages, type Place } from "../lib/scope";
import { must } from "../lib/api";
import { ItemEditor } from "./ItemEditor";
import { DiscoveriesHere } from "./DiscoveryPages";

/** One item's page, or a new one's (id "new"). */
export async function ItemPage({ p, id }: { p: Place; id: string | null }) {
  let item = null;
  const drafts = await draftsAt(p.scope);
  const [effects, actions] = await Promise.all([must(await drafts.effects.list()), must(await drafts.actions.list())]);
  if (id) {
    const r = await drafts.item(id);
    if (!r.ok && r.error.error === "not-found") notFound();
    item = await must(r);
  }
  return (
    <section>
      <p className="crumbs"><Link href={`${p.base}/items`}>{p.campaignName ? `${p.campaignName}: items` : "Items"}</Link></p>
      <h2>{item ? item.fields.name : "New item"}</h2>
      <ItemEditor key={item?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={item} images={await worldImages(p.scope.worldId)} effects={effects} actions={actions}
        discoveries={(await must(await drafts.discoveries.list())).map((d) => ({ id: d.id, name: d.fields.name }))} />
      {item && <DiscoveriesHere p={p} kind="item" id={item.id} />}
    </section>
  );
}
