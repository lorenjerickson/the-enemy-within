import Link from "next/link";
import { notFound } from "next/navigation";
import type { Rank } from "@wanderlust/contracts";
import { chainOrder } from "@wanderlust/engine/rankCard";
import { must } from "../lib/api";
import { draftsAt, liveUrl, type Place } from "../lib/scope";
import { LiveRefresh } from "./LiveRefresh";
import { ProfessionEditor } from "./ProfessionEditor";
import { RankEditor } from "./RankEditor";

/** A world's or a campaign's professions (F2e), as cards: name, its ranks in order, and its description. */
export async function ProfessionsPage({ p }: { p: Place }) {
  const professions = await must(await (await draftsAt(p.scope)).professions.list());
  return (
    <section>
      <p className="actions"><Link className="button" href={`${p.base}/professions/new`}>Add profession</Link></p>
      {professions.length ? (
        <ul className="cards">
          {professions.map((x) => (
            <li key={x.id}>
              <Link href={`${p.base}/professions/${x.id}`} className="card">
                <span className="card-body">
                  <strong>{x.fields.name}</strong>
                  <span className="clamp">{x.card}</span>
                  {x.fields.description && <span className="muted clamp">{x.fields.description}</span>}
                  {p.campaignName && x.origin === "changed-here" && <span className="mark">Changed in this campaign</span>}
                  {p.campaignName && x.origin === "campaign" && <span className="mark">This campaign&apos;s</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="muted">No professions yet.</p>}
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}

/** The chain: each rank under the rank it comes after (its first), naming any other rank it's also reached from. */
function Chain({ p, ranks, under }: { p: Place; ranks: Rank[]; under: string | null }) {
  const here = ranks.filter((r) => (r.fields.follows.find((f) => ranks.some((x) => x.id === f)) ?? null) === under);
  if (!here.length) return null;
  const name = (id: string) => ranks.find((r) => r.id === id)?.fields.name;
  return (
    <ul className="chain-tree">
      {here.map((r) => {
        const also = r.fields.follows.slice(1).map(name).filter(Boolean);
        return (
          <li key={r.id}>
            <p>
              <Link href={`${p.base}/professions/ranks/${r.id}`}><strong>{r.fields.name}</strong></Link>{" "}
              <span className="muted">{r.card}</span>
              {also.length > 0 && <span className="muted small"> Also after {also.join(", ")}.</span>}
              {p.campaignName && r.origin === "changed-here" && <span className="mark">Changed in this campaign</span>}
              {p.campaignName && r.origin === "campaign" && <span className="mark">This campaign&apos;s</span>}
            </p>
            <p><Link className="small" href={`${p.base}/professions/ranks/new?profession=${r.fields.profession}&after=${r.id}`}>Add next rank</Link></p>
            <Chain p={p} ranks={ranks} under={r.id} />
          </li>
        );
      })}
    </ul>
  );
}

/** One profession's page (or a new one's, id null): its name and description, and its chain of ranks. */
export async function ProfessionPage({ p, id }: { p: Place; id: string | null }) {
  const drafts = await draftsAt(p.scope);
  let profession = null;
  let ranks: Rank[] = [];
  if (id) {
    const r = await drafts.professions.get(id);
    if (!r.ok && r.error.error === "not-found") notFound();
    profession = await must(r);
    const all = await must(await drafts.ranks.list());
    ranks = chainOrder(all.filter((x) => x.fields.profession === id).map((x) => ({ ...x, follows: x.fields.follows })));
  }
  return (
    <section>
      <p className="crumbs"><Link href={`${p.base}/professions`}>{p.campaignName ? `${p.campaignName}: professions` : "Professions"}</Link></p>
      <h2>{profession ? profession.fields.name : "New profession"}</h2>
      <ProfessionEditor key={profession?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={profession} ranks={ranks.map((r) => r.fields.name)} />
      {profession && (
        <section className="ranks">
          <h3>Ranks</h3>
          <Chain p={p} ranks={ranks} under={null} />
          <p><Link className="button secondary" href={`${p.base}/professions/ranks/new?profession=${profession.id}`}>Add a starting rank</Link></p>
        </section>
      )}
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}

/** One rank's page, or a new one's (id null) in `profession`, coming after `after`. */
export async function RankPage({ p, id, profession: given, after }: { p: Place; id: string | null; profession?: string; after?: string }) {
  const drafts = await draftsAt(p.scope);
  const [professions, ranks, items, effects, actions] = await Promise.all([
    (async () => must(await drafts.professions.list()))(), (async () => must(await drafts.ranks.list()))(),
    (async () => must(await drafts.items()))(), (async () => must(await drafts.effects.list()))(), (async () => must(await drafts.actions.list()))(),
  ]);
  const rank = id ? ranks.find((r) => r.id === id) : null;
  if (id && !rank) notFound();
  const profession = professions.find((x) => x.id === (rank?.fields.profession ?? given));
  if (!profession) notFound();
  return (
    <section>
      <p className="crumbs">
        <Link href={`${p.base}/professions`}>{p.campaignName ? `${p.campaignName}: professions` : "Professions"}</Link>
        {" · "}<Link href={`${p.base}/professions/${profession.id}`}>{profession.fields.name}</Link>
      </p>
      <h2>{rank ? rank.fields.name : "New rank"}</h2>
      <RankEditor key={rank?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={rank ?? null}
        start={{ profession: profession.id, follows: after ? [after] : [] }}
        professions={professions} ranks={ranks} items={items} effects={effects} actions={actions} />
    </section>
  );
}
