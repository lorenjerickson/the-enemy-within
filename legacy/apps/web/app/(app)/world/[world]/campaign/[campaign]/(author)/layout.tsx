import Link from "next/link";
import ScopeBar from "@/app/(app)/ScopeBar";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { services } from "@/lib/services";

/**
 * The Campaign area (P5b-6a; docs/work-areas.md): what a campaign adds to its world. The catalogue pages are the World
 * area's, built once (app/(app)/_catalogue): here they list the world's entries too, read-only, beside the campaign's own.
 * Story and players are still the old Campaign section's pages.
 */
const CAMPAIGN_NAV = [
  { href: "", label: "Overview" },
  { href: "/campaign/story", label: "Story", old: true },
  { href: "/characters", label: "Characters" },
  { href: "/campaign/players", label: "Players", old: true },
  { href: "/items", label: "Items" },
  { href: "/bestiary", label: "Bestiary" },
  { href: "/professions", label: "Professions" },
  { href: "/effects", label: "Effects" },
  { href: "/scripts", label: "Scripts" },
  { href: "/locations", label: "Locations" },
];

export default async function CampaignLayout({ children, params }: { children: ReactNode; params: Promise<{ world: string; campaign: string }> }) {
  await connection();
  await requireGm();
  const { world: w, campaign: c } = await params;
  const world = /^\d+$/.test(w) ? services.worlds.world(Number(w)) : undefined;
  const campaign = /^\d+$/.test(c) ? services.worlds.campaign(Number(c)) : undefined;
  if (!world || !campaign || campaign.worldId !== world.id) notFound();
  const base = `/world/${world.id}/campaign/${campaign.id}`;
  return (
    <div className="space-y-4">
      <div className="text-sm opacity-70">
        <Link href="/" className="link link-hover">Dashboard</Link> › <Link href={`/world/${world.id}`} className="link link-hover">{world.name}</Link> › {campaign.name}
      </div>
      <ScopeBar level="campaign" />
      <div className="flex gap-8 in-data-focus:gap-0">
        <ul className="menu bg-base-200 rounded-box w-48 shrink-0 in-data-focus:hidden">
          {CAMPAIGN_NAV.map((n) => (
            <li key={n.href}><Link href={n.old ? n.href : `${base}${n.href}`}>{n.label}</Link></li>
          ))}
        </ul>
        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
