import { baseOf, type Where } from "@/lib/where";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { characterPlayers, getCharacterPlayer, isInParty } from "@/lib/characters";
import { getCharacter, getCharacterRank } from "@/lib/characters";
import DeleteCharacter from "@/app/(app)/campaign/characters/DeleteCharacter";
import CreatureForm from "@/app/(app)/_catalogue/bestiary/new/CreatureForm";
import { setCharacterHealth, submitCharacter } from "@/app/(app)/campaign/characters/actions";
import { characterHealth } from "@/lib/health";
import HealthFields from "@/app/(app)/HealthFields";
import { equippableItems, professionOptions } from "@/app/(app)/campaign/characters/formOptions";
import RankInput from "@/app/(app)/campaign/characters/RankInput";
import InPartyInput from "@/app/(app)/campaign/characters/InPartyInput";
import Journal from "@/app/(app)/character/Journal";
import Containers from "@/app/(app)/campaign/characters/Containers";
import { services } from "@/lib/services";

export default async function EditCharacter({ params }: { params: Promise<{ id: string } & Where> }) {
  const base = baseOf(await params);
  await connection();
  await requireGm();
  const character = getCharacter(Number((await params).id));
  if (!character) notFound();

  const player = characterPlayers().get(character.id) ?? null;
  const health = characterHealth(character.id)!;
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3" data-played-by>
        <span className={`badge ${player ? "badge-success" : "badge-ghost"}`}>{player ? `played by ${player}` : "no player"}</span>
        <span className="text-xs opacity-60">character #{character.id}</span>
        <span className="ml-auto"><DeleteCharacter id={character.id} name={character.name} player={player} /></span>
      </div>
      <form action={setCharacterHealth.bind(null, character.id)} className="flex flex-wrap items-end gap-2 rounded-box bg-base-200 p-3 text-sm" data-character-health>
        <span className="mr-2 self-center font-semibold">Health</span>
        <HealthFields health={health} />
        <button className="btn btn-sm">Save health</button>
        <button name="restore" value="1" className="btn btn-sm btn-success btn-outline" title="Current back to maximum">Restore to maximum</button>
      </form>
      <CreatureForm
        items={equippableItems()}
        initial={character}
        action={submitCharacter.bind(null, character.id, null)}
        title={`Edit character${character.startedFromName ? ` (based on ${character.startedFromName})` : ""}`}
        submitLabel="Save character"
        extra={
          <>
            <InPartyInput initial={isInParty(character.id)} players={services.users.players()} player={getCharacterPlayer(character.id)} />
            <RankInput professions={professionOptions()} initial={getCharacterRank(character.id)} />
          </>
        }
      />
      <Containers characterId={character.id} />
      <div className="max-w-3xl">
        <Journal characterId={character.id} name={character.name} />
      </div>
    </div>
  );
}
