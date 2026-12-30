import "server-only";
import type { HeldList, ScopeRef, WorldsOwn } from "@wanderlust/contracts";
import { api, must } from "./api";

/** What a world holds, or a campaign's own copy of it. */
export const holdsOf = async (at: ScopeRef) => { const world = (await api()).world(at.worldId); return at.campaignId ? world.campaign(at.campaignId).holds : world.holds; };
/** Everything a world has: what's in each of World's lists, then what was made where it lives; and the world itself, with its own fields, as one that has things too. */
export async function worldThings(at: ScopeRef): Promise<{ lists: HeldList[]; own: WorldsOwn["own"]; all: HeldList[] }> {
  const holds = await holdsOf(at), [lists, loose, { own }] = await Promise.all([holds.lists().then(must), holds.loose().then(must), holds.own().then(must)]);
  const have = [...lists, loose];
  // The world comes first: what it has itself is where the rest starts.
  return { lists, own, all: own ? [{ key: "", label: "", can: [{ ...own.of, onMap: false }], things: [{ ...own.thing, id: own.thing.id || "world" }] }, ...have] : have };
}
