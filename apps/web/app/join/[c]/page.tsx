import Link from "next/link";
import { redirect } from "next/navigation";
import { api, must } from "../../../lib/api";
import { auth0 } from "../../../lib/auth0";
import { ActionForm } from "../../../components/ActionForm";
import { joinCampaign } from "../../players-actions";
import { MakeCharacter } from "../../../components/MakeCharacter";
import { BringCharacter } from "../../../components/BringCharacter";

/**
 * A campaign's Join page (F3c1): where the invitation email leads. Signed out, it sends the person to sign in and back
 * here. Invited, they join; joined, it says what comes next (making their character, F3c2).
 */
export default async function Join({ params }: { params: Promise<{ c: string }> }) {
  const { c } = await params;
  if (!(await auth0.getSession())) redirect(`/auth/login?returnTo=${encodeURIComponent(`/join/${c}`)}`);
  const client = await api();
  const { campaigns } = await must(await client.myCampaigns());
  const it = campaigns.find((x) => x.campaignId === c);
  // F3c2a: once joined, what they choose from and what they've made so far.
  const here = it?.status === "joined" ? client.world(it.worldId).campaign(c).myCharacter : null;
  const [options, mine, bringable, runs] = here
    ? await Promise.all([here.options().then(must), here.get().then(must), here.bringable().then(must), here.runs().then(must)])
    : [null, null, null, null];
  // F6a1b: how the invitation lets their character come: one of theirs, a new one, or either.
  const mode = runs?.runs.find((r) => r.invited)?.invited ?? "either";
  const canBring = mode !== "new" && !!bringable?.characters.length;
  return (
    <main className="narrow">
      <p><Link href="/">← Home</Link></p>
      {!it && (
        <>
          <h1>Join a campaign</h1>
          <p>There&apos;s no invitation to this campaign for you. If you were expecting one, check you signed in with the email address it was sent to, or ask your GM.</p>
        </>
      )}
      {it?.status === "waiting" && (
        <>
          <h1>Join {it.campaignName}</h1>
          <p>{it.gmName ?? "Your GM"} invited you to play in <strong>{it.campaignName}</strong>, a campaign in {it.worldName}.</p>
          <ActionForm action={joinCampaign.bind(null, c)}>
            <button type="submit">Join {it.campaignName}</button>
          </ActionForm>
        </>
      )}
      {it?.status === "joined" && (
        <>
          <h1>You&apos;ve joined {it.campaignName}</h1>
          <p>You&apos;re a player in <strong>{it.campaignName}</strong>, a campaign in {it.worldName} run by {it.gmName ?? "your GM"}.</p>
          {mine?.character && (
            <article className="made-character">
              <h2>{mine.character.fields.name}</h2>
              {/* C1c (frame 5b): the GM approves a character before it plays, and again after the player changes it. */}
              {!mine.approved && <p className="text-warning">Waiting for the GM to approve. If you change your character after it's approved, it waits for the GM again.</p>}
              <p>{mine.character.card}</p>
              {mine.health && <p>Health {mine.health.total} <span className="muted">(you rolled {mine.health.rolls.join(" + ")} on {mine.health.dice})</span></p>}
              {mine.character.sheet.description && <p>{mine.character.sheet.description}</p>}
              {mine.character.fields.own.background && <p><strong>Background.</strong> {mine.character.fields.own.background}</p>}
              <p><Link href={`/tavern/${c}`}>Open {mine.character.fields.name} in the Tavern</Link>: their sheet, gear and history, and what you can change.</p>
            </article>
          )}
          {!mine?.character && options && bringable && canBring && (
            <>
              <h2>Bring one of your characters</h2>
              <p className="muted">They keep their name, words and pictures. A creature or profession from another campaign stays there, so choose again where it&apos;s missing.</p>
              <BringCharacter w={it.worldId} c={c} bringable={bringable} options={options} />
            </>
          )}
          {!mine?.character && options && mine && (mode !== "existing" || !canBring) && (
            <>
              <h2>{canBring ? "Or make a new character" : "Make your character"}</h2>
              <MakeCharacter w={it.worldId} c={c} options={options} mine={mine} />
            </>
          )}
        </>
      )}
    </main>
  );
}
