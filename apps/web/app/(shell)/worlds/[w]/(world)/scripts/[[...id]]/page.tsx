import { ScriptPage, ScriptsPage } from "../../../../../../../components/ScriptPages";
import { centuryPlace } from "../../../../../../../lib/scope";

/** A world's scripts library (F2f): the list, `new`, or one script. */
export default async function WorldScripts({ params, searchParams }: { params: Promise<{ w: string; id?: string[] }>; searchParams: Promise<{ q?: string }> }) {
  const { w, id } = await params;
  const p = await centuryPlace(w);
  if (!id?.length) return <ScriptsPage p={p} q={(await searchParams).q} />;
  return <ScriptPage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
