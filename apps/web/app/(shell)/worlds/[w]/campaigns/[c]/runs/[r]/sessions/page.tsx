import Link from "next/link";
import { notFound } from "next/navigation";
import { formatGameTime } from "@wanderlust/engine/calendar";
import { api, must } from "../../../../../../../../../lib/api";
import { SessionSummary } from "../../../../../../../../../components/SessionSummary";
import { StartSession } from "../../../../../../../../../components/SessionButtons";
import { sessionHref } from "../../../../../../../../../lib/runLinks";
import { formatDate } from "../../../../../../../../../lib/sessionWords";
import { RunControls } from "../../../../../../../../../components/RunControls";

/**
 * F6P3, as the old app's Sessions page: the run's sessions, the latest first, with "Start new session"; the running or
 * open one links to its page, earlier ones open to their summaries (and to their page). The GM's only.
 */
export default async function Sessions({ params }: { params: Promise<{ w: string; c: string; r: string }> }) {
  const { w, c, r } = await params;
  const runApi = (await api()).world(w).campaign(c).run(r);
  const got = await runApi.view();
  if (!got.ok || got.value.viewer !== "gm") notFound();
  const view = got.value;
  const { sessions } = await must(await runApi.sessions());
  const run = { worldId: w, campaignId: c, runId: r };
  return (
    <section className="sessions">
      <p className="crumbs"><Link href={`/worlds/${w}/campaigns/${c}/runs`}>Runs</Link> › <Link href={`/play/${w}/${c}/${r}`}>{view.name}</Link></p>
      <div className="row">
        <h2>Sessions</h2>
        <span className="spacer" />
        <StartSession run={run} state={view.state} />
      </div>
      {!sessions.length ? <p className="muted">No sessions yet.</p> : (
        <ul className="plain session-list">
          {sessions.map((s) => {
            const heading = (
              <>
                <strong>Session {s.session}</strong>
                <span className="muted">{formatDate(s.startedAt)}</span>
                <span className="spacer" />
                <span className="muted small">began at {formatGameTime(s.gameTime / 60)}</span>
              </>
            );
            return (
              <li key={s.session} className="session-card">
                {s.endedAt ? (
                  <details>
                    <summary className="row">{heading}</summary>
                    <SessionSummary session={s} />
                    <Link href={sessionHref(run, s.session)} className="small">Open session</Link>
                  </details>
                ) : (
                  <Link href={sessionHref(run, s.session)} className="row">
                    {heading}
                    <span className={`chip ${s.beganAt ? "chip-teal" : "chip-amber"}`}>{s.beganAt ? "in progress" : "lobby"}</span>
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {/* F6P4: with no session open or running, the GM's run controls (the clock, the log and playback, the map version, spectators) are here. */}
      {view.state.status !== "in-session" && !view.state.lobby?.open && <RunControls w={w} c={c} r={r} ended={view.state.status === "ended"} withRun />}
    </section>
  );
}
