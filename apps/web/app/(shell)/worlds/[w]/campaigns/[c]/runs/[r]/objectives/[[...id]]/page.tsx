import { ObjectivesPage, ObjectivePage } from "../../../../../../../../../../components/ObjectivePages";
import { place } from "../../../../../../../../../../lib/scope";

/** A run's objectives (F5b): the list, `new`, or one objective. */
export default async function RunObjectives({ params, searchParams }: { params: Promise<{ w: string; c: string; r: string; id?: string[] }>; searchParams: Promise<{ q?: string }> }) {
  const { w, c, r, id } = await params;
  const p = await place(w, c, r);
  if (!id?.length) return <ObjectivesPage p={p} q={(await searchParams).q} />;
  return <ObjectivePage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
