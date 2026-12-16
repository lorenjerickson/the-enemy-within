import { CharacterPage, CharactersPage } from "../../../../../../../../../components/CharacterPages";
import { place } from "../../../../../../../../../lib/scope";

/** A campaign's characters (F3a): the list, `new`, or one character. */
export default async function CampaignCharacters({ params }: { params: Promise<{ w: string; c: string; id?: string[] }> }) {
  const { w, c, id } = await params;
  const p = await place(w, c);
  if (!id?.length) return <CharactersPage p={p} />;
  return <CharacterPage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
