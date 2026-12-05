import { scopeOf, type Where } from "@/lib/where";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import EffectForm from "../EffectForm";
import { services } from "@/lib/services";

export default async function NewEffect({ params }: { params: Promise<Where> }) {
  const scope = scopeOf(await params);
  await connection();
  await requireGm();
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">New effect</h2>
      <EffectForm effects={services.effects.effects(scope)} />
    </section>
  );
}
