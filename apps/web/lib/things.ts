import "server-only";
import type { HeldList, ScopeRef, WorldsOwn } from "@wanderlust/contracts";
import { api, must } from "./api";

/** What a world holds, or a campaign's own copy of it. */
export const holdsOf = async (at: ScopeRef) => { const world = (await api()).world(at.worldId); return at.campaignId ? world.campaign(at.campaignId).holds : world.holds; };
/**
 * Everything a world has: what's in each of World's lists, then what was made where it lives; and the world itself, with its
 * own fields, as one that has things too. A campaign has all that of its copy, and what's Campaign's the same way.
 */
export async function worldThings(at: ScopeRef): Promise<{ lists: HeldList[]; own: WorldsOwn["own"]; campaign: WorldsOwn["campaign"]; all: HeldList[] }> {
  const holds = await holdsOf(at), [lists, loose, { own, campaign }] = await Promise.all([holds.lists().then(must), holds.loose().then(must), holds.own().then(must)]);
  const itself = (x: WorldsOwn["own"], id: string): HeldList[] => (x ? [{ key: "", label: "", can: [{ ...x.of, onMap: false }], things: [{ ...x.thing, id: x.thing.id || id }] }] : []);
  // The world comes first: what it has itself is where the rest starts. A campaign only points at what's somewhere else already.
  return { lists, own, campaign, all: [...itself(own, "world"), ...lists, ...itself(campaign, "campaign"), loose] };
}
