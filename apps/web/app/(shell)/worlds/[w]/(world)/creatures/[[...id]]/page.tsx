import { CreaturePage, CreaturesPage } from "../../../../../../../components/CreaturePages";
import { centuryPlace } from "../../../../../../../lib/scope";

/** A world's creatures (F2d): the list, `new`, or one creature. */
export default async function WorldCreatures({ params, searchParams }: { params: Promise<{ w: string; id?: string[] }>; searchParams: Promise<{ q?: string; type?: string }> }) {
  const { w, id } = await params;
  const p = await centuryPlace(w);
  if (!id?.length) return <CreaturesPage p={p} query={await searchParams} />;
  return <CreaturePage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
