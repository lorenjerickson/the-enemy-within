import { WorldFieldsPage } from "../../../../../../../../components/HeldPages";

/** Campaign's own fields. */
export default async function CampaignFields({ params }: { params: Promise<{ w: string; c: string }> }) {
  return <WorldFieldsPage params={params} campaign />;
}
