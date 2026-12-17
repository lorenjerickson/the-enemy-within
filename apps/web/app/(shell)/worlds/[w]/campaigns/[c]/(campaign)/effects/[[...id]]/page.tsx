import { EffectPage, EffectsPage } from "../../../../../../../../../components/EffectPages";
import { place } from "../../../../../../../../../lib/scope";

/** A campaign's effects (F2a): the list, `new`, or one effect. */
export default async function CampaignEffects({ params, searchParams }: { params: Promise<{ w: string; c: string; id?: string[] }>; searchParams: Promise<{ q?: string }> }) {
  const { w, c, id } = await params;
  const p = await place(w, c);
  if (!id?.length) return <EffectsPage p={p} q={(await searchParams).q} />;
  return <EffectPage p={p} id={id[0] === "new" ? null : id[0]!} />;
}
