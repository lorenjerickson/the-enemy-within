import { services } from "@/lib/services";
import { campaignPin, latestWorldVersion } from "@/lib/db/versions";
import { updateCampaignPin } from "@/app/(app)/world/versionActions";

/** A campaign's overview (P5b-6a): its name, and the version of its world it's built on (P5b-7a). */
export default async function CampaignOverview({ params }: { params: Promise<{ campaign: string }> }) {
  const campaign = services.worlds.campaign(Number((await params).campaign))!;
  const world = services.worlds.world(campaign.worldId)!;
  const pin = campaignPin(campaign.id), latest = latestWorldVersion(world.id);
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
    </section>
  );
}
