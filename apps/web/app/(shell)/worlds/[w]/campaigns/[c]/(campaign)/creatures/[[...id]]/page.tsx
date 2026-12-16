import { CreaturePage, CreaturesPage } from "../../../../../../../../../components/CreaturePages";
import { place } from "../../../../../../../../../lib/scope";

/** A campaign's creatures (F2d): the list, `new`, or one creature. */
export default async function CampaignCreatures({ params, searchParams }: { params: Promise<{ w: string; c: string; id?: string[] }>; searchParams: Promise<{ q?: string; type?: string }> }) {
  const { w, c, id } = await params;
  const p = await place(w, c);
  if (!id?.length) return <CreaturesPage p={p} query={await searchParams} />;
  return <CreaturePage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
