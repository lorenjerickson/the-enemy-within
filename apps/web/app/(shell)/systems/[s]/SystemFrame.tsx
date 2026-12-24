"use client";
import { usePathname } from "next/navigation";
import type { SystemView } from "@wanderlust/contracts";
import type { ReactNode } from "react";

import { AreaBody, AreaNav } from "../../../../components/Shell";

import type { Item } from "../../../../lib/nav";

const nice = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** V1 (Figma "Make a system of my own", frame 2): a system's own view: its kinds on the left, the guide on the right. */
export default function SystemFrame({ children, sys, guide }: { children: ReactNode; sys: SystemView; guide: ReactNode }) {
  const s = sys.id;
  if (usePathname() === `/systems/${s}`) return children;
  const items: Item[] = sys.kinds.map((k) => ({
    key: k.id,
    label: k.name,
    icon: k.id === "character" ? "user" : "box",
    href: `/systems/${s}/kinds/${k.id}`,
    under: [`/systems/${s}/kinds/${k.id}`],
  }));
  items.unshift({ key: "graph", label: "System diagram", icon: "box", href: `/systems/${s}`, under: [] });
  // V2: the rules I wrote, and the system's sandbox (Try it).
  items.push({
    key: "add-kind",
    label: "Add a kind",
    icon: "plus",
    href: `/systems/${s}/kinds/new`,
    under: [`/systems/${s}/kinds/new`],
  });
  // V3b (frame 9): the system's own lists, after the kinds: a list serves several kinds, so it sits under none.
  items.push({ key: "lists", label: "Lists", icon: "list", href: `/systems/${s}/lists`, under: [`/systems/${s}/lists`] });
  for (const r of sys.written)
    items.push({
      key: `rule:${r.id}`,
      label: r.name,
      icon: "scroll",
      href: `/systems/${s}/rules/${encodeURIComponent(r.id)}`,
      under: [`/systems/${s}/rules/${encodeURIComponent(r.id)}`],
    });
  items.push({
    key: "sandbox",
    label: "Try it (sandbox)",
    icon: "flask",
    href: `/systems/${s}/sandbox`,
    under: [`/systems/${s}/sandbox`],
  });
  const tags = Object.fromEntries([
    ...sys.kinds.filter((k) => k.platform).map((k) => [k.id, "Platform"]),
    ...sys.written.map((r) => [
      `rule:${r.id}`,
      !r.examples ? "No examples" : r.passing === r.examples ? "Proven" : `${r.passing} of ${r.examples}`,
    ]),
  ]);
  return (
    <>
      <AreaBody
        nav={
          <AreaNav
            label="Kinds"
            title={`${sys.name} (my system)`}
            subtitle="System"
            back={{ label: "All systems", href: "/systems" }}
            items={items}
            tags={tags}
          />
        }
      >
        {children}
      </AreaBody>
      {guide}
    </>
  );
}
