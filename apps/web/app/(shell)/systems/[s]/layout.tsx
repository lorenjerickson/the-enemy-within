import type { ReactNode } from "react";
import { api, must } from "../../../../lib/api";
import { AreaBody, AreaNav } from "../../../../components/Shell";
import { Guide } from "../../../../components/Guide";
import { MAKE_A_SYSTEM_TITLE, systemSteps } from "../../../../lib/guide";
import type { Item } from "../../../../lib/nav";

const nice = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** V1 (Figma "Make a system of my own", frame 2): a system's own view: its kinds on the left, the guide on the right. */
export default async function SystemArea({ children, params }: { children: ReactNode; params: Promise<{ s: string }> }) {
  const { s } = await params;
  const sys = await must(await (await api()).designer.system(s));
  const items: Item[] = sys.kinds.map((k) => ({ key: k.id, label: k.name, icon: k.id === "character" ? "user" : "box", href: `/systems/${s}/kinds/${k.id}`, under: [`/systems/${s}/kinds/${k.id}`] }));
  // V2: the rules I wrote, and the system's sandbox (Try it).
  items.push({ key: "add-kind", label: "Add a kind", icon: "plus", href: `/systems/${s}/kinds/new`, under: [`/systems/${s}/kinds/new`] });
  // V3b (frame 9): the system's own lists, after the kinds: a list serves several kinds, so it sits under none.
  items.push({ key: "lists", label: "Lists", icon: "list", href: `/systems/${s}/lists`, under: [`/systems/${s}/lists`] });
  for (const r of sys.written) items.push({ key: `rule:${r.id}`, label: r.name, icon: "scroll", href: `/systems/${s}/rules/${encodeURIComponent(r.id)}`, under: [`/systems/${s}/rules/${encodeURIComponent(r.id)}`] });
  items.push({ key: "sandbox", label: "Try it (sandbox)", icon: "flask", href: `/systems/${s}/sandbox`, under: [`/systems/${s}/sandbox`] });
  const tags = Object.fromEntries([...sys.kinds.filter((k) => k.platform).map((k) => [k.id, "Platform"]), ...sys.written.map((r) => [`rule:${r.id}`, !r.examples ? "No examples" : r.passing === r.examples ? "Proven" : `${r.passing} of ${r.examples}`])]);
  return (
    <>
      <AreaBody nav={<AreaNav label="Kinds" title={`${sys.name} (my system)`} subtitle="System" back={{ label: "All systems", href: "/systems" }} items={items} tags={tags} />}>
        {children}
      </AreaBody>
      <Guide title={MAKE_A_SYSTEM_TITLE} steps={systemSteps(true, sys.written)} />
    </>
  );
}
