import { baseOf, type Where } from "@/lib/where";
import Link from "next/link";
import FilterableList from "@/app/(app)/FilterableList";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { characterPlayers } from "@/lib/characters";
import { listCharacters } from "@/lib/characters";

export default async function Characters({ params }: { params: Promise<Where> }) {
  const base = baseOf(await params);
  await connection();
  await requireGm();
  const characters = listCharacters();
  const players = characterPlayers();

  return (
    <section className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Characters</h2>
        <Link href={`${base}/characters/new`} className="btn btn-primary btn-sm">Add character</Link>
      </div>
      <FilterableList empty="No characters yet." entries={characters.map((c) => ({ id: c.id, href: `${base}/characters/${c.id}`, name: c.name, description: c.description, image: c.image, type: c.type, note: [players.has(c.id) ? `played by ${players.get(c.id)}` : "no player", c.startedFromName ? `based on ${c.startedFromName}` : ""].filter(Boolean).join(" · ") }))} />
    </section>
  );
}
