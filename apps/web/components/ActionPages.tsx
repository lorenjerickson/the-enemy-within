import Link from "next/link";
import { notFound } from "next/navigation";
import { must } from "../lib/api";
import { draftsAt, liveUrl, type Place } from "../lib/scope";
import { ActionInterview } from "./ActionInterview";
import { LiveRefresh } from "./LiveRefresh";
import { TitleLibrary } from "./TitleLibrary";

/** A world's or a campaign's actions (F2b), as cards: name and what it does, as a player reads it; the card opens it. */
export async function ActionsPage({ p, q }: { p: Place; q?: string }) {
  const list = await must(await (await draftsAt(p.scope)).actions.list());
  return (
    <>
      <TitleLibrary entries={list.map((x) => ({ id: x.id, name: x.fields.name, description: x.card, origin: x.origin }))} base={p.base} path="actions" noun="action" plural="actions" glyph="branch" q={q} campaign={!!p.campaignName}
        empty="Actions are what characters and creatures can do on their turn: an attack, a spell, a skill." />
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </>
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
