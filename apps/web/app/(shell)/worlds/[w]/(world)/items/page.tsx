import { ItemsPage, type LibraryQuery } from "../../../../../../components/ItemsPage";
import { centuryPlace } from "../../../../../../lib/scope";

export default async function WorldItems({ params, searchParams }: { params: Promise<{ w: string }>; searchParams: Promise<LibraryQuery> }) {
  return <ItemsPage p={await centuryPlace((await params).w)} query={await searchParams} />;
}
