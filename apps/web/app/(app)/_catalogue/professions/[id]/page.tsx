import { FromWorldNotice, ReadOnly, fromWorld, worldPart } from "@/app/(app)/_catalogue/FromWorld";
import { baseOf, scopeOf, type Where } from "@/lib/where";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { addStartingRank, removeProfession } from "../actions";
import RemoveButton from "../RemoveButton";
import ProfessionFields from "../ProfessionFields";
import { services } from "@/lib/services";
import type { ProfessionId } from "@tew/domain";

/** A profession: its name and description, and its starting rank(s), each leading on to the next ranks. */
export default async function EditProfession({ params }: { params: Promise<{ id: string } & Where> }) {
  const where = await params, base = baseOf(where), scope = scopeOf(where);
  await connection();
  await requireGm();
  const profession = services.professions.profession(scope, Number((await params).id) as ProfessionId);
  if (!profession) notFound();
  const locked = fromWorld(scope, services.professions.professions(worldPart(scope)).map((g) => g.id), profession.id);
  const first = services.professions.startingRanks(scope, profession.id as ProfessionId), total = services.professions.ranks(scope, profession.id as ProfessionId).length;

  return (
    <section className="space-y-6 max-w-2xl">
      {locked && <FromWorldNotice href={`/world/${scope.worldId}/professions/${profession.id}`} />}
      <Link href={`${base}/professions`} className="link link-hover text-sm">← Back to professions</Link>
      <div className="space-y-3">
        <h2 className="text-xl font-semibold">Edit profession</h2>
        <ReadOnly when={locked}><ProfessionFields initial={profession} /></ReadOnly>
      </div>
      <div className="space-y-2" data-starting-ranks>
        <h3 className="font-semibold">Starting rank{first.length === 1 ? "" : "s"}</h3>
        <p className="text-xs opacity-60">Where a character in this profession usually begins ({total} rank{total === 1 ? "" : "s"} in all). Each rank's page lists the ranks it leads to.</p>
        {first.length === 0 ? <p className="text-sm opacity-60">None yet</p> : (
          <ul className="space-y-1">
            {first.map((r) => (
              <li key={r.id} className="flex items-center gap-2">
                <Link href={`${base}/professions/ranks/${r.id}`} className="link link-hover font-medium">{r.name}</Link>
                <span className="text-sm opacity-70">{r.description}</span>
              </li>
            ))}
          </ul>
        )}
        {!locked && <form key={first.length} action={addStartingRank.bind(null, profession.id)} className="flex items-center gap-2 pt-2">
          <input name="name" required placeholder="New starting rank" className="input input-sm" />
          <button className="btn btn-primary btn-sm">Add starting rank</button>
        </form>}
      </div>
      {!locked && total === 0 && <RemoveButton label="Remove profession" warning={`Remove ${profession.name} for good?`} onConfirm={removeProfession.bind(null, profession.id)} />}
      {!locked && total > 0 && <p className="text-xs opacity-60">To remove this profession, remove its ranks first.</p>}
    </section>
  );
}
