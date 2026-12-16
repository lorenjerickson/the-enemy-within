import { ItemPage } from "../../../../../../../../../components/ItemPage";
import { place } from "../../../../../../../../../lib/scope";

export default async function NewCampaignItem({ params }: { params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  return <ItemPage p={await place(w, c)} id={null} />;
}
