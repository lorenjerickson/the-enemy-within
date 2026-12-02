import Link from "next/link";
import FilterableList from "@/app/(app)/FilterableList";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { currentScope, services } from "@/lib/services";

export default async function Creatures() {
  await connection();
  await requireGm();
  const creatures = services.creatures.creatures(currentScope());

  return (
    <section className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Bestiary</h2>
        <Link href="/campaign/bestiary/new" className="btn btn-primary btn-sm">Add creature</Link>
      </div>
      <FilterableList empty="No creatures yet." entries={creatures.map((c) => ({ id: c.id, href: `/campaign/bestiary/${c.id}`, name: c.name, description: c.description, image: c.image, type: c.type }))} />
    </section>
  );
}
