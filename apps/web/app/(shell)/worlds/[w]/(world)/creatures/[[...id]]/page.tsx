import { CreaturePage, CreaturesPage } from "../../../../../../../components/CreaturePages";
import { place } from "../../../../../../../lib/scope";

/** A world's creatures (F2d): the list, `new`, or one creature. */
export default async function WorldCreatures({ params }: { params: Promise<{ w: string; id?: string[] }> }) {
  const { w, id } = await params;
  const p = await place(w);
  if (!id?.length) return <CreaturesPage p={p} />;
  return <CreaturePage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
