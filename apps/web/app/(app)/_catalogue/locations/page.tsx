import { baseOf, scopeOf, type Where } from "@/lib/where";
import { services } from "@/lib/services";
import Link from "next/link";
import { connection } from "next/server";
import FilterableList from "@/app/(app)/FilterableList";
import { requireGm } from "@/lib/auth";
import { withPaths } from "@tew/services/maps";

export default async function Locations({ params }: { params: Promise<Where> }) {
  const base = baseOf(await params);
  await connection();
  await requireGm();

  return (
    <section className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Locations</h2>
        <Link href={`${base}/locations/new`} className="btn btn-primary btn-sm">Add location</Link>
      </div>
      <FilterableList
        empty="No locations yet."
        entries={withPaths(services.maps.locations(scopeOf(await params))).map((l) => ({
          id: l.id,
          href: `${base}/locations/${l.id}`,
          name: l.name,
          description: l.description,
          note: l.path || undefined,
        }))}
      />
    </section>
  );
}
