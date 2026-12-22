import { api, must } from "../../../../../../lib/api";
import { RuleEditor } from "../../../../../../components/V2Rule";

/** V2 (frame 4): a rule I wrote, in plain words, with its script view and what its examples say. */
export default async function Rule({ params, searchParams }: { params: Promise<{ s: string; r: string }>; searchParams: Promise<{ saved?: string }> }) {
  const { s, r } = await params;
  const { saved } = await searchParams;
  const view = await must(await (await api()).designer.rule(s, decodeURIComponent(r)));
  return <RuleEditor key={view.system.revision} systemId={s} view={view} justSaved={saved === "1"} start={{ system: view.system, when: view.sentence.when, who: view.sentence.who, scope: view.scope, phrase: view.phrase }} />;
}
