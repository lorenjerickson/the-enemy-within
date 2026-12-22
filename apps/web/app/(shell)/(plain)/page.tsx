import Link from "next/link";
import { homeLine, lobbyHref } from "../../../lib/sessionWords";
import { api, must } from "../../../lib/api";
import { ActionForm } from "../../../components/ActionForm";
import { createWorld, setName } from "../../actions";
import { STATUS, pinWords } from "../../../lib/runWords";
import { buttonClasses } from "@wanderlust/ui";
import { Guide } from "../../../components/Guide";
import { SPINE_TITLE, spineSteps } from "../../../lib/guide";

const ROLE_LABEL: Record<string, string> = { admin: "Admin", gm: "GM", player: "Player", spectator: "Spectator" };

/** Home (G2; F1's dashboard): who you are, your roles, your worlds with their campaigns and runs, the last opened first. */
export default async function Home() {
  const client = await api();
  const me = await must(await client.me());
  const mine = await client.myCampaigns(); // F3c1: campaigns they're invited to or have joined

  if (!me.name) {
    return (
      <main className="narrow">
        <h1>What should we call you?</h1>
        <ActionForm action={setName}>
          <label>Your name <input name="name" autoFocus required maxLength={80} /></label>
          <button type="submit">Save</button>
        </ActionForm>
      </main>
    );
  }

  const isGm = me.roles.includes("gm"), manages = isGm || me.roles.includes("admin");
  // F6P1 (the old home page): each session open or under way for one of the player's characters, with Join.
  const sessions = me.roles.includes("player") ? await client.mySessions().then((r) => (r.ok ? r.value.sessions : [])).catch(() => []) : [];
  const dashboard = isGm ? await must(await client.dashboard()) : null;
  // W1 (Figma page 1, frame 0): a GM with no world yet, and nothing to play or watch, starts here.
  if (dashboard && dashboard.worlds.length === 0 && sessions.length === 0 && !(mine.ok && mine.value.campaigns.length) && me.watching.length === 0) {
    return <FirstRun name={me.name} />;
  }
  return (
    <main>
      <header className="bar">
        <div>
          <p>Signed in as {me.name} ({me.email})</p>
          <p className="chips">{me.roles.map((r) => <span key={r} className="chip">{ROLE_LABEL[r] ?? r}</span>)}</p>
        </div>
      </header>

      {isGm && dashboard && (
        <section className="dashboard">
          <h2>Your worlds</h2>
          {dashboard.worlds.length === 0 && <p className="muted">No worlds yet.</p>}
          {dashboard.worlds.map((w) => (
            <article key={w.id} className="world-block">
              <h3>
                <Link href={`/worlds/${w.id}`}>{w.name}</Link>
                {w.lastOpened && <span className="chip">Last opened</span>}
              </h3>
              {w.campaigns.length === 0 ? <p className="muted">No campaigns yet.</p> : (
                <ul className="cards">
                  {w.campaigns.map((c) => (
                    <li key={c.id} className="card campaign">
                      <span className="card-body">
                        <span>
                          <Link href={`/worlds/${w.id}/campaigns/${c.id}/items`}><strong>{c.name}</strong></Link>
                          {c.lastOpened && <span className="chip">Last opened</span>}
                        </span>
                        {c.runs.length === 0 ? <span className="muted">No runs yet.</span> : (
                          <ul className="plain runs">
                            {c.runs.map((r) => (
                              <li key={r.id}>
                                <Link href={`/play/${w.id}/${c.id}/${r.id}`}>{r.name}</Link>
                                {r.lastOpened && <span className="chip">Last opened</span>}
                                <br /><span className="muted">{STATUS[r.status]} · {pinWords(r.pinnedVersion, r.latestVersion)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
          <ActionForm action={createWorld} className="inline">
            <input name="name" placeholder="World name" aria-label="World name" required maxLength={120} />
            <button type="submit">New world</button>
          </ActionForm>
        </section>
      )}

      {mine.ok && mine.value.campaigns.length > 0 && (
        <section>
          <h2>Campaigns you play in</h2>
          {sessions.map((s) => (
            <p key={s.runId} className="note row" role="status">
              <span>{homeLine(s)}</span> <Link href={lobbyHref(s)} className="button small">Join</Link>
            </p>
          ))}
          <p><Link href="/tavern">Your characters are in the Tavern</Link></p>
          <ul className="worlds">
            {mine.value.campaigns.map((m) => (
              <li key={m.campaignId}>
                <Link href={`/join/${m.campaignId}`}><strong>{m.campaignName}</strong></Link>{" "}
                <span className="muted">in {m.worldName}{m.gmName ? `, run by ${m.gmName}` : ""} · {m.status === "joined" ? "Joined" : "Invited: join it"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {me.watching.length > 0 && (
        <section>
          <h2>Runs you can watch</h2>
          <ul className="worlds">
            {me.watching.map((r) => (
              <li key={r.runId}>
                <Link href={`/play/${r.worldId}/${r.campaignId}/${r.runId}`}><strong>{r.runName}</strong></Link>{" "}
                <span className="muted">in {r.worldName} · {r.status === "in-session" ? `Session ${r.session} in progress` : STATUS[r.status]}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <details className="rename">
        <summary>Change your name</summary>
        <ActionForm action={setName} className="inline">
          <input name="name" defaultValue={me.name} aria-label="Your name" required maxLength={80} />
          <button type="submit">Save</button>
        </ActionForm>
      </details>
    </main>
  );
}

/** W1: Home · first run: a welcome, one line on what a world is, and "Create a world"; the spine guide on the right. */
function FirstRun({ name }: { name: string }) {
  const create = <Link href="/worlds/new" className={buttonClasses("primary")}>Create a world</Link>;
  return (
    <div className="flex h-full min-h-0">
      <main className="flex min-w-0 flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="m-0 text-display text-fg">Welcome, {name.split(" ")[0]}</h1>
        <p className="m-0 text-body text-fg-secondary">You run games here. Everything starts with a world: the place your campaigns happen.</p>
        {create}
      </main>
      <Guide title={SPINE_TITLE} steps={spineSteps(null)} action={<Link href="/worlds/new" className={buttonClasses("primary")}>Start</Link>} />
    </div>
  );
}
