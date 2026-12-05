import { services } from "@/lib/services";

/** A campaign's overview (P5b-6a): its name for now. */
export default async function CampaignOverview({ params }: { params: Promise<{ campaign: string }> }) {
  const campaign = services.worlds.campaign(Number((await params).campaign))!;
  return (
    <section className="max-w-2xl space-y-2">
      <h2 className="text-xl font-semibold">{campaign.name}</h2>
    </section>
  );
}
