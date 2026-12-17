import Link from "next/link";
import type { ReactNode } from "react";
import type { Origin } from "@wanderlust/contracts";
import { Card, CardGrid, Chip, EmptyState, LibraryToolbar, buttonClasses, type IconName } from "@wanderlust/ui";

export type TitleEntry = { id: string; name: string; description?: string; origin?: Origin };

/**
 * A library of things without an image (U3, Q5; Loren for U3b: grids of cards with the name and a description): one
 * toolbar with search and Add, the cards, an empty state; a campaign's own and changed things are marked.
 */
export function TitleLibrary({ entries, base, path, noun, plural, glyph, q, campaign, empty, add = true }: {
  entries: TitleEntry[]; base: string; path: string; noun: string; plural: string; glyph: IconName;
  q?: string; campaign: boolean; empty: ReactNode; add?: boolean;
}) {
  const here = `${base}/${path}`;
  const term = q?.trim().toLowerCase() ?? "";
  const shown = entries.filter((e) => !term || e.name.toLowerCase().includes(term) || (e.description ?? "").toLowerCase().includes(term));
  const addLink = add ? <Link className={buttonClasses("primary")} href={`${here}/new`}>Add {noun}</Link> : undefined;
  return (
    <section className="flex flex-col gap-4">
      <LibraryToolbar link={Link} search={{ placeholder: `Search ${plural}`, value: q, action: here }}>{addLink}</LibraryToolbar>
      {!entries.length ? (
        <EmptyState title={`No ${plural} yet`} glyph={glyph} action={addLink}>{empty}</EmptyState>
      ) : !shown.length ? (
        <EmptyState title={`No ${plural} match`} glyph="search">Try another search.</EmptyState>
      ) : (
        <CardGrid label={plural[0]!.toUpperCase() + plural.slice(1)}>
          {shown.map((e) => (
            <Card
              key={e.id}
              link={Link}
              href={`${here}/${e.id}`}
              glyph={glyph}
              title={e.name}
              description={e.description || undefined}
              chips={campaign && (e.origin === "campaign" || e.origin === "changed-here") ? <Chip tone={e.origin === "campaign" ? "teal" : "amber"}>{e.origin === "campaign" ? "This campaign's" : "Changed here"}</Chip> : undefined}
            />
          ))}
        </CardGrid>
      )}
    </section>
  );
}
