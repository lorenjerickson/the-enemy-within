import { ObjectivesPage, ObjectivePage } from "../../../../../../../../../components/ObjectivePages";
import { place } from "../../../../../../../../../lib/scope";

/** A campaign's objectives (F5b): the list, `new`, or one objective. */
export default async function CampaignObjectives({ params, searchParams }: { params: Promise<{ w: string; c: string; id?: string[] }>; searchParams: Promise<{ q?: string }> }) {
  const { w, c, id } = await params;
  const p = await place(w, c);
  if (!id?.length) return <ObjectivesPage p={p} q={(await searchParams).q} />;
  return <ObjectivePage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
