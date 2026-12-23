import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { api, must } from "../../../../../lib/api";
import { liveUrl } from "../../../../../lib/scope";
import { PlayScreen } from "../../../../../components/PlayScreen";
import { RunPage } from "../../../../../components/RunPage";
import { RunControls } from "../../../../../components/RunControls";
import { noteOpened } from "../../../../f1-actions";
import { SystemListsProvider } from "../../../../../components/SystemLists";

/** A run's page (G4), for its GM or an admitted spectator: the view the server folded for them, then live updates. */
export default async function Run({ params }: { params: Promise<{ w: string; c: string; r: string }> }) {
  const { w, c, r } = await params;
  const got = await (await api()).world(w).campaign(c).run(r).view();
  if (!got.ok && (got.error.error === "not-found" || got.error.error === "forbidden")) notFound();
  const view = await must(got);
  if (view.viewer === "gm") await noteOpened({ worldId: w, campaignId: c, runId: r });
  // F6P4 (the old play page): until play begins the GM is sent to the open session's page, or else to Sessions.
  if (view.viewer === "gm" && view.state.status !== "in-session") {
    const base = `/worlds/${w}/campaigns/${c}/runs/${r}/sessions`;
    redirect(view.state.lobby?.open ? `${base}/${view.state.lobby.session}` : base);
  }
  // F6b1: the play screen: what this viewer sees of the map, who's at the table.
  const client = await api();
  const runApi = client.world(w).campaign(c).run(r);
  const [sight, party] = await Promise.all([
    must(await runApi.sight()),
    view.viewer === "spectator" ? Promise.resolve(null) : must(await (view.viewer === "gm" ? runApi.party() : client.world(w).campaign(c).myCharacter.party(r))),
  ]);
  // F6P1 (the old play page): a player goes to the lobby until the GM begins, and back to it if the GM left them out.
  const me = view.viewer === "player" ? await must(await client.me()) : null;
  if (me) {
    const keptOut = party?.lobby?.who.find((x) => x.userId === me.id)?.how === "kept-out";
    if (view.state.status !== "in-session" || keptOut) redirect(`/lobby/${w}/${c}/${r}`);
  }
  const watchers = view.viewer === "gm"
    ? await (async () => { const [ids, users] = await Promise.all([must(await client.spectators(w, c, r)), must(await client.users())]); return users.users.filter((u) => ids.userIds.includes(u.id)).map((u) => u.name ?? u.email); })()
    : [];
  // V3b: what the table's choices come from (rolls, what modifiers change): the world's system; its GM can read them.
  const lists = view.viewer === "gm" ? await client.world(w).lists() : null;
  const campaignName = (await client.myCampaigns().then((x) => (x.ok ? x.value.campaigns.find((k) => k.campaignId === c)?.campaignName : undefined)).catch(() => undefined)) ?? "";
  return (
    <main className="play-page">
      <p className="crumbs">
        <Link href="/">Home</Link>
        {view.viewer === "gm" && <> · <Link href={`/worlds/${w}/campaigns/${c}/runs`}>Runs</Link></>}
      </p>
      <SystemListsProvider lists={lists?.ok ? lists.value : null}>
      <PlayScreen view={view} sight={sight} party={party} spectators={watchers} campaignName={campaignName} liveUrl={liveUrl()} me={me?.id}
        log={<RunPage initial={view} liveUrl={liveUrl()} party={view.viewer === "gm" ? party : null} />} />
      </SystemListsProvider>
      {view.viewer === "gm" && <RunControls w={w} c={c} r={r} ended={view.state.status === "ended"} />}
    </main>
  );
}
