import type { ReactNode } from "react";
import { noteOpened } from "../../../../../f1-actions";

/** A campaign's pages: opening one marks it last opened (F1). Its shell is in (campaign)/layout.tsx. */
export default async function CampaignLayout({ children, params }: { children: ReactNode; params: Promise<{ w: string; c: string }> }) {
  const { w, c } = await params;
  await noteOpened({ worldId: w, campaignId: c });
  return <>{children}</>;
}
