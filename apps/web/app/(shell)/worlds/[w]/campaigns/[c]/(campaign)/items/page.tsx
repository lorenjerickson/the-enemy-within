import { ItemsPage, type LibraryQuery } from "../../../../../../../../components/ItemsPage";
import { place } from "../../../../../../../../lib/scope";

export default async function CampaignItems({ params, searchParams }: { params: Promise<{ w: string; c: string }>; searchParams: Promise<LibraryQuery> }) {
  const { w, c } = await params;
  return <ItemsPage p={await place(w, c)} query={await searchParams} />;
}
