import { notFound, redirect } from "next/navigation";
import { api, must } from "../../../../../../../lib/api";
import { liveUrl } from "../../../../../../../lib/scope";
import { Lobby } from "../../../../../../../components/Lobby";

/**
 * F6P1, as the old app's run/[run]/lobby: a player waiting for the session to begin. The GM (and a spectator) go to the
 * run itself; once play has begun, a player who wasn't left out goes straight to the play screen.
 */
export default async function LobbyPage({ params }: { params: Promise<{ w: string; c: string; r: string }> }) {
  const { w, c, r } = await params;
  const client = await api();
  const got = await client.world(w).campaign(c).run(r).view();
  if (!got.ok && (got.error.error === "not-found" || got.error.error === "forbidden")) notFound();
  const view = await must(got);
  const play = `/play/${w}/${c}/${r}`;
  if (view.viewer !== "player") redirect(play);
  const [me, party] = await Promise.all([must(await client.me()), must(await client.world(w).campaign(c).myCharacter.party(r))]);
  const keptOut = party.lobby?.who.find((x) => x.userId === me.id)?.how === "kept-out";
  if (view.state.status === "in-session" && !keptOut) redirect(play);
  return (
    <main className="narrow lobby">
      <Lobby run={{ worldId: w, campaignId: c, runId: r }} me={me.id} initial={party} state={view.state} liveUrl={liveUrl()} />
    </main>
  );
}
