import { ItemsPage, type LibraryQuery } from "../../../../../../components/ItemsPage";
import { place } from "../../../../../../lib/scope";

export default async function WorldItems({ params, searchParams }: { params: Promise<{ w: string }>; searchParams: Promise<LibraryQuery> }) {
  return <ItemsPage p={await place((await params).w)} query={await searchParams} />;
}
