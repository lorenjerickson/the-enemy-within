import { ItemPage } from "../../../../../../../../../components/ItemPage";
import { place } from "../../../../../../../../../lib/scope";

export default async function CampaignItem({ params }: { params: Promise<{ w: string; c: string; id: string }> }) {
  const { w, c, id } = await params;
  return <ItemPage p={await place(w, c)} id={id} />;
}
