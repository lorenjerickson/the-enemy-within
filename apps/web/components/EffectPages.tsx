import Link from "next/link";
import { Icon } from "@wanderlust/ui";
import { notFound } from "next/navigation";
import { must } from "../lib/api";
import { draftsAt, liveUrl, type Place } from "../lib/scope";
import { EffectEditor } from "./EffectEditor";
import { LiveRefresh } from "./LiveRefresh";
import { TitleLibrary } from "./TitleLibrary";

/**
 * A world's or a campaign's effects (F2a), as cards: name and rules as sentences; the card opens it. A world's first
 * look gives it the starter library (the common conditions, ordinary effects to change, copy or delete).
 */
export async function EffectsPage({ p, q }: { p: Place; q?: string }) {
  const list = await must(await (await draftsAt(p.scope)).effects.list());
  return (
    <>
      <TitleLibrary entries={list.map((x) => ({ id: x.id, name: x.fields.name, description: x.sentences.join(" ") || "No rules yet.", origin: x.origin }))} base={p.base} path="effects" noun="effect" plural="effects" glyph="zap" q={q} campaign={!!p.campaignName}
        empty="Effects change what a character or creature can do: a bonus, a penalty, a condition. Items, actions and creatures copy them." />
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </>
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
    <section className="flex flex-col gap-4">
      <Link href={`${p.base}/effects`} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> All effects</Link>
      <h2 className="m-0 text-title text-fg">{effect ? effect.fields.name : "New effect"}</h2>
      <EffectEditor key={effect?.id ?? "new"} scope={p.scope} base={p.base} initial={effect} effects={all.map((e) => e.fields.name)} />
    </section>
  );
}
