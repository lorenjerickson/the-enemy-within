/**
 * F6P6 (the old replay, parity 23): where a walk being played has got to, and whether it's shown: another token's walk
 * comes cut to the stretches a player's character sees (`skip` feet walked out of sight first, `seen` stretches along
 * `path`, null for all of it), so it's drawn only along those, appearing as it comes into view and gone as it leaves.
 */
export type Point = { x: number; y: number };
export type Walking = { path: Point[]; feetPerSecond: number; start: number; length: number; skip?: number; seen?: [number, number][] | null };

export const lengthOf = (path: Point[]) => path.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y), 0);

export function along(w: Walking, seconds: number): { at: Point; done: number; shown: boolean } {
  const skip = w.skip ?? 0, whole = skip + w.length;
  const walked = Math.min(whole, seconds * w.feetPerSecond);
  const done = whole ? walked / whole : 1;
  let d = walked - skip;
  const shown = d >= 0 && (!w.seen || w.seen.some(([a, b]) => d >= a - 1e-6 && d <= b + 1e-6));
  d = Math.max(0, d);
  for (let i = 1; i < w.path.length; i++) {
    const a = w.path[i - 1]!, b = w.path[i]!, len = Math.hypot(b.x - a.x, b.y - a.y);
    if (d <= len) return { at: { x: a.x + (b.x - a.x) * (len ? d / len : 1), y: a.y + (b.y - a.y) * (len ? d / len : 1) }, done, shown };
    d -= len;
  }
  return { at: w.path[w.path.length - 1]!, done: 1, shown };
}

/**
 * A walk that goes on from the one still being played, as each second of an action does: what's left of the last one is
 * walked with it in the same time, so the token never jumps ahead or falls behind.
 */
export function goingOn(was: Walking | undefined, next: Walking): Walking {
  const end = was?.path.at(-1), from = next.path[0];
  if (!was || !end || !from || was.skip || was.seen || next.skip || next.seen || Math.hypot(end.x - from.x, end.y - from.y) > 0.01) return next;
  const now = along(was, (next.start - was.start) / 1000), seconds = next.feetPerSecond ? next.length / next.feetPerSecond : 0;
  if (now.done >= 1 || !seconds) return next;
  let gone = now.done * was.length;
  const left = was.path.slice(1).filter((p, i) => { const d = Math.hypot(p.x - was.path[i]!.x, p.y - was.path[i]!.y), ahead = gone < d; gone -= d; return ahead; });
  const path = [now.at, ...left, ...next.path.slice(1)], length = lengthOf(path);
  return { ...next, path, length, feetPerSecond: length / seconds };
}
