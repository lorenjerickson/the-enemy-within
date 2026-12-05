/**
 * Where a page is (productization Phase 5b; docs/work-areas.md): a world, a campaign in it, or a run of that campaign,
 * all spelled out in the address (`/world/1`, `/world/1/campaign/2`, `/world/1/campaign/2/run/3`). Pages built once for
 * every level (the catalogue's) link and save relative to it.
 */
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";

export type Where = { world?: string; campaign?: string; run?: string };

/** A page's own address prefix, from its route's parameters. */
export const baseOf = (p: Where): string =>
  `/world/${p.world ?? 1}${p.campaign ? `/campaign/${p.campaign}${p.run ? `/run/${p.run}` : ""}` : ""}`;

/** In a server action: the address prefix of the page it was sent from (its referrer). */
export async function actionBase(): Promise<string> {
  const from = (await headers()).get("referer") ?? "";
  const m = /\/world\/(\d+)(?:\/campaign\/(\d+)(?:\/run\/(\d+))?)?/.exec(from);
  return m ? baseOf({ world: m[1], campaign: m[2], run: m[3] }) : "/world/1";
}

/** After a change: every page under the world (and its campaigns and runs) is rebuilt when next asked for. */
export const revalidateWorld = () => revalidatePath("/world/[world]", "layout");

/** Today's only run, for links from outside any run (the app's menu, a player's character page) until runs are real (P5b-5). */
export const RUN_ONE = "/world/1/campaign/1/run/1";

/** After a change in a run: its pages (and its session) are rebuilt when next asked for. */
export const revalidateRun = () => revalidatePath("/world/[world]/campaign/[campaign]/run/[run]", "layout");
