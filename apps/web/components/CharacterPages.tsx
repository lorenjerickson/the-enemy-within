import Link from "next/link";
import { buttonClasses } from "@wanderlust/ui";
import { notFound } from "next/navigation";
import { api, must } from "../lib/api";
import { draftsAt, liveUrl, worldImages, type Place } from "../lib/scope";
import { CharacterEditor } from "./CharacterEditor";
import { LiveRefresh } from "./LiveRefresh";
import { RunParty, RunRoster } from "./RunRoster";
import { DiscoveriesHere, LearnedInRun } from "./DiscoveryPages";

/** A world's (C1a) or a campaign's characters (F3a), as cards: portrait, name, and its rank and creature; the card opens it. */
export async function CharactersPage({ p }: { p: Place }) {
  const [characters, images] = await Promise.all([(async () => must(await (await draftsAt(p.scope)).characters.list()))(), worldImages(p.scope.worldId)]);
  const pictures = Object.fromEntries(images.map((a) => [a.id, a.url]));
  // F3d2: in a run, the roster: each character's health, the living first.
  const roster = p.scope.runId ? await must(await (await api()).world(p.scope.worldId).campaign(p.scope.campaignId!).run(p.scope.runId).roster()) : null;
  const party = p.scope.runId ? await must(await (await api()).world(p.scope.worldId).campaign(p.scope.campaignId!).run(p.scope.runId).party()) : null;
  return (
    <section>
      {p.scope.runId && (
        <>
          <h2>Characters in {p.campaignName}</h2>
          <p className="muted">The campaign&apos;s characters as this run has them, and those made in it. What you change here is this run&apos;s only.</p>
          {party && <RunParty key={JSON.stringify(party.members)} scope={p.scope} initial={party} />}
        </>
      )}
      {!p.scope.campaignId && <p className="muted">The world&apos;s characters. Every campaign on {p.worldName} can use them.</p>}
      <p className="actions">{p.scope.campaignId
        ? <Link className="button" href={`${p.base}/characters/new`}>Add character</Link>
        : <Link className={buttonClasses("primary")} href={`${p.base}/characters/new`}>New character</Link>}</p>
      {roster && characters.length > 0 ? <RunRoster key={JSON.stringify(roster.characters)} scope={p.scope} base={p.base} initial={roster.characters} /> : characters.length ? (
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
      ) : <p className="muted">{p.scope.runId ? "No characters in this run yet. The campaign's come in with the campaign version the run plays (update the run on the Runs tab), or add one here." : p.scope.campaignId ? "No characters yet. A character is built on one of the campaign's creatures." : "No characters yet."}</p>}
      {!p.scope.campaignId && <p className="muted">Creatures are in the <Link href={`${p.base}/creatures`}>Bestiary</Link>. A character is built on one, with its own name, rank and values.</p>}
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}

/** One character's page, or a new one's (id null), with the world's or campaign's creatures, ranks and professions. */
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
      <p className="crumbs"><Link href={`${p.base}/characters`}>{p.campaignName ?? p.worldName}: characters</Link></p>
      <h2>{character ? character.fields.name : "New character"}</h2>
      {!p.scope.campaignId && !character && <p className="muted">Built on a creature from the Bestiary: it takes the creature&apos;s values unless you give it its own. Every campaign on {p.worldName} can use it.</p>}
      {p.scope.runId && character && (
        <p className="muted">{character.origin === "run" ? "Made in this run." : character.origin === "changed-here" ? "Changed in this run; the campaign's is unchanged." : "As the campaign has it. Changes here are this run's only."}</p>
      )}
      <CharacterEditor key={character?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={character} creatures={creatures} ranks={ranks} professions={professions} items={items} />
      {character && <DiscoveriesHere p={p} kind="character" id={character.id} />}
      {character && p.scope.runId && <LearnedInRun p={p} id={character.id} />}
    </section>
  );
}
