import Link from "next/link";
import { gameClock } from "@wanderlust/contracts";
import { api, must } from "../../../../../../lib/api";
import { STATUS } from "../../../../../../lib/runWords";
import { ActionForm } from "../../../../../../components/ActionForm";
import { newRun } from "../../../../../run-actions";

/**
 * A campaign's runs as large cards (G4). The image (Loren, 2026-12-11) is a capture of the map at the last session's
 * end, else the level the characters were on then, else the location's starting level, else a solid background; maps
 * and tokens come with F4 and F6, so for now it's always the background.
 */
export default async function Runs({ params }: { params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  const runs = await must(await (await api()).world(w).campaign(c).runs());
  return (
    <section>
      {runs.length === 0 && <p className="muted">No runs yet.</p>}
      <ul className="cards large">
        {runs.map((r) => (
          <li key={r.id}>
            <Link href={`/play/${w}/${c}/${r.id}`} className="card">
              {r.image ? <img className="picture" src={r.image} alt="" /> : <span className="picture backdrop" aria-hidden />}
              <span className="card-body">
                <strong>{r.name}</strong>
                <span className="muted">{STATUS[r.state.status]} · {gameClock(r.state.gameTime)}</span>
              </span>
            </Link>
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
