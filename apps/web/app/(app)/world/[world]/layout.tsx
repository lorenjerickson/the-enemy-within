import Link from "next/link";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireGm } from "@/lib/auth";
import { services } from "@/lib/services";

/** The World area (P5b-2a; docs/work-areas.md): authoring a world's definitions. Reached from the dashboard. */
const WORLD_NAV = [
  { href: "", label: "Overview" },
  { href: "/items", label: "Items" },
  { href: "/bestiary", label: "Bestiary" },
  { href: "/professions", label: "Professions" },
  { href: "/effects", label: "Effects" },
  { href: "/scripts", label: "Scripts" },
];

export default async function WorldLayout({ children, params }: { children: ReactNode; params: Promise<{ world: string }> }) {
  await connection();
  await requireGm();
  const { world: id } = await params;
  const world = /^\d+$/.test(id) ? services.worlds.world(Number(id)) : undefined;
  // Until world ownership reaches storage (P5b-4) there's only World 1: everything here is its.
  if (!world || world.id !== 1) notFound();
  return (
    <div className="space-y-4">
      <div className="text-sm opacity-70"><Link href="/" className="link link-hover">Dashboard</Link> › {world.name}</div>
      <div className="flex gap-8 in-data-focus:gap-0">
        <ul className="menu bg-base-200 rounded-box w-48 shrink-0 in-data-focus:hidden">
          {WORLD_NAV.map((n) => (
            <li key={n.href}><Link href={`/world/${world.id}${n.href}`}>{n.label}</Link></li>
          ))}
          <li><Link href="/campaign/locations">Locations</Link></li>
        </ul>
        <div className="flex-1">{children}</div>
      </div>
    </div>
  );
}
