import { ActionPage, ActionsPage } from "../../../../../../../../../components/ActionPages";
import { place } from "../../../../../../../../../lib/scope";

/** A campaign's actions (F2b): the list, `new`, or one action. */
export default async function CampaignActions({ params, searchParams }: { params: Promise<{ w: string; c: string; id?: string[] }>; searchParams: Promise<{ q?: string }> }) {
  const { w, c, id } = await params;
  const p = await place(w, c);
  if (!id?.length) return <ActionsPage p={p} q={(await searchParams).q} />;
  return <ActionPage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
