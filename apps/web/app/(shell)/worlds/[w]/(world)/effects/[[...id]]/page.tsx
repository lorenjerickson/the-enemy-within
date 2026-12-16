import { EffectPage, EffectsPage } from "../../../../../../../components/EffectPages";
import { place } from "../../../../../../../lib/scope";

/** A world's effects (F2a): the list, `new`, or one effect. */
export default async function WorldEffects({ params }: { params: Promise<{ w: string; id?: string[] }> }) {
  const { w, id } = await params;
  const p = await place(w);
  if (!id?.length) return <EffectsPage p={p} />;
  return <EffectPage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
