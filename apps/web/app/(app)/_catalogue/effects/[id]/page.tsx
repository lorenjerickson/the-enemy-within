import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import EffectForm from "../EffectForm";
import { deleteEffect } from "../actions";
import { currentScope, services } from "@/lib/services";
import type { EffectId } from "@tew/domain";

export default async function EditEffect({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  await requireGm();
  const effect = services.effects.effect(currentScope(), Number((await params).id) as EffectId);
  if (!effect) notFound();
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">Edit effect</h2>
      <EffectForm key={JSON.stringify(effect)} initial={effect} effects={services.effects.effects(currentScope())} />
      {!effect.builtin && (
        <form action={deleteEffect.bind(null, effect.id)}>
          <button className="btn btn-ghost btn-sm text-error">Delete effect</button>
        </form>
      )}
    </section>
  );
}
