import Link from "next/link";
import { notFound } from "next/navigation";
import { must } from "../lib/api";
import { draftsAt, liveUrl, worldImages, type Place } from "../lib/scope";
import { CharacterEditor } from "./CharacterEditor";
import { LiveRefresh } from "./LiveRefresh";

/** A campaign's characters (F3a), as cards: portrait, name, and its rank and creature; the card opens it. */
export async function CharactersPage({ p }: { p: Place }) {
  const [characters, images] = await Promise.all([(async () => must(await (await draftsAt(p.scope)).characters.list()))(), worldImages(p.scope.worldId)]);
  const pictures = Object.fromEntries(images.map((a) => [a.id, a.url]));
  return (
    <section>
      <p className="actions"><Link className="button" href={`${p.base}/characters/new`}>Add character</Link></p>
      {characters.length ? (
        <ul className="cards">
          {characters.map((c) => (
            <li key={c.id}>
              <Link href={`${p.base}/characters/${c.id}`} className="card">
                {c.sheet.image && pictures[c.sheet.image]
                  ? <img src={pictures[c.sheet.image]} alt="" className="picture" />
                  : <span className="picture placeholder">{c.creatureName}</span>}
                <span className="card-body">
                  <strong>{c.fields.name}</strong>
                  <span className="muted">{c.rank ? `${c.rank.name}, ${c.creatureName}` : c.creatureName}</span>
                  <span className="clamp">{c.card.slice(c.card.indexOf(`${c.creatureName}: `) + c.creatureName.length + 2)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="muted">No characters yet. A character is built on one of the campaign&apos;s creatures.</p>}
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}

/** One character's page, or a new one's (id null), with the campaign's creatures, ranks and professions. */
export async function CharacterPage({ p, id }: { p: Place; id: string | null }) {
  const drafts = await draftsAt(p.scope);
  const [creatures, ranks, professions, items] = await Promise.all([
    (async () => must(await drafts.creatures.list()))(), (async () => must(await drafts.ranks.list()))(), (async () => must(await drafts.professions.list()))(),
    (async () => must(await drafts.items()))(),
  ]);
  let character = null;
  if (id) {
    const r = await drafts.characters.get(id);
    if (!r.ok && r.error.error === "not-found") notFound();
    character = await must(r);
  }
  return (
    <section>
      <p className="crumbs"><Link href={`${p.base}/characters`}>{p.campaignName}: characters</Link></p>
      <h2>{character ? character.fields.name : "New character"}</h2>
      <CharacterEditor key={character?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={character} creatures={creatures} ranks={ranks} professions={professions} items={items} />
    </section>
  );
}
