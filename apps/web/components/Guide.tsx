import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { GuideDrawer, GuideTab, type GuideStepView } from "@wanderlust/ui";
import { GUIDE_COOKIE } from "../lib/guideCookie";
import { GuideToggle } from "./GuideToggle";

/**
 * W1: the right-drawer guide on Home, New world and a world's pages. Its steps come from the data (lib/guide.ts);
 * hiding it is remembered in a cookie, so the next view opens with it hidden, drawn on the server without a flash.
 */
export async function Guide({ title, part, steps, action }: { title: string; part?: string; steps: GuideStepView[]; action?: ReactNode }) {
  const hidden = (await cookies()).get(GUIDE_COOKIE)?.value === "hidden";
  if (hidden) return <GuideTab className="hidden md:flex"><GuideToggle show /></GuideTab>;
  return <GuideDrawer className="hidden md:flex" title={title} part={part} steps={steps} action={action} hide={<GuideToggle />} />;
}
