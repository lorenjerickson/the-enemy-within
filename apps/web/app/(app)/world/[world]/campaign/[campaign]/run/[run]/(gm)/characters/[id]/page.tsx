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
import Link from "next/link";
import { runScopeOf } from "@/lib/runScope";
import { characterLayers, type OwnField } from "@/lib/db/runCharacters";
import { restoreCampaignValue } from "@/app/(app)/campaign/characters/actions";

/** How a field a character may hold its own value for is named on screen. */
const FIELD_NAMES: Record<OwnField, string> = { name: "Name", description: "Description", image: "Portrait", token_overhead: "Overhead token",
  token_side: "Side-on token", height: "Height", attributes: "Attributes", equipment: "Equipment", tags: "Tags", rank_id: "Rank" };

export default async function EditCharacter({ params }: { params: Promise<{ id: string } & Where> }) {
  const where = await params, base = baseOf(where), scope = runScopeOf(where);
  await connection();
  await requireGm();
  const character = getCharacter(Number((await params).id));
  if (!character) notFound();

  const player = characterPlayers().get(character.id) ?? null;
  const layer = characterLayers(scope.runId).get(character.id) ?? { kind: "run" as const };
  const campaignBase = `/world/${scope.worldId}/campaign/${scope.campaignId}`;
  const health = characterHealth(character.id)!;
  return (
    <div className="space-y-8">
      {layer.kind === "campaign" ? (
        <div className="space-y-2" data-layer="campaign">
          <div role="tablist" className="tabs tabs-box w-fit">
            <Link role="tab" className="tab" href={`${campaignBase}/characters/${layer.campaignCharacterId}`}>Campaign</Link>
            <span role="tab" className="tab tab-active">{services.worlds.run(scope.runId)?.name}</span>
          </div>
          {layer.changed.length ? (
            <div className="flex flex-wrap items-center gap-1 text-sm" data-changed>
              <span className="opacity-70">Changed in this run:</span>
              {layer.changed.map((f) => (
                <form key={f} action={restoreCampaignValue.bind(null, scope, character.id, f)}>
                  <button className="badge badge-outline gap-1" title={`Put ${FIELD_NAMES[f]} back to the campaign's`}>{FIELD_NAMES[f]} ✕</button>
                </form>
              ))}
            </div>
          ) : <p className="text-sm opacity-70" data-changed>Nothing changed in this run.</p>}
        </div>
      ) : (
        <span className="badge badge-soft" data-layer={layer.kind}>{layer.kind === "player" ? `${layer.player}'s character` : "Only in this run"}</span>
      )}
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
        template={character.startedFrom === null ? undefined : { name: character.startedFromName ?? "its creature", href: `${campaignBase}/bestiary/${character.startedFrom}` }}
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
