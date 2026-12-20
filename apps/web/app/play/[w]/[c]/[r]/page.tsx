import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { api, must } from "../../../../../lib/api";
import { liveUrl } from "../../../../../lib/scope";
import { PlayScreen } from "../../../../../components/PlayScreen";
import { RunPage } from "../../../../../components/RunPage";
import { ActionForm } from "../../../../../components/ActionForm";
import { admitSpectator, dismissSpectator } from "../../../../run-actions";
import { noteOpened } from "../../../../f1-actions";
import { UpdatePanel } from "../../../../../components/F1Controls";
import { pinWords } from "../../../../../lib/runWords";

/** The campaign version the run plays, and Update (F1), for its GM. */
async function Pin({ w, c, r, ended }: { w: string; c: string; r: string; ended: boolean }) {
  const pin = await must(await (await api()).world(w).campaign(c).run(r).pin());
  return (
    <section className="pin">
      <h2>Campaign version</h2>
      <p className="muted">{pinWords(pin.pinnedVersion, pin.latestVersion)}</p>
      {!ended && <UpdatePanel level={{ worldId: w, campaignId: c, runId: r }} pinned={pin.pinnedVersion} latest={pin.latestVersion} />}
    </section>
  );
}

/** Who may watch the run (G2's admissions, on the run page for its GM): accounts with the spectator role. */
async function Watchers({ w, c, r }: { w: string; c: string; r: string }) {
  const client = await api();
  const [ids, users] = await Promise.all([must(await client.spectators(w, c, r)), must(await client.users())]);
  const watching = users.users.filter((u) => ids.userIds.includes(u.id));
  const could = users.users.filter((u) => u.roles.includes("spectator") && !u.removed && !ids.userIds.includes(u.id));
  const run = { worldId: w, campaignId: c, runId: r };
  const label = (u: { name: string | null; email: string }) => u.name ?? u.email;
  return (
    <section className="watchers">
      <h2>Spectators</h2>
      {watching.length === 0 && <p className="muted">No one is watching this run.</p>}
      <ul className="plain">
        {watching.map((u) => (
          <li key={u.id} className="row">
            <span>{label(u)}</span>
            <ActionForm action={dismissSpectator.bind(null, run, u.id)} className="inline"><button type="submit" className="secondary">Stop watching</button></ActionForm>
          </li>
        ))}
      </ul>
      {could.length > 0 ? (
        <ActionForm action={admitSpectator.bind(null, run)} className="inline">
          <select name="userId" aria-label="Spectator" required defaultValue="">
            <option value="" disabled>Choose a spectator</option>
            {could.map((u) => <option key={u.id} value={u.id}>{label(u)}</option>)}
          </select>
          <button type="submit">Let them watch</button>
        </ActionForm>
      ) : <p className="muted">To add a spectator, invite them with the Spectator role.</p>}
    </section>
  );
}

/** A run's page (G4), for its GM or an admitted spectator: the view the server folded for them, then live updates. */
export default async function Run({ params }: { params: Promise<{ w: string; c: string; r: string }> }) {
  const { w, c, r } = await params;
  const got = await (await api()).world(w).campaign(c).run(r).view();
  if (!got.ok && (got.error.error === "not-found" || got.error.error === "forbidden")) notFound();
  const view = await must(got);
  if (view.viewer === "gm") await noteOpened({ worldId: w, campaignId: c, runId: r });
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
  const campaignName = (await client.myCampaigns().then((x) => (x.ok ? x.value.campaigns.find((k) => k.campaignId === c)?.campaignName : undefined)).catch(() => undefined)) ?? "";
  return (
    <main className="wide">
      <p className="crumbs">
        <Link href="/">Home</Link>
        {view.viewer === "gm" && <> · <Link href={`/worlds/${w}/campaigns/${c}/runs`}>Runs</Link></>}
      </p>
      <PlayScreen view={view} sight={sight} party={party} spectators={watchers} campaignName={campaignName} liveUrl={liveUrl()} me={me?.id}
        log={<RunPage initial={view} liveUrl={liveUrl()} party={view.viewer === "gm" ? party : null} />} />
      {view.viewer === "gm" && <Pin w={w} c={c} r={r} ended={view.state.status === "ended"} />}
      {view.viewer === "gm" && <Watchers w={w} c={c} r={r} />}
    </main>
  );
}
