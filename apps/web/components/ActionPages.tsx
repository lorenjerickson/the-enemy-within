import Link from "next/link";
import { Icon } from "@wanderlust/ui";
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
    <section className="flex flex-col gap-4">
      <Link href={`${p.base}/actions`} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> All actions</Link>
      <h2 className="m-0 text-title text-fg">{action ? action.fields.name : "New action"}</h2>
      <ActionInterview key={action?.id ?? "new"} scope={p.scope} base={p.base} initial={action} effects={effects} />
    </section>
  );
}
