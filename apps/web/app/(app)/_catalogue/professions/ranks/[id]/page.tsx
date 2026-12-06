import { FromWorldNotice, ReadOnly, fromWorld, worldPart } from "@/app/(app)/_catalogue/FromWorld";
import { baseOf, scopeOf, type Where } from "@/lib/where";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { charactersAtRank } from "@/lib/characters";
import { type Profession } from "@/lib/catalog";
import { MODIFIER_PATTERN } from "@/lib/itemTypes";
import { MODIFIER_TARGET_GROUPS, targetLabel } from "@/lib/modifiers";
import { addAdvancement, addGrantedItem, addModifier, deleteModifier, moveRankTo, removeAdvancement, removeGrantedItem, removeRank } from "../../actions";
import RemoveButton from "../../RemoveButton";
import ActionsSection from "@/app/(app)/campaign/ActionsSection";
import RankFields from "../../RankFields";
import { services } from "@/lib/services";
import type { ProfessionId, RankId } from "@tew/domain";

function ProfessionLinks({ base, professions, onRemove }: { base: string; professions: Profession[]; onRemove?: (p: Profession) => (() => Promise<void>) | null }) {
  if (professions.length === 0) return <p className="text-sm opacity-60">None</p>;
  return (
    <ul className="space-y-1">
      {professions.map((p) => (
        <li key={p.id} className="flex items-center gap-2">
          <Link href={`${base}/professions/ranks/${p.id}`} className="link link-hover font-medium">{p.name}</Link>
          <span className="text-sm opacity-70">{p.description}</span>
          {onRemove?.(p) && (
            <form action={onRemove(p)!}>
              <button className="btn btn-ghost btn-xs" title="Also reached from another rank: stop it following this one">Unlink</button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}

/** A rank: what it gives (on top of the ranks before it), and the ranks it leads to. */
export default async function EditRank({ params }: { params: Promise<{ id: string } & Where> }) {
  const where = await params, base = baseOf(where), scope = scopeOf(where);
  await connection();
  await requireGm();
  const rank = services.professions.rank(scope, Number((await params).id) as RankId);
  if (!rank) notFound();
  const advancements = services.professions.nextRanks(scope, rank.id as RankId);
  const profession = rank.professionId !== null ? services.professions.profession(scope, rank.professionId as ProfessionId) : undefined;
  const chain = services.professions.rankChain(scope, rank.id as RankId), parent = chain.length > 1 ? services.professions.rank(scope, chain[chain.length - 2] as RankId) : undefined;
  const earlier = chain.slice(0, -1).map((id) => services.professions.rank(scope, id as RankId)?.name ?? "?");
  const linked = new Set([...chain, ...advancements.map((a) => a.id)]);
  const candidates = (rank.professionId !== null ? services.professions.ranks(scope, rank.professionId as ProfessionId) : []).filter((p) => !linked.has(p.id)); // ranks of the same rank (no loops)
  const otherRoutes = services.professions.previousRanks(scope, rank.id as RankId).filter((p) => p.id !== parent?.id);
  // Where it can move: after any rank but itself and those it leads to, or to the start of any rank.
  const later = new Set([rank.id, ...services.professions.laterRanks(scope, rank.id as RankId)]);
  const professions = services.professions.professions(scope), here = parent ? `r:${parent.id}` : `start:${rank.professionId}`;
  const held = charactersAtRank(rank.id), nextCount = advancements.length;
  const warning = `Remove ${rank.name} for good? ${nextCount ? `Its next rank${nextCount === 1 ? "" : "s"} (${advancements.map((a) => a.name).join(", ")}) will ${parent ? `come after ${parent.name}` : "become starting ranks"}. ` : ""}${held.length ? `${held.map((c) => c.name).join(", ")} will ${parent ? `drop back to ${parent.name}` : "have no rank"}. ` : ""}Its modifiers, granted items and actions go too.`;
  const locked = profession !== undefined ? fromWorld(scope, services.professions.professions(worldPart(scope)).map((g) => g.id), profession.id) : scope.campaignId !== undefined;
  const modifiers = services.professions.modifiers(scope, rank.id as RankId);
  const grantedItems = services.professions.startingItems(scope, rank.id as RankId);
  const grantedIds = new Set(grantedItems.map((i) => i.id));
  const itemCandidates = services.items.items(scope).filter((i) => !grantedIds.has(i.id));

  return (
    <section className="space-y-6 max-w-2xl">
      {locked && <FromWorldNotice href={`/world/${scope.worldId}/professions/ranks/${rank.id}`} />}
      {parent ? <Link href={`${base}/professions/ranks/${parent.id}`} className="link link-hover text-sm" data-back>← Back to {parent.name}</Link>
        : profession && <Link href={`${base}/professions/${profession.id}`} className="link link-hover text-sm" data-back>← Back to {profession.name}</Link>}
      <div className="space-y-3">
        <h2 className="text-xl font-semibold">{profession ? `${profession.name}: ` : ""}{rank.name}</h2>
        <p className="text-xs opacity-60" data-cumulative>{earlier.length ? `Holds everything from the ranks before it too: ${earlier.join(" › ")}.` : "The starting rank."}</p>
        <ReadOnly when={locked}><RankFields initial={rank} /></ReadOnly>
      </div>

      <ReadOnly when={locked} hideForms>

      <div className="space-y-2">
        <h3 className="font-semibold">Modifiers</h3>
        <p className="text-xs opacity-60">Granted by this rank: a signed number (+1, -2) or dice (1d4, -1d6).</p>
        {modifiers.length === 0 ? (
          <p className="text-sm opacity-60">None</p>
        ) : (
          <ul className="space-y-1">
            {modifiers.map((m) => (
              <li key={m.id} className="flex items-center gap-2">
                <span className="badge badge-neutral font-mono">{m.value}</span>
                <span>{targetLabel(m.target)}</span>
                <form action={deleteModifier.bind(null, rank.id, m.id)}>
                  <button className="btn btn-ghost btn-xs">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form key={modifiers.length} action={addModifier.bind(null, rank.id)} className="flex flex-wrap items-center gap-2 pt-2">
          <select name="target" required defaultValue="" className="select select-sm">
            <option value="" disabled>Modifies…</option>
            {MODIFIER_TARGET_GROUPS.map(([group, options]) => (
              <optgroup key={group} label={group}>
                {options.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <input name="value" required pattern={MODIFIER_PATTERN} placeholder="+1 or 1d4" className="input input-sm w-28" />
          <button className="btn btn-primary btn-sm">Add modifier</button>
        </form>
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold">Granted items</h3>
        {grantedItems.length === 0 ? (
          <p className="text-sm opacity-60">None</p>
        ) : (
          <ul className="space-y-1">
            {grantedItems.map((i) => (
              <li key={i.id} className="flex items-center gap-2">
                <Link href={`${base}/items/${i.id}`} className="link link-hover font-medium">{i.name}</Link>
                <span className="text-sm opacity-70">{i.description}</span>
                <form action={removeGrantedItem.bind(null, rank.id, i.id)}>
                  <button className="btn btn-ghost btn-xs">Remove</button>
                </form>
              </li>
            ))}
          </ul>
        )}
        <form key={grantedItems.length} action={addGrantedItem.bind(null, rank.id)} className="flex items-center gap-2 pt-2">
          <select name="item_id" required defaultValue="" className="select select-sm">
            <option value="" disabled>Grant item…</option>
            {itemCandidates.map((i) => (
              <option key={i.id} value={i.id}>{i.name}</option>
            ))}
          </select>
          <button className="btn btn-primary btn-sm">Grant item</button>
        </form>
      </div>

      </ReadOnly>
      <ActionsSection scope={scope} readOnly={locked} by={{ kind: "rank", id: rank.id as RankId }} actions={services.actions.actions(scope, { kind: "rank", id: rank.id as RankId })} />

      <ReadOnly when={locked} hideForms>
      {otherRoutes.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-semibold">Also reached from</h3>
          <ProfessionLinks base={base} professions={otherRoutes} />
        </div>
      )}

      {!locked && <div className="space-y-2" data-move-rank>
        <h3 className="font-semibold">Move</h3>
        <p className="text-xs opacity-60">Put this rank after another one, or make it a starting rank. The ranks it leads to move with it.</p>
        <form action={moveRankTo.bind(null, rank.id)} className="flex flex-wrap items-center gap-2">
          <select name="to" defaultValue={here} className="select select-sm w-auto">
            {professions.map((g) => (
              <optgroup key={g.id} label={g.name}>
                <option value={`start:${g.id}`}>A starting rank of {g.name}</option>
                {services.professions.ranks(scope, g.id as ProfessionId).filter((r) => !later.has(r.id)).map((r) => <option key={r.id} value={`r:${r.id}`}>After {r.name}</option>)}
              </optgroup>
            ))}
          </select>
          <button className="btn btn-primary btn-sm">Move</button>
        </form>
      </div>}

      <div className="space-y-2" data-next-ranks>
        <h3 className="font-semibold">Next ranks</h3>
        {advancements.length > 1 && <p className="text-xs opacity-60">Choose one of:</p>}
        <ProfessionLinks base={base} professions={advancements} onRemove={(p) => (services.professions.previousRanks(scope, p.id as RankId).length > 1 ? removeAdvancement.bind(null, rank.id, p.id) : null)} />
        <form key={advancements.length} action={addAdvancement.bind(null, rank.id)} className="flex flex-wrap items-center gap-2 pt-2">
          <select name="to_id" defaultValue="" className="select select-sm">
            <option value="">Link another {profession?.name ?? ""} rank…</option>
            {candidates.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <span className="text-sm opacity-60">or</span>
          <input name="new_name" placeholder="New rank name" className="input input-sm" />
          <button className="btn btn-primary btn-sm">Add next rank</button>
        </form>
      </div>
      </ReadOnly>
      {!locked && <RemoveButton label="Remove rank" warning={warning} onConfirm={removeRank.bind(null, rank.id)} />}
    </section>
  );
}
