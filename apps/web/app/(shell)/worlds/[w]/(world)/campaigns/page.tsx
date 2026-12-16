import Link from "next/link";
import { api, must } from "../../../../../../lib/api";
import { ActionForm } from "../../../../../../components/ActionForm";
import { newCampaign } from "../../../../../drafts-actions";
import { UpdatePanel } from "../../../../../../components/F1Controls";

/**
 * A world's campaigns as larger cards (Loren, 2026-12-11). The image is a crop of the level where play begins, else
 * the top-level location, else a solid background; maps arrive with F4, so for now it's always the background.
 */
export default async function Campaigns({ params }: { params: Promise<{ w: string }> }) {
  const { w } = await params;
  const campaigns = await must(await (await api()).world(w).campaigns());
  return (
    <section>
      {campaigns.length === 0 && <p className="muted">No campaigns yet.</p>}
      <ul className="cards large">
        {campaigns.map((c) => (
          <li key={c.id} className="card campaign">
            <span className="picture backdrop" aria-hidden />
            <span className="card-body">
              <Link href={`/worlds/${w}/campaigns/${c.id}/items`} className="stretched"><strong>{c.name}</strong></Link>
              <span className="muted">{c.pinnedVersion ? `Pinned to version ${c.pinnedVersion}` : "Not pinned yet"}</span>
              <UpdatePanel level={{ worldId: w, campaignId: c.id }} pinned={c.pinnedVersion} latest={c.latestVersion} />
            </span>
          </li>
        ))}
      </ul>
      <ActionForm action={newCampaign.bind(null, w)} className="inline">
        <input name="name" placeholder="Campaign name" aria-label="Campaign name" required maxLength={120} />
        <button type="submit">New campaign</button>
      </ActionForm>
    </section>
  );
}
