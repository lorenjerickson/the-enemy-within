import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@wanderlust/ui";
import { HeldEditor } from "../../../../../../components/HeldEditor";
import { asking } from "../../../../../../lib/asking";
import { api, must } from "../../../../../../lib/api";
import { picksFor } from "../../../../../../lib/held";
import { place, worldMedia } from "../../../../../../lib/scope";

/** World's own fields, as its system's World entity has them, filled in for this world. */
export default async function WorldFieldsPage({ params }: { params: Promise<{ w: string }> }) {
  const { w } = await params, p = await place(w), holds = (await api()).world(w).holds;
  const [{ own }, lists] = await Promise.all([holds.own().then(must), holds.lists().then(must)]);
  if (!own) notFound();
  const [ask, media] = await Promise.all([asking(w, own.of.blanks, lists), own.of.blanks.some((b) => b.type === "media" || b.type === "condition") ? worldMedia(w) : []]);
  return (
    <section className="flex flex-col gap-4">
      <Link href={p.base} className="inline-flex items-center gap-1 text-small text-fg-muted no-underline hover:text-fg"><Icon name="back" /> {p.worldName}</Link>
      <HeldEditor worldId={w} here={p.base} list={null} of={own.of} initial={own.thing} picks={picksFor(lists, own.of.blanks)} media={media} asking={ask} pickedBy={[]} />
    </section>
  );
}
