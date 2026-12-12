import Link from "next/link";
import { notFound } from "next/navigation";
import { must } from "../lib/api";
import { draftsAt, liveUrl, type Place } from "../lib/scope";
import { ActionInterview } from "./ActionInterview";
import { LiveRefresh } from "./LiveRefresh";

/** A world's or a campaign's actions (F2b), as cards: name and what it does, as a player reads it; the card opens it. */
export async function ActionsPage({ p }: { p: Place }) {
  const actions = await must(await (await draftsAt(p.scope)).actions.list());
  return (
    <section>
      <p className="actions"><Link className="button" href={`${p.base}/actions/new`}>Add action</Link></p>
      {actions.length ? (
        <ul className="cards">
          {actions.map((a) => (
            <li key={a.id}>
              <Link href={`${p.base}/actions/${a.id}`} className="card">
                <span className="card-body">
                  <strong>{a.fields.name}</strong>
                  <span className="clamp">{a.card}</span>
                  {p.campaignName && a.origin === "changed-here" && <span className="mark">Changed in this campaign</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="muted">No actions yet.</p>}
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}

/** One action's page, or a new one's (id null): the interview, with the scope's effects to pick from. */
export async function ActionPage({ p, id }: { p: Place; id: string | null }) {
  const drafts = await draftsAt(p.scope);
  const effects = await must(await drafts.effects.list());
  let action = null;
  if (id) {
    const r = await drafts.actions.get(id);
    if (!r.ok && r.error.error === "not-found") notFound();
    action = await must(r);
  }
  return (
    <section>
      <p className="crumbs"><Link href={`${p.base}/actions`}>{p.campaignName ? `${p.campaignName}: actions` : "Actions"}</Link></p>
      <h2>{action ? action.fields.name : "New action"}</h2>
      <ActionInterview key={action?.id ?? "new"} scope={p.scope} base={p.base} initial={action} effects={effects} />
    </section>
  );
}
