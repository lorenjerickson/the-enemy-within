import Link from "next/link";
import { Chip, Icon, Section, buttonClasses } from "@wanderlust/ui";
import { notFound } from "next/navigation";
import type { Rank } from "@wanderlust/contracts";
import { chainOrder } from "@wanderlust/engine/rankCard";
import { must } from "../lib/api";
import { draftsAt, liveUrl, type Place } from "../lib/scope";
import { LiveRefresh } from "./LiveRefresh";
import { TitleLibrary } from "./TitleLibrary";
import { ProfessionEditor } from "./ProfessionEditor";
import { RankEditor } from "./RankEditor";

/** A world's or a campaign's professions (F2e), as cards: name, its ranks in order, and its description. */
export async function ProfessionsPage({ p, q }: { p: Place; q?: string }) {
  const list = await must(await (await draftsAt(p.scope)).professions.list());
  return (
    <>
      <TitleLibrary entries={list.map((x) => ({ id: x.id, name: x.fields.name, description: x.card || x.fields.description, origin: x.origin }))} base={p.base} path="professions" noun="profession" plural="professions" glyph="user" q={q} campaign={!!p.campaignName}
        empty="A profession is a calling a character follows, rank by rank." />
      <LiveRefresh url={liveUrl()} scope={p.scope} />
    </>
  );
}

/** The chain: each rank under the rank it comes after (its first), naming any other rank it's also reached from. */
function Chain({ p, ranks, under }: { p: Place; ranks: Rank[]; under: string | null }) {
  const here = ranks.filter((r) => (r.fields.follows.find((f) => ranks.some((x) => x.id === f)) ?? null) === under);
  if (!here.length) return null;
  const name = (id: string) => ranks.find((r) => r.id === id)?.fields.name;
  return (
    <ul className={under ? "m-0 flex list-none flex-col gap-2 border-l border-line-subtle py-0 pl-4 pr-0" : "m-0 flex list-none flex-col gap-2 p-0"}>
      {here.map((r) => {
        const also = r.fields.follows.slice(1).map(name).filter(Boolean);
        return (
          <li key={r.id} className="flex flex-col gap-2">
            <div className="flex flex-col gap-1 rounded-[8px] border border-line-subtle bg-surface-1 p-3">
              <span className="flex flex-wrap items-center gap-2">
                <Link href={`${p.base}/professions/ranks/${r.id}`} className="text-label text-fg no-underline hover:text-amber">{r.fields.name}</Link>
                {p.campaignName && r.origin === "changed-here" && <Chip tone="amber">Changed here</Chip>}
                {p.campaignName && r.origin === "campaign" && <Chip tone="teal">This campaign&apos;s</Chip>}
              </span>
              <span className="text-small text-fg-secondary">{r.card}{also.length > 0 && ` Also after ${also.join(", ")}.`}</span>
              <Link className="inline-flex items-center gap-1 self-start text-small text-fg-muted no-underline hover:text-fg" href={`${p.base}/professions/ranks/new?profession=${r.fields.profession}&after=${r.id}`}><Icon name="plus" /> Add next rank</Link>
            </div>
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
    <section className="flex flex-col gap-4">
      <Link href={`${p.base}/professions`} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> All professions</Link>
      <h2 className="m-0 text-title text-fg">{profession ? profession.fields.name : "New profession"}</h2>
      <ProfessionEditor key={profession?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={profession} ranks={ranks.map((r) => r.fields.name)} />
      {profession && (
        <Section title="Ranks" action={<Link className={buttonClasses("secondary")} href={`${p.base}/professions/ranks/new?profession=${profession.id}`}>Add a starting rank</Link>}>
          <Chain p={p} ranks={ranks} under={null} />
        </Section>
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
    <section className="flex flex-col gap-4">
      <Link href={`${p.base}/professions/${profession.id}`} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> {profession.fields.name}</Link>
      <h2 className="m-0 text-title text-fg">{rank ? rank.fields.name : "New rank"}</h2>
      <RankEditor key={rank?.id ?? "new"} scope={p.scope} base={p.base} url={liveUrl()} initial={rank ?? null}
        start={{ profession: profession.id, follows: after ? [after] : [] }}
        professions={professions} ranks={ranks} items={items} effects={effects} actions={actions} />
    </section>
  );
}
