import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import ActionsSection from "@/app/(app)/campaign/ActionsSection";
import StandingEffects from "@/app/(app)/campaign/StandingEffects";
import CreatureForm from "../new/CreatureForm";
import { currentScope, services } from "@/lib/services";
import type { CreatureId } from "@tew/domain";

export default async function EditCreature({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  await requireGm();
  const creature = services.creatures.creature(currentScope(), Number((await params).id) as CreatureId);
  if (!creature) notFound();
  const items = services.items.items(currentScope())
    .filter((i) => i.slots.length > 0)
    .map(({ id, name, slots, defense, hands }) => ({ id, name, slots, defense, hands }));
  return (
    <div className="space-y-8">
      <CreatureForm items={items} initial={creature} />
      <div className="max-w-2xl">
        <ActionsSection by={{ kind: "creature", id: creature.id }} actions={services.actions.actions(currentScope(), { kind: "creature", id: creature.id })} />
      </div>
      <div className="max-w-2xl">
        <StandingEffects owner={{ creature_id: creature.id }} />
      </div>
    </div>
  );
}
