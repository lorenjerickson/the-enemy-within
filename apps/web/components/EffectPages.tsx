import Link from "next/link";
import { notFound } from "next/navigation";
import { must } from "../lib/api";
import { draftsAt, liveUrl, type Place } from "../lib/scope";
import { EffectEditor } from "./EffectEditor";
import { LiveRefresh } from "./LiveRefresh";

/**
 * A world's or a campaign's effects (F2a), as cards: name and rules as sentences; the card opens it. A world's first
 * look gives it the starter library (the common conditions, ordinary effects to change, copy or delete).
 */
export async function EffectsPage({ p }: { p: Place }) {
  const effects = await must(await (await draftsAt(p.scope)).effects.list());
  return (
    <section>
      <p className="actions"><Link className="button" href={`${p.base}/effects/new`}>Add effect</Link></p>
      {effects.length ? (
        <ul className="cards">
          {effects.map((e) => (
            <li key={e.id}>
              <Link href={`${p.base}/effects/${e.id}`} className="card">
                <span className="card-body">
                  <strong>{e.fields.name}</strong>
                  {e.sentences.length ? <span className="clamp">{e.sentences.join(" ")}</span> : <span className="muted">No rules yet.</span>}
                  {p.campaignName && e.origin === "changed-here" && <span className="mark">Changed in this campaign</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="muted">No effects yet.</p>}
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}

/** One effect's page, or a new one's (id null). */
export async function EffectPage({ p, id }: { p: Place; id: string | null }) {
  const drafts = await draftsAt(p.scope);
  const all = await must(await drafts.effects.list());
  let effect = null;
  if (id) {
    const r = await drafts.effects.get(id);
    if (!r.ok && r.error.error === "not-found") notFound();
    effect = await must(r);
  }
  return (
    <section>
      <p className="crumbs"><Link href={`${p.base}/effects`}>{p.campaignName ? `${p.campaignName}: effects` : "Effects"}</Link></p>
      <h2>{effect ? effect.fields.name : "New effect"}</h2>
      <EffectEditor key={effect?.id ?? "new"} scope={p.scope} base={p.base} initial={effect} effects={all.map((e) => e.fields.name)} />
    </section>
  );
}
