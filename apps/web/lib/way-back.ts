import type { HeldThing, ScopeRef } from "@wanderlust/contracts";
import { addHeld, type Answer } from "../app/holds-actions";
import { downOf } from "./level-scale";
import { fitted, type Back } from "./level-ways";

/** Puts the way back where the way here is, or as near as it fits on that level's picture. */
export async function putBack(scope: ScopeRef, b: Back): Promise<Answer<HeldThing>> {
  const size = b.url ? await new Promise<{ width: number; height: number } | null>((done) => { const i = new Image(); i.onload = () => done({ width: i.naturalWidth, height: i.naturalHeight }); i.onerror = () => done(null); i.src = b.url!; }) : null;
  return addHeld(scope, { in: b.in, is: b.is, values: size && b.across ? fitted(b, b.across, downOf(b.across, size)) : b.values });
}
