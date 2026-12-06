import { FromWorldNotice, ReadOnly, fromWorld, worldPart } from "@/app/(app)/_catalogue/FromWorld";
import { scopeOf, type Where } from "@/lib/where";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import EffectForm from "../EffectForm";
import { deleteEffect } from "../actions";
import { services } from "@/lib/services";
import type { EffectId } from "@tew/domain";

export default async function EditEffect({ params }: { params: Promise<{ id: string } & Where> }) {
  const scope = scopeOf(await params);
  await connection();
  await requireGm();
  const effect = services.effects.effect(scope, Number((await params).id) as EffectId);
  if (!effect) notFound();
  const locked = fromWorld(scope, services.effects.effects(worldPart(scope)).map((e) => e.id), effect.id);
  return (
    <section className="space-y-3">
      {locked && <FromWorldNotice href={`/world/${scope.worldId}/effects/${effect.id}`} />}
      <h2 className="text-xl font-semibold">Edit effect</h2>
      <ReadOnly when={locked}>
        <EffectForm key={JSON.stringify(effect)} initial={effect} effects={services.effects.effects(scope)} />
      </ReadOnly>
      {!effect.builtin && !locked && (
        <form action={deleteEffect.bind(null, effect.id)}>
          <button className="btn btn-ghost btn-sm text-error">Delete effect</button>
        </form>
      )}
    </section>
  );
}
