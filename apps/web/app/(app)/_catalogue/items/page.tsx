import { baseOf, type Where } from "@/lib/where";
import Link from "next/link";
import FilterableList from "@/app/(app)/FilterableList";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { currentScope, services } from "@/lib/services";

export default async function Items({ params }: { params: Promise<Where> }) {
  const base = baseOf(await params);
  await connection();
  await requireGm();
  const items = services.items.items(currentScope());

  return (
    <section className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Items</h2>
        <Link href={`${base}/items/new`} className="btn btn-primary btn-sm">Add item</Link>
      </div>
      <FilterableList empty="No items yet." entries={items.map((i) => ({ id: i.id, href: `${base}/items/${i.id}`, name: i.name, description: i.description, image: i.image, type: i.type, note: i.rarity }))} />
    </section>
  );
}
