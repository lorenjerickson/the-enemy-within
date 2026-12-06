import { FromWorldNotice, ReadOnly, fromWorld, worldPart } from "@/app/(app)/_catalogue/FromWorld";
import { scopeOf, type Where } from "@/lib/where";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import ActionsSection from "@/app/(app)/campaign/ActionsSection";
import StandingEffects from "@/app/(app)/campaign/StandingEffects";
import CreatureForm from "../new/CreatureForm";
import { services } from "@/lib/services";
import type { CreatureId } from "@tew/domain";

export default async function EditCreature({ params }: { params: Promise<{ id: string } & Where> }) {
  const scope = scopeOf(await params);
  await connection();
  await requireGm();
  const creature = services.creatures.creature(scope, Number((await params).id) as CreatureId);
  if (!creature) notFound();
  const items = services.items.items(scope)
    .filter((i) => i.slots.length > 0)
    .map(({ id, name, slots, defense, hands }) => ({ id, name, slots, defense, hands }));
  const locked = fromWorld(scope, services.creatures.creatures(worldPart(scope)).map((c) => c.id), creature.id);
  return (
    <div className="space-y-8">
      {locked && <FromWorldNotice href={`/world/${scope.worldId}/bestiary/${creature.id}`} />}
      <ReadOnly when={locked}><CreatureForm items={items} initial={creature} /></ReadOnly>
      <>
        <div className="max-w-2xl">
          <ActionsSection scope={scope} readOnly={locked} by={{ kind: "creature", id: creature.id }} actions={services.actions.actions(scope, { kind: "creature", id: creature.id })} />
        </div>
        <div className="max-w-2xl">
          <StandingEffects scope={scope} readOnly={locked} owner={{ creature_id: creature.id }} />
        </div>
      </>
    </div>
  );
}
