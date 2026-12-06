import { fromWorld, worldPart } from "@/app/(app)/_catalogue/FromWorld";
import { baseOf, scopeOf, type Where } from "@/lib/where";
import Link from "next/link";
import FilterableList from "@/app/(app)/FilterableList";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { services } from "@/lib/services";

export default async function Creatures({ params }: { params: Promise<Where> }) {
  const where = await params, base = baseOf(where), scope = scopeOf(where);
  await connection();
  await requireGm();
  const creatures = services.creatures.creatures(scope), world = services.creatures.creatures(worldPart(scope)).map((c) => c.id);

  return (
    <section className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Bestiary</h2>
        <Link href={`${base}/bestiary/new`} className="btn btn-primary btn-sm">Add creature</Link>
      </div>
      <FilterableList empty="No creatures yet." entries={creatures.map((c) => ({ id: c.id, href: `${base}/bestiary/${c.id}`, name: c.name, description: c.description, image: c.image, type: c.type, badge: fromWorld(scope, world, c.id) ? "World" : undefined }))} />
    </section>
  );
}
