import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { listActions } from "@/lib/db/catalog";
import ActionsSection from "../../ActionsSection";
import StandingEffects from "../../StandingEffects";
import CreatureForm from "../new/CreatureForm";
import { currentScope, services } from "@/lib/services";
import type { CreatureKindId } from "@tew/domain";

export default async function EditCreature({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  await requireGm();
  const creature = services.creatureKinds.creatureKind(currentScope(), Number((await params).id) as CreatureKindId);
  if (!creature) notFound();
  const items = services.items.items(currentScope())
    .filter((i) => i.slots.length > 0)
    .map(({ id, name, slots, defense, hands }) => ({ id, name, slots, defense, hands }));
  return (
    <div className="space-y-8">
      <CreatureForm items={items} initial={creature} />
      <div className="max-w-2xl">
        <ActionsSection owner={{ creature_kind_id: creature.id }} actions={listActions({ creature_kind_id: creature.id })} />
      </div>
      <div className="max-w-2xl">
        <StandingEffects owner={{ creature_kind_id: creature.id }} />
      </div>
    </div>
  );
}
