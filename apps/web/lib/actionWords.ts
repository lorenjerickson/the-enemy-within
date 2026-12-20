/**
 * F6P5: the old Actions panel's Move and Run tiles (PickLock.tsx), out of combat. Search, Use, Interact, Assist, Hide
 * and Improvise come with F6d; Follow, Pursue and Evade with F6b4c (docs/spec/f6-parity.md, Deferred).
 */
export type WalkMode = "move" | "run" | null;

export const tileLabel = (id: "move" | "run") => (id === "move" ? "Move" : "Run");
/** What a tile says under its name: Move is "free" out of combat. */
export const tileNote = (id: "move" | "run", runningSpeed: number) => (id === "move" ? "free" : runningSpeed > 0 ? "" : "No running speed");
/** Its hover text, as the old one. */
export const tileTitle = (id: "move" | "run", runningSpeed: number) =>
  id === "move" ? "Move: click anywhere you've seen to walk there"
    : runningSpeed > 0 ? "Run: while it's on, clicking where to go runs there (your running speed) instead of walking" : "No running speed";
/** Pressing a tile: it turns on (the other off), or off if it was on; Run needs a running speed. */
export function pressTile(mode: WalkMode, id: "move" | "run", runningSpeed: number): WalkMode {
  if (id === "run" && runningSpeed <= 0) return mode;
  return mode === id ? null : id;
}
