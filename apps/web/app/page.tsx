import Link from "next/link";
import { api, must } from "../lib/api";
import { ActionForm } from "../components/ActionForm";
import { createWorld, setName } from "./actions";
import { STATUS } from "../lib/runWords";

const ROLE_LABEL: Record<string, string> = { admin: "Admin", gm: "GM", player: "Player", spectator: "Spectator" };

/** Home (G2; wording reviewed with the G2 list): who you are, your roles, your worlds. */
export default async function Home() {
  const client = await api();
  const me = await must(await client.me());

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
  const worlds = await Promise.all(me.worlds.map(async (w) => ({ ...w, campaigns: await must(await client.campaigns(w.id)) })));
  return (
    <main>
      <header className="bar">
        <div>
          <p>Signed in as {me.name} ({me.email})</p>
          <p className="chips">{me.roles.map((r) => <span key={r} className="chip">{ROLE_LABEL[r] ?? r}</span>)}</p>
        </div>
        <nav>
          {manages && <Link href="/invite">Invite a player</Link>}
          {manages && <Link href="/users">Users</Link>}
          <a href="/auth/logout">Sign out</a>
        </nav>
      </header>

      {isGm && (
        <section>
          <h2>Your worlds</h2>
          {worlds.length === 0 && <p className="muted">No worlds yet.</p>}
          <ul className="worlds">
            {worlds.map((w) => (
              <li key={w.id}>
                <Link href={`/worlds/${w.id}/items`}><strong>{w.name}</strong></Link>
                {w.campaigns.length > 0 && <ul>{w.campaigns.map((c) => <li key={c.id}><Link href={`/worlds/${w.id}/campaigns/${c.id}/items`}>{c.name}</Link></li>)}</ul>}
              </li>
            ))}
          </ul>
          <ActionForm action={createWorld} className="inline">
            <input name="name" placeholder="World name" aria-label="World name" required maxLength={120} />
            <button type="submit">New world</button>
          </ActionForm>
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
