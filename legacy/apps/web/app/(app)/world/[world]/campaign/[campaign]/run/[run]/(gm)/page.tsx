import { baseOf, type Where } from "@/lib/where";
import { runScopeOf } from "@/lib/runScope";
import Link from "next/link";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { currentScope, services } from "@/lib/services";
import CampaignImport from "@/app/(app)/campaign/CampaignImport";
import { latestCampaignVersion, runCampaignPin } from "@/lib/db/versions";
import { updateRunPin } from "@/app/(app)/world/versionActions";

export default async function CampaignOverview({ params }: { params: Promise<Where> }) {
  const where = await params, base = baseOf(where);
  await connection();
  await requireGm();
  const s = services.maps.partyStart(currentScope()), lv = s && services.maps.level(currentScope(), s.levelId);
  const start = s && lv ? { locationId: lv.locationId, levelId: s.levelId, location: services.maps.location(currentScope(), lv.locationId)?.name ?? "?", level: lv.name } : undefined;
  const scope = runScopeOf(where), run = services.worlds.run(scope.runId), campaign = run && services.worlds.campaign(run.campaignId);
  const pin = run && runCampaignPin(run.id), latest = campaign && latestCampaignVersion(campaign.id);
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Overview</h2>
      {run && campaign && (pin !== undefined || latest !== undefined) && ( // the campaign version it plays (P5b-7c)
        <div className="flex items-center gap-3" data-campaign-pin>
          {pin !== undefined && <span className="text-sm">Built on {campaign.name} version {pin}</span>}
          {latest !== undefined && latest !== pin && (
            <form action={updateRunPin.bind(null, scope, latest)}>
              <button className="btn btn-primary btn-sm">Update to version {latest}</button>
            </form>
          )}
        </div>
      )}
      <div className="text-sm" data-party-start>
        <span className="font-semibold">Party starts at: </span>
        {start ? (
          <Link className="link" href={`/world/1/locations/${start.locationId}?level=${start.levelId}`}>
            {start.location} › {start.level}
          </Link>
        ) : (
          <span className="opacity-60">not set — open a location's map, Tokens layer, and mark the start area.</span>
        )}
      </div>
      <section className="space-y-2 rounded-box bg-base-200 p-4 text-sm max-w-2xl" data-campaign-archive>
        <h3 className="font-semibold">Move the campaign to another server</h3>
        <p className="opacity-70">
          Export downloads everything except session data (game nights and their log, pings, rolls in progress, round
          plans, encounters): locations and maps, characters, creatures, items, professions, story, scripts and triggers,
          player accounts, and all uploaded images and sounds. Import it on the other server.
        </p>
        <a href="/campaign/export" className="btn btn-sm btn-primary" download>Export campaign (.zip)</a>
        <CampaignImport />
        <p className="text-xs opacity-60">Importing replaces this server's campaign and player accounts and logs everyone out; log in again with an account from the export.</p>
      </section>
    </div>
  );
}
