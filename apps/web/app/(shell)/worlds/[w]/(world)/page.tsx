import Link from "next/link";
import { Card, CardGrid, DetailList, DetailRow, SectionLabel, buttonClasses } from "@wanderlust/ui";
import { api } from "../../../../../lib/api";
import { worldNav } from "../../../../../lib/nav";

/**
 * A world's overview (U3, Q3; Figma World · Overview, light): what the world holds, each area's count opening it,
 * its latest version and its campaigns. Figma's health checks and findings wait.
 */
export default async function WorldOverview({ params }: { params: Promise<{ w: string }> }) {
  const { w } = await params;
  const world = (await api()).world(w);
  const [counts, versions] = await Promise.all([world.counts(), world.versions()]);
  const n = counts.ok ? counts.value : {};
  const latest = versions.ok ? versions.value[0] : undefined;
  return (
    <>
      <section className="flex flex-col gap-3">
        <SectionLabel>What&apos;s in this world</SectionLabel>
        <CardGrid label="Areas" className="md:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
          {worldNav(w).map((i) => (
            <Card key={i.key} link={Link} href={i.href} glyph={i.icon} title={i.label} description={n[i.key] === undefined ? undefined : `${n[i.key]} ${n[i.key] === 1 ? "thing" : "things"}`} />
          ))}
        </CardGrid>
      </section>
      <section className="flex flex-col gap-3">
        <SectionLabel action={<Link href={`/worlds/${w}/versions`} className={buttonClasses("ghost")}>All versions</Link>}>Versions</SectionLabel>
        <DetailList>
          <DetailRow label="Latest">{latest ? `Version ${latest.number}${latest.note ? `: ${latest.note}` : ""}` : "Not published yet"}</DetailRow>
          <DetailRow label="Published">{latest ? new Date(latest.publishedAt).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" }) : "—"}</DetailRow>
        </DetailList>
      </section>
    </>
  );
}
