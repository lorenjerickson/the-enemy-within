import { baseOf, type Where } from "@/lib/where";
import Link from "next/link";
import FilterableList from "@/app/(app)/FilterableList";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { characterPlayers } from "@/lib/characters";
import { listCharacters } from "@/lib/characters";
import { runScopeOf } from "@/lib/runScope";
import { characterLayers } from "@/lib/db/runCharacters";

export default async function Characters({ params }: { params: Promise<Where> }) {
  const where = await params, base = baseOf(where), layers = characterLayers(runScopeOf(where).runId);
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
      <FilterableList empty="No characters yet." entries={characters.map((c) => ({ id: c.id, href: `${base}/characters/${c.id}`, name: c.name, description: c.description, image: c.image, type: c.type, note: [((l) => l?.kind === "campaign" ? "campaign's" : l?.kind === "player" ? `${l.player}'s` : "only in this run")(layers.get(c.id)), players.has(c.id) ? `played by ${players.get(c.id)}` : "no player", c.startedFromName ? `based on ${c.startedFromName}` : ""].filter(Boolean).join(" · ") }))} />
    </section>
  );
}
