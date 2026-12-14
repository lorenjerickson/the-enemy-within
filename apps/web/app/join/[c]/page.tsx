import Link from "next/link";
import { redirect } from "next/navigation";
import { api, must } from "../../../lib/api";
import { auth0 } from "../../../lib/auth0";
import { ActionForm } from "../../../components/ActionForm";
import { joinCampaign } from "../../players-actions";

/**
 * A campaign's Join page (F3c1): where the invitation email leads. Signed out, it sends the person to sign in and back
 * here. Invited, they join; joined, it says what comes next (making their character, F3c2).
 */
export default async function Join({ params }: { params: Promise<{ c: string }> }) {
  const { c } = await params;
  if (!(await auth0.getSession())) redirect(`/auth/login?returnTo=${encodeURIComponent(`/join/${c}`)}`);
  const { campaigns } = await must(await (await api()).myCampaigns());
  const it = campaigns.find((x) => x.campaignId === c);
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
          <p className="muted">Making your character comes next.</p>
        </>
      )}
    </main>
  );
}
