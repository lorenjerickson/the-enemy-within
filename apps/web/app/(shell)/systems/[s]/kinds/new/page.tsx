import { api, must } from "../../../../../../lib/api";
import { AddKindForm } from "../../../../../../components/V3Kind";

/** V3 (frame 8): Add a kind, from the kinds list. */
export default async function NewKind({ params }: { params: Promise<{ s: string }> }) {
  const { s } = await params;
  return <AddKindForm system={await must(await (await api()).designer.system(s))} />;
}
