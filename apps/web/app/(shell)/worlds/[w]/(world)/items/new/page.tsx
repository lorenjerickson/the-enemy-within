import { ItemPage } from "../../../../../../../components/ItemPage";
import { centuryPlace } from "../../../../../../../lib/scope";

export default async function NewWorldItem({ params }: { params: Promise<{ w: string }> }) {
  return <ItemPage p={await centuryPlace((await params).w)} id={null} />;
}
