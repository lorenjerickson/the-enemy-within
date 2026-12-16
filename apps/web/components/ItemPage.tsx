import Link from "next/link";
import { Icon } from "@wanderlust/ui";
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
    <section className="flex flex-col gap-4">
      <Link href={`${p.base}/items`} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> All items</Link>
      <h2 className="m-0 text-title text-fg">{item ? item.fields.name : "New item"}</h2>
      <ItemEditor key={item?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={item} images={await worldImages(p.scope.worldId)} effects={effects} actions={actions}
        discoveries={(await must(await drafts.discoveries.list())).map((d) => ({ id: d.id, name: d.fields.name }))} />
      {item && <DiscoveriesHere p={p} kind="item" id={item.id} />}
    </section>
  );
}
