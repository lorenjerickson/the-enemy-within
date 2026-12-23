import { CharacterPage, CharactersPage } from "../../../../../../../../../../components/CharacterPages";
import { place } from "../../../../../../../../../../lib/scope";

/** A run's characters (F3d1): the campaign's as the run sees them, and those made in the run; `new`, or one. */
export default async function RunCharacters({ params, searchParams }: { params: Promise<{ w: string; c: string; r: string; id?: string[] }>; searchParams: Promise<{ from?: string }> }) {
  const { w, c, r, id } = await params;
  const p = await place(w, c, r);
  if (!id?.length) return <CharactersPage p={p} />;
  return <CharacterPage p={p} id={id[0] === "new" ? null : id[0]!} from={(await searchParams).from ?? null} />;
}
