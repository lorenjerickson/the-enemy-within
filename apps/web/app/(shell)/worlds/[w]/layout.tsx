import type { ReactNode } from "react";
import { noteOpened } from "../../../f1-actions";
import { api } from "../../../../lib/api";
import { SystemListsProvider } from "../../../../components/SystemLists";

/** A world's pages: opening one marks the world last opened (F1). Its shell is in (world)/layout.tsx. */
export default async function WorldLayout({ children, params }: { children: ReactNode; params: Promise<{ w: string }> }) {
  const { w } = await params;
  const [, lists] = await Promise.all([noteOpened({ worldId: w }), (await api()).world(w).lists()]);
  // V3b: the GM's editors choose damage types, durations and what modifiers change from the world's system.
  return <SystemListsProvider lists={lists.ok ? lists.value : null}>{children}</SystemListsProvider>;
}
