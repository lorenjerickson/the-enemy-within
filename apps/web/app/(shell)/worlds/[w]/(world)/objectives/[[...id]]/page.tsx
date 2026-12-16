import { ObjectivesPage, ObjectivePage } from "../../../../../../../components/ObjectivePages";
import { place } from "../../../../../../../lib/scope";

/** A world's objectives (F5b): the list, `new`, or one objective. */
export default async function WorldObjectives({ params }: { params: Promise<{ w: string; id?: string[] }> }) {
  const { w, id } = await params;
  const p = await place(w);
  if (!id?.length) return <ObjectivesPage p={p} />;
  return <ObjectivePage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
