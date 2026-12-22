import { api, must } from "../../../../../../../lib/api";
import { RuleExamples } from "../../../../../../../components/V2Rule";

/** V2 (frame 5): a rule's examples, run now, the failing ones first. */
export default async function Examples({ params }: { params: Promise<{ s: string; r: string }> }) {
  const { s, r } = await params;
  const view = await must(await (await api()).designer.rule(s, decodeURIComponent(r)));
  return <RuleExamples systemId={s} view={view} />;
}
