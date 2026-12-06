import { FromWorldNotice, ReadOnly, fromWorld, worldPart } from "@/app/(app)/_catalogue/FromWorld";
import { scopeOf, type Where } from "@/lib/where";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import ActionsSection from "@/app/(app)/campaign/ActionsSection";
import StandingEffects from "@/app/(app)/campaign/StandingEffects";
import ItemForm from "../new/ItemForm";
import { services } from "@/lib/services";
import type { ItemId } from "@tew/domain";

export default async function EditItem({ params }: { params: Promise<{ id: string } & Where> }) {
  const scope = scopeOf(await params);
  await connection();
  await requireGm();
  const item = services.items.item(scope, Number((await params).id) as ItemId);
  if (!item) notFound();
  const locked = fromWorld(scope, services.items.items(worldPart(scope)).map((i) => i.id), item.id);
  return (
    <div className="space-y-8">
      {locked && <FromWorldNotice href={`/world/${scope.worldId}/items/${item.id}`} />}
      <ReadOnly when={locked}><ItemForm initial={item} /></ReadOnly>
      <>
        <div className="max-w-2xl">
          <ActionsSection scope={scope} readOnly={locked} by={{ kind: "item", id: item.id }} actions={services.actions.actions(scope, { kind: "item", id: item.id })} />
        </div>
        <div className="max-w-2xl">
          <StandingEffects scope={scope} readOnly={locked} owner={{ item_id: item.id }} />
        </div>
      </>
    </div>
  );
}
