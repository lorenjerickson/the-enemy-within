import Link from "next/link";
import type { Item } from "@wanderlust/contracts";
import { TYPES } from "../lib/labels";

/** Items as a wrapping list of cards (Loren, 2026-12-11): picture, name, type, short description; the card opens it. */
/** `pictures`: the world's images' viewing links by asset id (G6). */
export function ItemCards({ items, base, campaign, pictures }: { items: Item[]; base: string; campaign: boolean; pictures: Record<string, string> }) {
  if (!items.length) return <p className="muted">No items yet.</p>;
  return (
    <ul className="cards">
      {items.map((i) => (
        <li key={i.id}>
          <Link href={`${base}/items/${i.id}`} className="card">
            {i.fields.image && pictures[i.fields.image]
              ? <img src={pictures[i.fields.image]} alt="" className="picture" />
              : <span className="picture placeholder">{TYPES[i.fields.type]}</span>}
            <span className="card-body">
              <strong>{i.fields.name}</strong>
              <span className="muted">{TYPES[i.fields.type]}</span>
              {i.card ? <span className="clamp">{i.card}</span> : i.fields.description && <span className="clamp">{i.fields.description}</span>}
              {campaign && i.origin === "changed-here" && <span className="mark">Changed in this campaign</span>}
              {campaign && i.origin === "campaign" && <span className="mark">This campaign&apos;s</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
