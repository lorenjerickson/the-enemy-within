import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { listActions } from "@/lib/db/catalog";
import ActionsSection from "../../ActionsSection";
import StandingEffects from "../../StandingEffects";
import ItemForm from "../new/ItemForm";
import { currentScope, services } from "@/lib/services";
import type { ItemId } from "@tew/domain";

export default async function EditItem({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  await requireGm();
  const item = services.items.item(currentScope(), Number((await params).id) as ItemId);
  if (!item) notFound();
  return (
    <div className="space-y-8">
      <ItemForm initial={item} />
      <div className="max-w-2xl">
        <ActionsSection owner={{ item_id: item.id }} actions={listActions({ item_id: item.id })} />
      </div>
      <div className="max-w-2xl">
        <StandingEffects owner={{ item_id: item.id }} />
      </div>
    </div>
  );
}
