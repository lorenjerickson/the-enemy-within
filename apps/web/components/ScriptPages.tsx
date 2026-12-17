import Link from "next/link";
import { Icon } from "@wanderlust/ui";
import { notFound } from "next/navigation";
import { must } from "../lib/api";
import { draftsAt, liveUrl, type Place } from "../lib/scope";
import { LiveRefresh } from "./LiveRefresh";
import { TitleLibrary } from "./TitleLibrary";
import { ScriptForm } from "./ScriptForm";

/** A world's or a campaign's scripts library (F2f), as cards: name, what it does, and the scripts it runs. */
export async function ScriptsPage({ p, q }: { p: Place; q?: string }) {
  const list = await must(await (await draftsAt(p.scope)).scripts.list());
  return (
    <>
      <TitleLibrary entries={list.map((x) => ({ id: x.id, name: x.fields.name, description: x.fields.description || x.card, origin: x.origin }))} base={p.base} path="scripts" noun="script" plural="scripts" glyph="terminal" q={q} campaign={!!p.campaignName}
        empty="A script runs a rule: when something happens, what changes. A script written here can be run by name from any other script." />
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </>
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
    <section className="flex flex-col gap-4">
      <Link href={`${p.base}/scripts`} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> All scripts</Link>
      <h2 className="m-0 text-title text-fg">{script ? script.fields.name : "New script"}</h2>
      {script && <p className="muted">{script.card}{runBy.length > 0 && ` Run by: ${runBy.join(", ")}.`}</p>}
      <ScriptForm key={script?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={script ?? null}
        library={others.map((s) => ({ name: s.fields.name, description: s.fields.description }))} runBy={runBy} />
    </section>
  );
}
