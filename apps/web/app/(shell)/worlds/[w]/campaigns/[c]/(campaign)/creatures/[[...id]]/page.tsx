import { CreaturePage, CreaturesPage } from "../../../../../../../../../components/CreaturePages";
import { place } from "../../../../../../../../../lib/scope";

/** A campaign's creatures (F2d): the list, `new`, or one creature. */
export default async function CampaignCreatures({ params }: { params: Promise<{ w: string; c: string; id?: string[] }> }) {
  const { w, c, id } = await params;
  const p = await place(w, c);
  if (!id?.length) return <CreaturesPage p={p} />;
  return <CreaturePage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
