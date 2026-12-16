import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { api, must } from "../../../../../lib/api";
import { auth0 } from "../../../../../lib/auth0";
import { PlayerCharacter } from "../../../../../components/PlayerCharacter";

/** A player's character in the Tavern (F3c2b): the one they made in this campaign. */
export default async function TavernCharacter({ params }: { params: Promise<{ c: string }> }) {
  const { c } = await params;
  if (!(await auth0.getSession())) redirect(`/auth/login?returnTo=${encodeURIComponent(`/tavern/${c}`)}`);
  const client = await api();
  const it = (await must(await client.myCampaigns())).campaigns.find((m) => m.campaignId === c && m.status === "joined");
  if (!it) notFound();
  const here = client.world(it.worldId).campaign(c).myCharacter;
  const [mine, options] = await Promise.all([here.get().then(must), here.options().then(must)]);
  if (!mine.character) redirect(`/join/${c}`);
  return (
    <main>
      <p><Link href="/tavern">← Tavern</Link> <span className="muted">· {it.campaignName} in {it.worldName}{it.gmName ? `, run by ${it.gmName}` : ""}</span></p>
      <PlayerCharacter w={it.worldId} c={c} initial={mine} images={options.images} />
    </main>
  );
}
