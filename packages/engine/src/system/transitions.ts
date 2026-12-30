/**
 * Where one comes out who takes a Level Transition (Loren, 2026-12-30). One that goes both ways comes out at the one on the
 * other level that leads back: the nearest, when there are several. When there's none the way back is missing, and only the
 * GM can say where it goes, since what's on the other level may be in the way. One way, and it's the same position there.
 */
export type Spot = { x: number; y: number };
/** What the engine reads a field of one for: the level it's on, the one it leads to, and whether it goes both ways. */
export type LeadsField = "from" | "to" | "both";
/** One of them: the level it's on, the one it leads to and its middle, each when it has one. */
export type Transition = { id: string; on: string; to: string | null; both: boolean; at: Spot | null };
/** `by`: the one it comes out at. */
export type Out = { at: Spot; by?: string } | "missing";

/** Nothing when it doesn't lead anywhere yet, or isn't anywhere itself. */
export function comesOut(t: Transition, all: Transition[]): Out | null {
  if (!t.to || !t.at) return null;
  if (!t.both) return { at: t.at };
  const from = t.at, far = (p: Spot) => Math.hypot(p.x - from.x, p.y - from.y);
  // One that's only one way isn't come out of, so it isn't a way back.
  const [back] = all.flatMap((o) => (o.id !== t.id && o.on === t.to && o.to === t.on && o.both && o.at ? [{ at: o.at, by: o.id }] : [])).sort((a, b) => far(a.at) - far(b.at));
  return back ?? "missing";
}
