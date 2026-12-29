import { ItemPage } from "../../../../../../../components/ItemPage";
import { centuryPlace } from "../../../../../../../lib/scope";

export default async function WorldItem({ params }: { params: Promise<{ w: string; id: string }> }) {
  const { w, id } = await params;
  return <ItemPage p={await centuryPlace(w)} id={id} />;
}
