/**
 * Level links (structure kind "staircase"): an area that leads to another level. Pure rules. A link is the rectangle
 * drawn, in feet, at the size it's drawn (G1, Loren: "if the stairs on a map are not drawn to scale with the rest of the
 * map… then that's on the map image, not the engine"); a point is a token's centre, in feet.
 */

export interface LevelLink {
  id: number;
  kind: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  targetLevelId: number | null;
  targetName?: string | null;
}

type Spot = { x: number; y: number }; // a token's centre, feet

/** Whether a token whose centre is here stands in the link. */
export function inLink(l: LevelLink, at: Spot): boolean {
  return at.x >= Math.min(l.x1, l.x2) && at.x <= Math.max(l.x1, l.x2) && at.y >= Math.min(l.y1, l.y2) && at.y <= Math.max(l.y1, l.y2);
}

/** The level link a step comes into (from outside it), if any. */
export function linkEntered(links: LevelLink[], from: Spot, to: Spot): LevelLink | undefined {
  return links.find((l) => l.kind === "staircase" && l.targetLevelId !== null && inLink(l, to) && !inLink(l, from));
}

/**
 * Where a token taking a link from `fromLevelId` arrives on the target level: the middle of the link there that leads
 * back. Null when there's none: levels are shaped differently, so the same spot may be outside the other level's
 * walls; links go both ways, each drawn where the way is on its own level (Loren, 2026-12-04).
 */
export function arrivalSpot(fromLevelId: number, targetLinks: LevelLink[]): Spot | null {
  const back = targetLinks.find((l) => l.kind === "staircase" && l.targetLevelId === fromLevelId);
  return back ? { x: (back.x1 + back.x2) / 2, y: (back.y1 + back.y2) / 2 } : null;
}
