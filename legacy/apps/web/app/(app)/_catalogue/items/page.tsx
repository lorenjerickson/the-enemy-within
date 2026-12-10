import { fromWorld, worldPart } from "@/app/(app)/_catalogue/FromWorld";
import { baseOf, scopeOf, type Where } from "@/lib/where";
import Link from "next/link";
import FilterableList from "@/app/(app)/FilterableList";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { services } from "@/lib/services";

export default async function Items({ params }: { params: Promise<Where> }) {
  const where = await params, base = baseOf(where), scope = scopeOf(where);
  await connection();
  await requireGm();
  const items = services.items.items(scope), world = services.items.items(worldPart(scope)).map((i) => i.id);

  return (
    <section className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Items</h2>
        <Link href={`${base}/items/new`} className="btn btn-primary btn-sm">Add item</Link>
      </div>
      <FilterableList empty="No items yet." entries={items.map((i) => ({ id: i.id, href: `${base}/items/${i.id}`, name: i.name, description: i.description, image: i.image, type: i.type, note: i.rarity, badge: fromWorld(scope, world, i.id) ? "World" : undefined }))} />
    </section>
  );
}
