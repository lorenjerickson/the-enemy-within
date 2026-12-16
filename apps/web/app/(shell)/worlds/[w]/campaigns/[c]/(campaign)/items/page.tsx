import { ItemsPage } from "../../../../../../../../components/ItemsPage";
import { place } from "../../../../../../../../lib/scope";

export default async function CampaignItems({ params }: { params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  return <ItemsPage p={await place(w, c)} />;
}
