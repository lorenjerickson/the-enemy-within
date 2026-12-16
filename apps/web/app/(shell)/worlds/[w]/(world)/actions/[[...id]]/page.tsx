import { ActionPage, ActionsPage } from "../../../../../../../components/ActionPages";
import { place } from "../../../../../../../lib/scope";

/** A world's actions (F2b): the list, `new`, or one action. */
export default async function WorldActions({ params }: { params: Promise<{ w: string; id?: string[] }> }) {
  const { w, id } = await params;
  const p = await place(w);
  if (!id?.length) return <ActionsPage p={p} />;
  return <ActionPage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
