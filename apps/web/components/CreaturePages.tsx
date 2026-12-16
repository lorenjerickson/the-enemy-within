import Link from "next/link";
import { notFound } from "next/navigation";
import { must } from "../lib/api";
import { draftsAt, liveUrl, worldImages, type Place } from "../lib/scope";
import { CREATURE_TYPES, CreatureEditor } from "./CreatureEditor";
import { LiveRefresh } from "./LiveRefresh";
import { DiscoveriesHere } from "./DiscoveryPages";

/** A world's or a campaign's creatures (F2d), as cards: portrait, name, type and what it is; the card opens it. */
export async function CreaturesPage({ p }: { p: Place }) {
  const [creatures, images] = await Promise.all([(async () => must(await (await draftsAt(p.scope)).creatures.list()))(), worldImages(p.scope.worldId)]);
  const pictures = Object.fromEntries(images.map((a) => [a.id, a.url]));
  return (
    <section>
      <p className="actions"><Link className="button" href={`${p.base}/creatures/new`}>Add creature</Link></p>
      {creatures.length ? (
        <ul className="cards">
          {creatures.map((c) => (
            <li key={c.id}>
              <Link href={`${p.base}/creatures/${c.id}`} className="card">
                {c.fields.image && pictures[c.fields.image]
                  ? <img src={pictures[c.fields.image]} alt="" className="picture" />
                  : <span className="picture placeholder">{CREATURE_TYPES[c.fields.type]}</span>}
                <span className="card-body">
                  <strong>{c.fields.name}</strong>
                  <span className="muted">{CREATURE_TYPES[c.fields.type]}</span>
                  <span className="clamp">{c.card}</span>
                  {p.campaignName && c.origin === "changed-here" && <span className="mark">Changed in this campaign</span>}
                  {p.campaignName && c.origin === "campaign" && <span className="mark">This campaign&apos;s</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="muted">No creatures yet.</p>}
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
    <section>
      <p className="crumbs"><Link href={`${p.base}/creatures`}>{p.campaignName ? `${p.campaignName}: creatures` : "Creatures"}</Link></p>
      <h2>{creature ? creature.fields.name : "New creature"}</h2>
      <CreatureEditor key={creature?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={creature} images={images} items={items} effects={effects} actions={actions} />
      {creature && <DiscoveriesHere p={p} kind="creature" id={creature.id} />}
    </section>
  );
}
