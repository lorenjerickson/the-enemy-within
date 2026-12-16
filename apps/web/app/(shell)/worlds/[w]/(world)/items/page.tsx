import { ItemsPage } from "../../../../../../components/ItemsPage";
import { place } from "../../../../../../lib/scope";

export default async function WorldItems({ params }: { params: Promise<{ w: string }> }) {
  return <ItemsPage p={await place((await params).w)} />;
}
