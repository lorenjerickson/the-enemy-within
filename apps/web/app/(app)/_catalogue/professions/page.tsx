import { fromWorld, worldPart } from "@/app/(app)/_catalogue/FromWorld";
import { baseOf, scopeOf, type Where } from "@/lib/where";
import Link from "next/link";
import FilterableList from "@/app/(app)/FilterableList";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { services } from "@/lib/services";
import type { ProfessionId } from "@tew/domain";

/** Professions (Law Enforcement, Military…); their ranks are on each one's page. */
export default async function Professions({ params }: { params: Promise<Where> }) {
  const where = await params, base = baseOf(where), scope = scopeOf(where);
  await connection();
  await requireGm();
  const professions = services.professions.professions(scope), world = services.professions.professions(worldPart(scope)).map((g) => g.id);

  return (
    <section className="space-y-4 max-w-2xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Professions</h2>
        <Link href={`${base}/professions/new`} className="btn btn-primary btn-sm">Add profession</Link>
      </div>
      <FilterableList empty="No professions yet." entries={professions.map((g) => {
        const ranks = services.professions.ranks(scope, g.id as ProfessionId).length, first = services.professions.startingRanks(scope, g.id as ProfessionId).map((r) => r.name).join(" or ");
        return { id: g.id, href: `${base}/professions/${g.id}`, name: g.name, description: g.description, note: `${first ? `starts as ${first} · ` : ""}${ranks} rank${ranks === 1 ? "" : "s"}`, badge: fromWorld(scope, world, g.id) ? "World" : undefined };
      })} />
    </section>
  );
}
