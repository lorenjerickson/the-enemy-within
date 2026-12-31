import Link from "next/link";
import { api, must } from "../../../lib/api";
import { ActionForm } from "../../../components/ActionForm";
import { setName } from "../../actions";
import { buttonClasses } from "@wanderlust/ui";

const ROLE_LABEL: Record<string, string> = { admin: "Admin", designer: "System designer", gm: "GM", player: "Player", spectator: "Spectator" };

/** Home (G2; F1's dashboard): who you are, your roles, and a GM's worlds with their campaigns, by name, the last opened marked. */
export default async function Home() {
  const client = await api(), me = await must(await client.me());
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

  const isGm = me.roles.includes("gm"), dashboard = isGm ? await must(await client.dashboard()) : null;
  if (dashboard?.worlds.length === 0) return <FirstRun name={me.name} />;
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
                          <Link href={`/worlds/${w.id}/campaigns/${c.id}`}><strong>{c.name}</strong></Link>
                          {c.lastOpened && <span className="chip">Last opened</span>}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
          <p><Link href="/worlds/new" className="button">New world</Link></p>
        </section>
      )}

      {!isGm && !me.roles.includes("designer") && <p>There’s nothing for you to play yet.</p>}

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

/** A GM with no world yet starts here. */
function FirstRun({ name }: { name: string }) {
  return (
    <main className="flex h-full min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="m-0 text-display text-fg">Welcome, {name.split(" ")[0]}</h1>
      <p className="m-0 text-body text-fg-secondary">You run games here. Everything starts with a world: the place your campaigns happen.</p>
      <Link href="/worlds/new" className={buttonClasses("primary")}>Create a world</Link>
    </main>
  );
}
