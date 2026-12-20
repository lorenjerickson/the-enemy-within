import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { api, must } from "../../../../../../../../../../lib/api";
import { SessionSummary } from "../../../../../../../../../../components/SessionSummary";
import { SessionLobby } from "../../../../../../../../../../components/SessionButtons";
import { RunControls } from "../../../../../../../../../../components/RunControls";
import { formatDay } from "../../../../../../../../../../lib/sessionWords";

/**
 * F6P3, as the old app's session page: "Sessions / Session N", the day it started and a lobby or ended badge. In the
 * lobby, Begin session and every player's attendance; a running session is played on the play screen, so its page
 * goes there; an ended one shows its summary. (The old page's calendar, triggers and script console come with F6d and
 * the triggers item.)
 */
export default async function Session({ params }: { params: Promise<{ w: string; c: string; r: string; n: string }> }) {
  const { w, c, r, n } = await params;
  const runApi = (await api()).world(w).campaign(c).run(r);
  const got = await runApi.view();
  if (!got.ok || got.value.viewer !== "gm") notFound();
  const session = (await must(await runApi.sessions())).sessions.find((s) => s.session === Number(n));
  if (!session) notFound();
  const lobby = !session.beganAt && !session.endedAt;
  if (session.beganAt && !session.endedAt) redirect(`/play/${w}/${c}/${r}`);
  const party = lobby ? await must(await runApi.party()) : null;
  return (
    <section className="session-page">
      <div className="row">
        <Link href={`/worlds/${w}/campaigns/${c}/runs/${r}/sessions`} className="muted small">Sessions</Link>
        <span className="muted">/</span>
        <h2>Session {session.session}</h2>
        <span className="muted small">{formatDay(session.startedAt)}</span>
        {lobby && <span className="chip chip-amber">lobby</span>}
        {session.endedAt && <span className="chip">ended</span>}
      </div>
      {session.endedAt && (
        <div className="session-card narrow">
          <h3>Summary</h3>
          <SessionSummary session={session} />
        </div>
      )}
      {lobby && party && <SessionLobby run={{ worldId: w, campaignId: c, runId: r }} first={party} />}
      {/* F6P4 (b): before play, the GM's run controls are here. */}
      {lobby && <RunControls w={w} c={c} r={r} ended={false} withRun />}
    </section>
  );
}
