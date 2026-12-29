import { CharacterPage, CharactersPage } from "../../../../../../../components/CharacterPages";
import { centuryPlace } from "../../../../../../../lib/scope";

/** A world's characters (C1a): the list, `new`, or one character. Every campaign on the world can use them. */
export default async function WorldCharacters({ params, searchParams }: { params: Promise<{ w: string; id?: string[] }>; searchParams: Promise<{ from?: string }> }) {
  const { w, id } = await params;
  const p = await centuryPlace(w);
  if (!id?.length) return <CharactersPage p={p} />;
  return <CharacterPage p={p} id={id[0] === "new" ? null : id[0]!} from={(await searchParams).from ?? null} />;
}
