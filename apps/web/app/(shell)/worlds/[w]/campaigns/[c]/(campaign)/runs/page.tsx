import Link from "next/link";
import { gameClock } from "@wanderlust/contracts";
import { api, must } from "../../../../../../../../lib/api";
import { STATUS, pinWords } from "../../../../../../../../lib/runWords";
import { ActionForm } from "../../../../../../../../components/ActionForm";
import { newRun } from "../../../../../../../run-actions";
import { RenameButton, UpdatePanel } from "../../../../../../../../components/F1Controls";

/**
 * A campaign's runs as large cards (G4). The image (Loren, 2026-12-11) is a capture of the map at the last session's
 * end, else the level the characters were on then, else the location's starting level, else a solid background; maps
 * and tokens come with F4 and F6, so for now it's always the background.
 */
export default async function Runs({ params }: { params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  const campaign = (await api()).world(w).campaign(c);
  const runs = await Promise.all((await must(await campaign.runs())).map(async (r) =>
    ({ ...r, pin: await must(await campaign.run(r.id).pin()) })));
  return (
    <section>
      {runs.length === 0 && <p className="muted">No runs yet.</p>}
      <ul className="cards large">
        {runs.map((r) => (
          <li key={r.id} className="card">
            {r.image ? <img className="picture" src={r.image} alt="" /> : <span className="picture backdrop" aria-hidden />}
            <span className="card-body">
              <Link href={`/play/${w}/${c}/${r.id}`} className="stretched"><strong>{r.name}</strong></Link>
              <span className="above"><RenameButton level={{ worldId: w, campaignId: c, runId: r.id }} name={r.name} /></span>
              <span className="above"><Link href={`/worlds/${w}/campaigns/${c}/runs/${r.id}/characters`}>Characters</Link></span>
              <span className="above"><Link href={`/worlds/${w}/campaigns/${c}/runs/${r.id}/map`}>Map</Link></span>
              <span className="above"><Link href={`/worlds/${w}/campaigns/${c}/runs/${r.id}/discoveries`}>Discoveries</Link></span>
              <span className="above"><Link href={`/worlds/${w}/campaigns/${c}/runs/${r.id}/objectives`}>Objectives</Link></span>
              <span className="muted">{STATUS[r.state.status]} · {gameClock(r.state.gameTime)}</span>
              <span className="muted">{pinWords(r.pin.pinnedVersion, r.pin.latestVersion)}</span>
              {r.state.status !== "ended" && <UpdatePanel level={{ worldId: w, campaignId: c, runId: r.id }} pinned={r.pin.pinnedVersion} latest={r.pin.latestVersion} />}
            </span>
          </li>
        ))}
      </ul>
      <ActionForm action={newRun.bind(null, w, c)} className="inline">
        <input name="name" placeholder="Run name" aria-label="Run name" required maxLength={120} />
        <button type="submit">New run</button>
      </ActionForm>
    </section>
  );
}
