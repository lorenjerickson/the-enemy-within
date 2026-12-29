import { EffectPage, EffectsPage } from "../../../../../../../components/EffectPages";
import { centuryPlace } from "../../../../../../../lib/scope";

/** A world's effects (F2a): the list, `new`, or one effect. */
export default async function WorldEffects({ params, searchParams }: { params: Promise<{ w: string; id?: string[] }>; searchParams: Promise<{ q?: string }> }) {
  const { w, id } = await params;
  const p = await centuryPlace(w);
  if (!id?.length) return <EffectsPage p={p} q={(await searchParams).q} />;
  return <EffectPage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
