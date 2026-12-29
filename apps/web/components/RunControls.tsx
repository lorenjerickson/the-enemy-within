import { alphabetical } from "@wanderlust/contracts";
import { api, must } from "../lib/api";
import { liveUrl } from "../lib/scope";
import { ActionForm } from "./ActionForm";
import { RunPage } from "./RunPage";
import { admitSpectator, dismissSpectator } from "../app/run-actions";
import { UpdatePanel } from "./F1Controls";
import { pinWords } from "../lib/runWords";

/** The campaign version the run plays, and Update (F1), for its GM. */
export async function Pin({ w, c, r, ended }: { w: string; c: string; r: string; ended: boolean }) {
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
export async function Watchers({ w, c, r }: { w: string; c: string; r: string }) {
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
            {alphabetical(could, label).map((u) => <option key={u.id} value={u.id}>{label(u)}</option>)}
          </select>
          <button type="submit">Let them watch</button>
        </ActionForm>
      ) : <p className="muted">To add a spectator, invite them with the Spectator role.</p>}
    </section>
  );
}


/** F6P4: the GM's run controls away from the play screen (Loren, 2026-12-20 (b)): the clock, rolls, corrections, End
 * run and the log with playback (RunPage), the map version (Pin) and spectators. Before play they're on the session's
 * page, or on Sessions. */
export async function RunControls({ w, c, r, ended, withRun }: { w: string; c: string; r: string; ended: boolean; withRun?: boolean }) {
  const view = withRun ? await must(await (await api()).world(w).campaign(c).run(r).view()) : null;
  return (
    <>
      {view && <RunPage initial={view} liveUrl={liveUrl()} away />}
      <Pin w={w} c={c} r={r} ended={ended} />
      <Watchers w={w} c={c} r={r} />
    </>
  );
}
