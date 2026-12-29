import { ProfessionPage, ProfessionsPage, RankPage } from "../../../../../../../components/ProfessionPages";
import { centuryPlace } from "../../../../../../../lib/scope";

/** A world's professions (F2e): the list, `new`, one profession, or `ranks/<id>` (`ranks/new?profession=…&after=…`). */
export default async function WorldProfessions({ params, searchParams }: {
  params: Promise<{ w: string; id?: string[] }>; searchParams: Promise<{ profession?: string; after?: string; q?: string }>;
}) {
  const [{ w, id }, q] = await Promise.all([params, searchParams]);
  const p = await centuryPlace(w);
  if (!id?.length) return <ProfessionsPage p={p} q={q.q} />;
  if (id[0] === "ranks" && id[1]) return <RankPage p={p} id={id[1] === "new" ? null : id[1]} profession={q.profession} after={q.after} />;
  return <ProfessionPage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
