import { ItemPage } from "../../../../../../../components/ItemPage";
import { place } from "../../../../../../../lib/scope";

export default async function WorldItem({ params }: { params: Promise<{ w: string; id: string }> }) {
  const { w, id } = await params;
  return <ItemPage p={await place(w)} id={id} />;
}
