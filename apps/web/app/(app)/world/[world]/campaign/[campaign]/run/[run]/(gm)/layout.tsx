import Link from "next/link";
import ScopeBar from "@/app/(app)/ScopeBar";
import type { ReactNode } from "react";
import { requireGm } from "@/lib/auth";
import { services } from "@/lib/services";
import { baseOf } from "@/lib/where";

/** The Run area for its GM (P5b-3): running and preparing between sessions. Reached from the dashboard. */
const RUN_NAV = [
  { href: "", label: "Overview" },
  { href: "/characters", label: "Characters" },
  { href: "/sessions", label: "Sessions" },
];

export default async function RunGmLayout({ children, params }: { children: ReactNode; params: Promise<{ world: string; campaign: string; run: string }> }) {
  await requireGm();
  const p = await params, base = baseOf(p);
  const world = services.worlds.world(Number(p.world))!, campaign = services.worlds.campaign(Number(p.campaign))!, run = services.worlds.run(Number(p.run))!;
  return (
    <div className="space-y-4">
      <div className="text-sm opacity-70"><Link href="/" className="link link-hover">Dashboard</Link> › {world.name} › {campaign.name} › {run.name}</div>
      <ScopeBar level="run" />
      <div className="flex gap-8 in-data-focus:gap-0">
        <ul className="menu bg-base-200 rounded-box w-48 shrink-0 in-data-focus:hidden">
          {RUN_NAV.map((n) => <li key={n.href}><Link href={`${base}${n.href}`}>{n.label}</Link></li>)}
        </ul>
        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
