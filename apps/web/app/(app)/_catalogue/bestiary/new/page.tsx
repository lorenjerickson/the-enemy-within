import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import CreatureForm from "./CreatureForm";
import { currentScope, services } from "@/lib/services";

export default async function NewCreature() {
  await connection();
  await requireGm();
  const items = services.items.items(currentScope())
    .filter((i) => i.slots.length > 0)
    .map(({ id, name, slots, defense, hands }) => ({ id, name, slots, defense, hands }));
  return <CreatureForm items={items} />;
}
