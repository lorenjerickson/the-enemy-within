import Link from "next/link";
import { notFound } from "next/navigation";
import { must } from "../lib/api";
import { draftsAt, liveUrl, worldImages, type Place } from "../lib/scope";
import { CreatureEditor } from "./CreatureEditor";
import { CREATURE_TYPES } from "../lib/labels";
import { LiveRefresh } from "./LiveRefresh";
import type { LibraryQuery } from "./ItemsPage";
import { Card, CardGrid, Chip, EmptyState, Icon, LibraryToolbar, buttonClasses } from "@wanderlust/ui";
import { DiscoveriesHere } from "./DiscoveryPages";

/** A world's or a campaign's creatures (F2d), as cards: portrait, name, type and what it is; the card opens it. */
export async function CreaturesPage({ p, query = {} }: { p: Place; query?: LibraryQuery }) {
  const [creatures, images] = await Promise.all([(async () => must(await (await draftsAt(p.scope)).creatures.list()))(), worldImages(p.scope.worldId)]);
  const pictures = Object.fromEntries(images.map((a) => [a.id, a.url]));
  const q = query.q?.trim().toLowerCase() ?? "";
  const type = query.type && query.type in CREATURE_TYPES ? query.type : undefined;
  const shown = creatures.filter((c) => (!type || c.fields.type === type) && (!q || c.fields.name.toLowerCase().includes(q) || c.fields.description.toLowerCase().includes(q)));
  const here = `${p.base}/creatures`;
  const href = (t?: string) => `${here}${t || query.q ? `?${new URLSearchParams({ ...(t ? { type: t } : {}), ...(query.q ? { q: query.q } : {}) })}` : ""}`;
  const used = [...new Set(creatures.map((c) => c.fields.type))];
  return (
    <section className="flex flex-col gap-4">
      <LibraryToolbar
        link={Link}
        search={{ placeholder: "Search creatures", value: query.q, action: here, hidden: type ? { type } : undefined }}
        filters={[{ label: "All", href: href(), active: !type }, ...used.map((t) => ({ label: CREATURE_TYPES[t], href: href(t), active: t === type }))]}
      >
        <Link className={buttonClasses("primary")} href={`${p.base}/creatures/new`}>Add creature</Link>
      </LibraryToolbar>
      {!creatures.length ? (
        <EmptyState title="No creatures yet" glyph="ghost" action={<Link className={buttonClasses("primary")} href={`${p.base}/creatures/new`}>Add creature</Link>}>The people and beasts of this world: their stats, what they carry and what they can do.</EmptyState>
      ) : !shown.length ? (
        <EmptyState title="No creatures match" glyph="search">Try another search or filter.</EmptyState>
      ) : (
        <CardGrid label="Creatures">
          {shown.map((c) => (
            <Card
              key={c.id}
              link={Link}
              href={`${p.base}/creatures/${c.id}`}
              title={c.fields.name}
              image={c.fields.image ? pictures[c.fields.image] ?? null : null}
              placeholder={CREATURE_TYPES[c.fields.type]}
              meta={CREATURE_TYPES[c.fields.type]}
              description={c.card}
              chips={p.campaignName && (c.origin === "campaign" || c.origin === "changed-here") ? <Chip tone={c.origin === "campaign" ? "teal" : "amber"}>{c.origin === "campaign" ? "This campaign's" : "Changed here"}</Chip> : undefined}
            />
          ))}
        </CardGrid>
      )}
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}

/** One creature's page, or a new one's (id null), with the scope's items, effects and actions to use. */
export async function CreaturePage({ p, id }: { p: Place; id: string | null }) {
  const drafts = await draftsAt(p.scope);
  const [items, effects, actions, images] = await Promise.all([
    (async () => must(await drafts.items()))(), (async () => must(await drafts.effects.list()))(), (async () => must(await drafts.actions.list()))(), worldImages(p.scope.worldId),
  ]);
  let creature = null;
  if (id) {
    const r = await drafts.creatures.get(id);
    if (!r.ok && r.error.error === "not-found") notFound();
    creature = await must(r);
  }
  return (
    <section className="flex flex-col gap-4">
      <Link href={`${p.base}/creatures`} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> All creatures</Link>
      <h2 className="m-0 text-title text-fg">{creature ? creature.fields.name : "New creature"}</h2>
      <CreatureEditor key={creature?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={creature} images={images} items={items} effects={effects} actions={actions} />
      {creature && <DiscoveriesHere p={p} kind="creature" id={creature.id} />}
    </section>
  );
}
