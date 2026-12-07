import { services } from "@/lib/services";
import { campaignPin, latestCampaignVersion, latestWorldVersion } from "@/lib/db/versions";
import { publishCampaignVersion, updateCampaignPin } from "@/app/(app)/world/versionActions";

/** A campaign's overview (P5b-6a): its name, the version of its world it's built on (P5b-7a), and its own versions (P5b-7c). */
export default async function CampaignOverview({ params }: { params: Promise<{ campaign: string }> }) {
  const campaign = services.worlds.campaign(Number((await params).campaign))!;
  const world = services.worlds.world(campaign.worldId)!;
  const pin = campaignPin(campaign.id), latest = latestWorldVersion(world.id), mine = latestCampaignVersion(campaign.id);
  return (
    <section className="max-w-2xl space-y-2">
      <h2 className="text-xl font-semibold">{campaign.name}</h2>
      <div className="flex items-center gap-3 pt-2" data-world-pin>
        {pin !== undefined && <span className="text-sm">Built on {world.name} version {pin}</span>}
        {latest !== undefined && latest !== pin && (
          <form action={updateCampaignPin.bind(null, campaign.id, latest)}>
            <button className="btn btn-primary btn-sm">Update to version {latest}</button>
          </form>
        )}
      </div>
      {pin !== undefined && ( // a campaign publishes once it's built on a published world version (P5b-7c)
        <div className="flex items-center gap-3" data-campaign-version>
          <span className="text-sm">{mine === undefined ? "Not published yet" : `Latest version: ${mine}`}</span>
          <form action={publishCampaignVersion.bind(null, campaign.id)}>
            <button className="btn btn-primary btn-sm">Publish version</button>
          </form>
        </div>
      )}
    </section>
  );
}
