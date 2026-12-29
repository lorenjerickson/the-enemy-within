import { ActionPage, ActionsPage } from "../../../../../../../components/ActionPages";
import { centuryPlace } from "../../../../../../../lib/scope";

/** A world's actions (F2b): the list, `new`, or one action. */
export default async function WorldActions({ params, searchParams }: { params: Promise<{ w: string; id?: string[] }>; searchParams: Promise<{ q?: string }> }) {
  const { w, id } = await params;
  const p = await centuryPlace(w);
  if (!id?.length) return <ActionsPage p={p} q={(await searchParams).q} />;
  return <ActionPage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
