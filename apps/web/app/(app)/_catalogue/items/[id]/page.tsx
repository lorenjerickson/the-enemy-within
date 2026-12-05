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
  return (
    <div className="space-y-8">
      <ItemForm initial={item} />
      <div className="max-w-2xl">
        <ActionsSection scope={scope} by={{ kind: "item", id: item.id }} actions={services.actions.actions(scope, { kind: "item", id: item.id })} />
      </div>
      <div className="max-w-2xl">
        <StandingEffects scope={scope} owner={{ item_id: item.id }} />
      </div>
    </div>
  );
}
