import { scopeOf, type Where } from "@/lib/where";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import CreatureForm from "./CreatureForm";
import { services } from "@/lib/services";

export default async function NewCreature({ params }: { params: Promise<Where> }) {
  const scope = scopeOf(await params);
  await connection();
  await requireGm();
  const items = services.items.items(scope)
    .filter((i) => i.slots.length > 0)
    .map(({ id, name, slots, defense, hands }) => ({ id, name, slots, defense, hands }));
  return <CreatureForm items={items} />;
}
