import type { ReactNode } from "react";
import { noteOpened } from "../../../f1-actions";

/** A world's pages: opening one marks the world last opened (F1). Its shell is in (world)/layout.tsx. */
export default async function WorldLayout({ children, params }: { children: ReactNode; params: Promise<{ w: string }> }) {
  const { w } = await params;
  await noteOpened({ worldId: w });
  return <>{children}</>;
}
