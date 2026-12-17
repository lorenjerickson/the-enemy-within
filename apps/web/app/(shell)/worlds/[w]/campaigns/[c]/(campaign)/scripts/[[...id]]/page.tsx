import { ScriptPage, ScriptsPage } from "../../../../../../../../../components/ScriptPages";
import { place } from "../../../../../../../../../lib/scope";

/** A campaign's scripts library (F2f): the list, `new`, or one script. */
export default async function CampaignScripts({ params, searchParams }: { params: Promise<{ w: string; c: string; id?: string[] }>; searchParams: Promise<{ q?: string }> }) {
  const { w, c, id } = await params;
  const p = await place(w, c);
  if (!id?.length) return <ScriptsPage p={p} q={(await searchParams).q} />;
  return <ScriptPage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
