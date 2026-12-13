import Link from "next/link";
import { notFound } from "next/navigation";
import { must } from "../lib/api";
import { draftsAt, liveUrl, type Place } from "../lib/scope";
import { LiveRefresh } from "./LiveRefresh";
import { ScriptForm } from "./ScriptForm";

/** A world's or a campaign's scripts library (F2f), as cards: name, what it does, and the scripts it runs. */
export async function ScriptsPage({ p }: { p: Place }) {
  const scripts = await must(await (await draftsAt(p.scope)).scripts.list());
  return (
    <section>
      <p className="actions"><Link className="button" href={`${p.base}/scripts/new`}>Add script</Link></p>
      {scripts.length ? (
        <ul className="cards">
          {scripts.map((x) => (
            <li key={x.id}>
              <Link href={`${p.base}/scripts/${x.id}`} className="card">
                <span className="card-body">
                  <strong>{x.fields.name}</strong>
                  {x.fields.description && <span className="clamp">{x.fields.description}</span>}
                  <span className="muted clamp">{x.card}</span>
                  {p.campaignName && x.origin === "changed-here" && <span className="mark">Changed in this campaign</span>}
                  {p.campaignName && x.origin === "campaign" && <span className="mark">This campaign&apos;s</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="muted">No scripts yet. A script written here can be run by name from any other script.</p>}
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </section>
  );
}

/** One script's page, or a new one's (id null). */
export async function ScriptPage({ p, id }: { p: Place; id: string | null }) {
  const scripts = await must(await (await draftsAt(p.scope)).scripts.list());
  const script = id ? scripts.find((s) => s.id === id) : null;
  if (id && !script) notFound();
  const others = scripts.filter((s) => s.id !== id);
  const key = script?.fields.name.toLowerCase();
  const runBy = key ? others.filter((s) => s.runs.some((r) => r.toLowerCase() === key)).map((s) => s.fields.name) : [];
  return (
    <section>
      <p className="crumbs"><Link href={`${p.base}/scripts`}>{p.campaignName ? `${p.campaignName}: scripts` : "Scripts"}</Link></p>
      <h2>{script ? script.fields.name : "New script"}</h2>
      {script && <p className="muted">{script.card}{runBy.length > 0 && ` Run by: ${runBy.join(", ")}.`}</p>}
      <ScriptForm key={script?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={script ?? null}
        library={others.map((s) => ({ name: s.fields.name, description: s.fields.description }))} runBy={runBy} />
    </section>
  );
}
