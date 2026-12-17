import Link from "next/link";
import { notFound } from "next/navigation";
import type { Objective } from "@wanderlust/contracts";
import { must } from "../lib/api";
import { Icon } from "@wanderlust/ui";
import { TitleLibrary } from "./TitleLibrary";
import { draftsAt, type Place } from "../lib/scope";
import { DiscoveriesHere } from "./DiscoveryPages";
import { ObjectiveForm, ObjectiveInRun } from "./ObjectiveForm";
import { api } from "../lib/api";

/** F5b: objectives' pages for the GM, in a world, a campaign or a run: the list and one objective. */

const here = (p: Place) => (p.scope.runId ? "run" : p.scope.campaignId ? "campaign" : "world");
const mark = (p: Place, o: Objective) =>
  o.origin === here(p) ? (p.scope.campaignId ? `This ${here(p)}'s` : null) : o.origin === "world" ? "The world's" : "The campaign's";
const forWhom = (o: Objective) => (o.fields.party ? "For the whole party" : `For ${o.fields.characters.map((c) => o.names[c] ?? "Gone").join(", ")}`);

/** The objectives here, as cards: name, whom it's for, its deadline. */
export async function ObjectivesPage({ p, q }: { p: Place; q?: string }) {
  const all = await must(await (await draftsAt(p.scope)).objectives.list());
  return (
    <section className="flex flex-col gap-4">
      {p.scope.runId && <Link href={`/worlds/${p.scope.worldId}/campaigns/${p.scope.campaignId}/runs`} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> Runs</Link>}
      {p.scope.runId && <h2 className="m-0 text-title text-fg">{p.campaignName}: objectives</h2>}
      <TitleLibrary base={p.base} path="objectives" noun="objective" plural="objectives" glyph="flag" q={q} campaign={!!p.scope.campaignId}
        entries={all.map((o) => ({ id: o.id, name: o.fields.name, description: o.fields.text, mark: mark(p, o),
          meta: `${forWhom(o)}${o.fields.deadline ? `, within ${o.fields.deadline.amount} ${o.fields.deadline.unit}` : ""}` }))}
        empty="An objective is something the party, or some of its characters, are asked to do." />
    </section>
  );
}

/** One objective's page, or a new one's (id null). */
export async function ObjectivePage({ p, id }: { p: Place; id: string | null }) {
  const drafts = await draftsAt(p.scope);
  const o = id ? await drafts.objectives.get(id) : null;
  if (id && (!o || !o.ok)) notFound();
  const objective = o && o.ok ? o.value : null;
  const [discoveries, scripts, characters] = await Promise.all([
    drafts.discoveries.list().then(must), drafts.scripts.list().then(must),
    p.scope.campaignId ? drafts.characters.list().then(must) : Promise.resolve(null),
  ]);
  const inherited = objective && objective.origin !== here(p)
    ? `This is the ${objective.origin}'s objective, so it can't be changed here. Write one of this ${here(p)}'s instead.`
    : null;
  return (
    <section className="flex flex-col gap-4">
      <Link href={`${p.base}/objectives`} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> All objectives</Link>
      <h2 className="m-0 text-title text-fg">{objective ? objective.fields.name : "New objective"}</h2>
      <ObjectiveForm key={objective?.id ?? "new"} scope={p.scope} base={p.base} initial={objective} inherited={inherited}
        characters={characters && characters.map((c) => ({ id: c.id, name: c.fields.name }))}
        discoveries={discoveries.map((d) => ({ id: d.id, name: d.fields.name }))}
        scripts={scripts.map((s) => ({ id: s.id, name: s.fields.name }))} />
      {objective && p.scope.runId && <InRun p={p} id={objective.id} />}
      {objective && <DiscoveriesHere p={p} kind="objective" id={objective.id} />}
    </section>
  );
}

/** F5e1: the objective's state in the run, with Assign and Succeeded or Failed. */
async function InRun({ p, id }: { p: Place; id: string }) {
  const run = (await api()).world(p.scope.worldId).campaign(p.scope.campaignId!).run(p.scope.runId!);
  const [state, cast] = await Promise.all([run.reveals.state(id).then(must), run.characters.list().then(must)]);
  return <ObjectiveInRun scope={p.scope} objectiveId={id} state={state} cast={cast.map((c) => ({ id: c.id, name: c.fields.name }))} />;
}
