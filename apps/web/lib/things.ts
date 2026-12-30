import "server-only";
import type { HeldList, WorldsOwn } from "@wanderlust/contracts";
import { api, must } from "./api";

/** Everything a world has: what's in each of World's lists, then what was made where it lives; and the world itself, with its own fields, as one that has things too. */
export async function worldThings(w: string): Promise<{ lists: HeldList[]; own: WorldsOwn["own"]; all: HeldList[] }> {
  const holds = (await api()).world(w).holds, [lists, loose, { own }] = await Promise.all([holds.lists().then(must), holds.loose().then(must), holds.own().then(must)]);
  const have = [...lists, loose];
  // The world comes first: what it has itself is where the rest starts.
  return { lists, own, all: own ? [{ key: "", label: "", can: [{ ...own.of, onMap: false }], things: [{ ...own.thing, id: own.thing.id || "world" }] }, ...have] : have };
}
