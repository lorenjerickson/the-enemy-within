/**
 * A level's scale and measuring on its map (F4a, M36). A map is an uploaded image; the GM says how big something on it
 * is by fitting the scale marker (a circle so many feet across) over it, and the level keeps pixels of the image per
 * foot. Positions are in the image's own pixels; distances come out in feet. Pure: no screen, no data.
 */

export type Point = { x: number; y: number };

/** Pixels of the image per foot, from the marker's diameter in image pixels and how many feet across it stands for. */
export function scaleFromMarker(diameterPx: number, feet: number): number | null {
  if (!(diameterPx > 0) || !(feet > 0)) return null;
  return diameterPx / feet;
}

/** The marker's diameter in image pixels for a scale, so a saved scale shows as the marker that set it. */
export function markerDiameter(pixelsPerFoot: number, feet: number): number {
  return pixelsPerFoot * feet;
}

/** Feet between two points of the image, at its scale. */
export function feetBetween(a: Point, b: Point, pixelsPerFoot: number): number {
  return Math.hypot(b.x - a.x, b.y - a.y) / pixelsPerFoot;
}

/** A distance as the map shows it: whole feet from 10 up, else to one decimal ("7.5 ft", "42 ft"). */
export function feetLabel(feet: number): string {
  const shown = feet >= 10 ? Math.round(feet) : Math.round(feet * 10) / 10;
  return `${shown} ft`;
}

/** The map's size in feet, from the image's size in pixels; a level with no image is 100 ft by 100 ft. */
export function mapFeet(image: { width: number; height: number } | null, pixelsPerFoot: number | null): { width: number; height: number } | null {
  if (!image) return { width: 100, height: 100 };
  if (!pixelsPerFoot) return null;
  return { width: image.width / pixelsPerFoot, height: image.height / pixelsPerFoot };
}
