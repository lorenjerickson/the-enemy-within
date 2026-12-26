import Link from "next/link";
import { buttonClasses } from "@wanderlust/ui";
import { notFound } from "next/navigation";
import { api, must } from "../lib/api";
import { draftsAt, liveUrl, worldImages, type Place } from "../lib/scope";
import { CreatureEditor } from "./CreatureEditor";
import { CREATURE_TYPES } from "../lib/labels";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
import { LiveRefresh } from "./LiveRefresh";
import { RunParty, RunRoster } from "./RunRoster";
import { DiscoveriesHere, LearnedInRun } from "./DiscoveryPages";
import { ActionForm } from "./ActionForm";
import { approveCharacter } from "../app/players-actions";

/** A world's (C1a) or a campaign's characters (F3a), as cards: portrait, name, and its rank and creature; the card opens it. */
export async function CharactersPage({ p }: { p: Place }) {
  const [listed, images] = await Promise.all([(async () => must(await (await draftsAt(p.scope)).characters.list()))(), worldImages(p.scope.worldId)]);
  // C1b (frame 8): in a campaign, the world's characters first, then the campaign's own.
  const characters = p.scope.campaignId && !p.scope.runId ? [...listed.filter((c) => c.origin !== "campaign"), ...listed.filter((c) => c.origin === "campaign")] : listed;
  const pictures = Object.fromEntries(images.map((a) => [a.id, a.url]));
  // F3d2: in a run, the roster: each character's health, the living first.
  const roster = p.scope.runId ? await must(await (await api()).world(p.scope.worldId).campaign(p.scope.campaignId!).run(p.scope.runId).roster()) : null;
  const party = p.scope.runId ? await must(await (await api()).world(p.scope.worldId).campaign(p.scope.campaignId!).run(p.scope.runId).party()) : null;
  // C1c (frame 5c): in a campaign, whose each player's character is, and whether it waits for the GM's approval.
  const players = p.scope.campaignId && !p.scope.runId ? (await must(await (await api()).world(p.scope.worldId).campaign(p.scope.campaignId).players.list())).players : [];
  const playerOf = new Map(players.filter((x) => x.characterId && x.status === "joined").map((x) => [x.characterId!, x]));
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
      {p.scope.campaignId && !p.scope.runId && <p className="muted">Who this campaign can use: every character of {p.worldName}, and the campaign&apos;s own. Where each is placed is for reference; move one on a map.</p>}
      <p className="actions">{p.scope.campaignId
        ? <Link className={buttonClasses("primary")} href={`${p.base}/characters/new`}>{p.scope.runId ? "Add character" : "New character for this campaign"}</Link>
        : <Link className={buttonClasses("primary")} href={`${p.base}/characters/new`}>New character</Link>}</p>
      {roster && characters.length > 0 ? <RunRoster key={JSON.stringify(roster.characters)} scope={p.scope} base={p.base} initial={roster.characters} rollsHealth={roster.rollsHealth} /> : characters.length ? (
        <ul className="m-0 flex list-none flex-col divide-y divide-border p-0">
          {characters.map((c) => (
            <li key={c.id} className="flex items-center gap-3">
              {/* C1a rework (frame 2b): rows; a rank always with its profession. */}
              <Link href={`${p.base}/characters/${c.id}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-2 no-underline hover:bg-surface-raised">
                {c.sheet.image && pictures[c.sheet.image]
                  ? <img src={pictures[c.sheet.image]} alt="" className="size-9 rounded-full object-cover" />
                  : <span className="flex size-9 items-center justify-center rounded-full bg-surface-raised text-small text-fg-secondary">{initials(c.fields.name)}</span>}
                <span className="flex min-w-0 flex-1 flex-col">
                  <strong className="text-body text-fg">{c.fields.name}</strong>
                  <span className="text-small text-fg-muted">{[playerOf.has(c.id) ? `${playerOf.get(c.id)!.name ?? playerOf.get(c.id)!.email}'s character` : null, c.rank ? `${c.rank.name}, ${c.rank.profession}` : "No profession", CREATURE_TYPES[c.sheet.type], c.placedAt?.length ? `placed at ${c.placedAt.join(", ")}` : "not placed"].filter(Boolean).join(" · ")}</span>
                  {playerOf.has(c.id) && !playerOf.get(c.id)!.approved && <span className="text-small text-warning">Waiting for your approval</span>}
                </span>
                {p.scope.campaignId && !p.scope.runId && <span className="text-small text-fg-muted">{playerOf.has(c.id) ? "A player's" : c.origin === "campaign" ? "This campaign's" : "The world's"}</span>}
              </Link>
              {playerOf.has(c.id) && !playerOf.get(c.id)!.approved && (
                <ActionForm action={approveCharacter.bind(null, p.scope.worldId, p.scope.campaignId!)}>
                  <input type="hidden" name="userId" value={playerOf.get(c.id)!.userId} />
                  <button type="submit" className={buttonClasses("primary")}>Approve</button>
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="muted">{p.scope.runId ? "No characters in this run yet. The campaign's come in with the campaign version the run plays (update the run on the Runs tab), or add one here." : p.scope.campaignId ? "No characters yet. The world's come in with the world version this campaign uses, or make one for this campaign." : "No characters yet."}</p>}
      {!p.scope.campaignId && <p className="muted">Creatures are in the <Link href={`${p.base}/creatures`}>Bestiary</Link>. A new character starts from one and is its own after that.</p>}
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}

/**
 * One character's page, or a new one's (id null). C1a rework: it's the creature page, filled in. A new one first asks
 * which creature to start from (the GM: any creature; Loren, 2026-12-23), then opens filled in with its values.
 */
export async function CharacterPage({ p, id, from }: { p: Place; id: string | null; from?: string | null }) {
  const drafts = await draftsAt(p.scope);
  const [creatures, ranks, professions, items, effects, actions, images] = await Promise.all([
    (async () => must(await drafts.creatures.list()))(), (async () => must(await drafts.ranks.list()))(), (async () => must(await drafts.professions.list()))(),
    (async () => must(await drafts.items()))(), (async () => must(await drafts.effects.list()))(), (async () => must(await drafts.actions.list()))(), worldImages(p.scope.worldId),
  ]);
  let character = null;
  if (id) {
    const r = await drafts.characters.get(id);
    if (!r.ok && r.error.error === "not-found") notFound();
    character = await must(r);
  }
  const start = character ? null : creatures.find((c) => c.id === from) ?? null;
  return (
    <section>
      <p className="crumbs"><Link href={`${p.base}/characters`}>{p.campaignName ?? p.worldName}: characters</Link></p>
      <h2>{character ? character.fields.name : "New character"}</h2>
      {p.scope.runId && character && (
        <p className="muted">{character.origin === "run" ? "Made in this run." : character.origin === "changed-here" ? "Changed in this run; the campaign's is unchanged." : "As the campaign has it. Changes here are this run's only."}</p>
      )}
      {!character && !start ? (
        creatures.length ? (
          <form className="flex flex-wrap items-end gap-3" method="get">
            <label className="flex flex-col gap-1 text-small text-fg-secondary">Start from a creature
              <select name="from" className="input" defaultValue={creatures[0]!.id}>
                {creatures.map((c) => <option key={c.id} value={c.id}>{c.fields.name}</option>)}
              </select>
            </label>
            <button className={buttonClasses("primary")}>Start</button>
            <p className="muted w-full">The new character is filled in with the creature&apos;s values; after that, every value is the character&apos;s own.</p>
          </form>
        ) : <p className="muted">Add a creature to the <Link href={`${p.base}/creatures`}>Bestiary</Link> first: a character starts from one.</p>
      ) : (
        <CreatureEditor key={character?.id ?? `new-${start!.id}`} scope={p.scope} base={p.base} url={liveUrl()} initial={null} images={images} items={items} effects={effects} actions={actions}
          character={{ initial: character, from: character ? { id: character.fields.creature, name: character.creatureName } : { id: start!.id, name: start!.fields.name, fields: start!.fields }, ranks, professions }} />
      )}
      {character && <DiscoveriesHere p={p} kind="character" id={character.id} />}
      {character && p.scope.runId && <LearnedInRun p={p} id={character.id} />}
    </section>
  );
}
