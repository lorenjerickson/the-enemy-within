import Link from "next/link";
import { LibraryToolbar, buttonClasses } from "@wanderlust/ui";
import type { ItemFields } from "@wanderlust/contracts";
import { must } from "../lib/api";
import { TYPES } from "../lib/labels";
import { draftsAt, liveUrl, worldImages, type Place } from "../lib/scope";
import { ItemCards } from "./ItemCards";
import { LiveRefresh } from "./LiveRefresh";

export type LibraryQuery = { q?: string; type?: string };

/** A world's or a campaign's items (U3; Figma Items · Library): search, type filters, Add item, cards; refreshed live. */
export async function ItemsPage({ p, query = {} }: { p: Place; query?: LibraryQuery }) {
  const [all, images] = await Promise.all([(async () => must(await (await draftsAt(p.scope)).items()))(), worldImages(p.scope.worldId)]);
  const q = query.q?.trim().toLowerCase() ?? "";
  const type = query.type && query.type in TYPES ? (query.type as ItemFields["type"]) : undefined;
  const items = all.filter((i) => (!type || i.fields.type === type) && (!q || i.fields.name.toLowerCase().includes(q) || i.fields.description.toLowerCase().includes(q)));
  const here = `${p.base}/items`;
  const href = (t?: string) => `${here}${t || query.q ? `?${new URLSearchParams({ ...(t ? { type: t } : {}), ...(query.q ? { q: query.q } : {}) })}` : ""}`;
  const used = [...new Set(all.map((i) => i.fields.type))].sort((a, b) => TYPES[a].localeCompare(TYPES[b]));
  return (
    <section className="flex flex-col gap-4">
      <LibraryToolbar
        link={Link}
        search={{ placeholder: "Search items", value: query.q, action: here, hidden: type ? { type } : undefined }}
        filters={[{ label: "All", href: href(), active: !type }, ...used.map((t) => ({ label: TYPES[t], href: href(t), active: t === type }))]}
      >
        <Link className={buttonClasses("primary")} href={`${p.base}/items/new`}>Add item</Link>
      </LibraryToolbar>
      <ItemCards items={items} base={p.base} campaign={!!p.campaignName} filtered={items.length !== all.length} pictures={Object.fromEntries(images.map((a) => [a.id, a.url]))} />
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}
