import { ItemPage } from "../../../../../../../components/ItemPage";
import { place } from "../../../../../../../lib/scope";

export default async function NewWorldItem({ params }: { params: Promise<{ w: string }> }) {
  return <ItemPage p={await place((await params).w)} id={null} />;
}
