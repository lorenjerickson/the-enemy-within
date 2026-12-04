import { FOG_SIGHT_FT, inFog } from "@/lib/levelHazards";
import { blindRangeOf } from "@tew/engine/effects";
import { getIllumination } from "@/lib/db/maps";
import { listStructures } from "@/lib/structures";
import { listHidden } from "@/lib/db/tokens";
import { listTokens } from "@/lib/tokens";
import { listLights } from "@/lib/mapThings";
import { allegianceOf, relation } from "@/lib/sides";
import { blockingSegments, insidePolygon, visibilityPolygon } from "@/lib/visibility";
import { seesThem } from "@tew/engine/effects";
import { sensesOf } from "@/lib/creatureChanges";
import { brightEnough, litAt } from "@/lib/light";

/** How far anyone can see (grid units), as on players' maps. */
export const SIGHT = 500;

/** Whether a spot on a level is lit (its overall light, or a light source reaching it past walls). */
export function litOn(levelId: number): (p: { col: number; row: number }) => boolean {
  const illumination = getIllumination(levelId), lights = listLights(levelId), walls = blockingSegments(listStructures(levelId));
  return (p) => litAt({ x: p.col + 0.5, y: p.row + 0.5 }, illumination, lights, walls);
}

/** Whether a token can see a spot (grid units) where it stands: walls, its senses, the light, fog. */
export function seesSpot(levelId: number, tokenId: number, p: { x: number; y: number }): boolean {
  const t = listTokens(levelId).find((x) => x.id === tokenId);
  if (!t) return false;
  const me = sensesOf(tokenId, levelId), walls = blockingSegments(listStructures(levelId)), from = { x: t.col + 0.5, y: t.row + 0.5 };
  if (!insidePolygon(p, visibilityPolygon(from, me.blind ? me.blindRange : SIGHT, walls))) return false;
  if (inFog(levelId, p) && Math.hypot(p.x - from.x, p.y - from.y) > blindRangeOf(FOG_SIGHT_FT)) return false;
  return me.blind || brightEnough(from, p, me.darkvision, getIllumination(levelId), listLights(levelId), walls);
}

/**
 * The tokens on a level that someone at `at` could see (never someone hidden from their side: Hide) (walls and closed doors block sight), not counting `self`.
 * With `self`: their senses count (blind: only within 5 ft; in the dark: only what's lit or within their darkvision;
 * the invisible only if they see invisible things; with `unseenToo`, anyone in their line of sight counts: someone in
 * the dark or invisible can still be aimed at, with disadvantage, by guessing).
 */
export function seenFrom(levelId: number, at: { col: number; row: number }, self?: number, opts: { unseenToo?: boolean; ignoreHidden?: boolean } = {}): Set<number> {
  const me = self !== undefined ? sensesOf(self, levelId) : undefined;
  const walls = blockingSegments(listStructures(levelId)), from = { x: at.col + 0.5, y: at.row + 0.5 };
  const seen = visibilityPolygon(from, me?.blind ? me.blindRange : SIGHT, walls);
  const illumination = getIllumination(levelId), lights = listLights(levelId);
  const tokens = listTokens(levelId), hidden = listHidden(levelId);
  const mine = self !== undefined ? tokens.find((t) => t.id === self) : undefined, side = mine ? allegianceOf(mine) : undefined;
  return new Set(
    tokens
      .filter((t) => {
        const p = { x: t.col + 0.5, y: t.row + 0.5 };
        if (t.id === self || !insidePolygon(p, seen)) return false;
        if (side && !opts.ignoreHidden && hidden.has(t.id) && relation(side, allegianceOf(t)) !== "friendly") return false; // hidden from them (not even a guess)
        if (inFog(levelId, p) && Math.hypot(p.x - from.x, p.y - from.y) > blindRangeOf(FOG_SIGHT_FT)) return false; // in fog: lost to sight beyond 15 ft
        if (!me) return true;
        if (opts.unseenToo) return true; // there, if unseen (in the dark, or invisible): a guess
        if (!me.blind && !brightEnough(from, p, me.darkvision, illumination, lights, walls)) return false; // too dark to make out
        return seesThem(me, sensesOf(t.id, levelId));
      })
      .map((t) => t.id),
  );
}
