import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { api, must } from "../../../../../lib/api";
import { auth0 } from "../../../../../lib/auth0";
import { MyRunsPanel, PlayerCharacter } from "../../../../../components/PlayerCharacter";

/** A player's character in the Tavern (F3c2b): the one they made in this campaign. */
export default async function TavernCharacter({ params }: { params: Promise<{ c: string }> }) {
  const { c } = await params;
  if (!(await auth0.getSession())) redirect(`/auth/login?returnTo=${encodeURIComponent(`/tavern/${c}`)}`);
  const client = await api();
  const it = (await must(await client.myCampaigns())).campaigns.find((m) => m.campaignId === c && m.status === "joined");
  if (!it) notFound();
  const here = client.world(it.worldId).campaign(c).myCharacter;
  const [mine, options, runs] = await Promise.all([here.get().then(must), here.options().then(must), here.runs().then(must)]);
  if (!mine.character) redirect(`/join/${c}`);
  const inRun = runs.runs.find((r) => r.mine);
  const party = inRun ? await here.party(inRun.id).then(must) : null;
  return (
    <main>
      <p><Link href="/tavern">← Tavern</Link> <span className="muted">· {it.campaignName} in {it.worldName}{it.gmName ? `, run by ${it.gmName}` : ""}</span></p>
      <MyRunsPanel w={it.worldId} c={c} initial={runs} party={party} />
      <PlayerCharacter w={it.worldId} c={c} initial={mine} images={options.images} />
    </main>
  );
}
