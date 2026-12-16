import Link from "next/link";
import type { Item } from "@wanderlust/contracts";
import { Card, CardGrid, Chip, EmptyState } from "@wanderlust/ui";
import { TYPES } from "../lib/labels";

/**
 * Items as library cards (U3, Q5; Figma Items · Library): artwork (or the type where there's none), name, type and
 * slot, short description; a campaign's own or changed items marked. `pictures`: the world's images by asset id (G6).
 */
export function ItemCards({ items, base, campaign, pictures, filtered = false }: { items: Item[]; base: string; campaign: boolean; pictures: Record<string, string>; filtered?: boolean }) {
  if (!items.length) return filtered
    ? <EmptyState title="No items match" glyph="search">Try another search or filter.</EmptyState>
    : <EmptyState title="No items yet" glyph="box">Items are what characters and creatures carry, wear and use. Add the first one.</EmptyState>;
  return (
    <CardGrid label="Items">
      {items.map((i) => (
        <Card
          key={i.id}
          link={Link}
          href={`${base}/items/${i.id}`}
          title={i.fields.name}
          image={i.fields.image ? pictures[i.fields.image] ?? null : null}
          placeholder={TYPES[i.fields.type]}
          meta={[TYPES[i.fields.type], ...(i.fields.slots ?? [])].join(" · ")}
          description={i.card || i.fields.description || undefined}
          chips={campaign && (i.origin === "campaign" || i.origin === "changed-here") ? <Chip tone={i.origin === "campaign" ? "teal" : "amber"}>{i.origin === "campaign" ? "This campaign's" : "Changed here"}</Chip> : undefined}
        />
      ))}
    </CardGrid>
  );
}
