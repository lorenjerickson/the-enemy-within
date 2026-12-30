import type { Built } from "../lib/map-editor";
import type { Spot } from "../lib/level-board";

/** What each is drawn in: strong enough to be told apart on any picture. One of the designer's own is a fifth. */
const TONE: Record<Built | "other", string> = { wall: "#f4f1ea", door: "#d98a35", window: "#6cc6f0", levelTransition: "#a78bfa", other: "#6bbf73" };
export const toneOf = (built: Built | undefined) => TONE[built ?? "other"];
const DARK = "#0f1217";

/**
 * Something built on a level. Closed, a door is a solid bar and a window has a line of glass along it; open, each is a post at both
 * sides with bright dashes between them, which shows without its wall's line too (Loren, 2026-12-30: players don't see those); locked, it has a padlock.
 * `drawn`: the parts of it to draw, when a door or a window is in it. `px`: one pixel of the screen.
 */
export function StructureMark({ line, drawn = [line], built, open, locked, px, on, faint }: { line: Spot[]; drawn?: Spot[][]; built: Built | undefined; open?: boolean; locked?: boolean; px: number; on?: boolean; /** It's still being drawn. */ faint?: boolean }) {
  const color = toneOf(built), bar = built === "door" || built === "window", wide = bar ? 9 : 6, cap = bar ? "butt" as const : "round" as const;
  const points = (l: Spot[]) => l.map((p) => `${p.x},${p.y}`).join(" ");
  const [a, b] = [line[0]!, line.at(-1)!], long = Math.hypot(b.x - a.x, b.y - a.y) || 1, x = (b.x - a.x) / long, y = (b.y - a.y) / long, at = (d: number): Spot => ({ x: a.x + x * d, y: a.y + y * d }), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const stroke = (from: Spot, to: Spot, width: number, tone: string, key?: string | number) => <line key={key} x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeWidth={width * px} stroke={tone} />;
  const post = Math.min(long * 0.2, 7 * px), edge = Math.min(1.5 * px, post / 2), gap = long - post * 2, dashes = Math.max(3, Math.min(9, Math.round(gap / (11 * px))));
  return (
    <g opacity={faint ? 0.75 : undefined}>
      <polyline points={points(line)} fill="none" stroke="transparent" strokeWidth={18 * px} />
      {on && <polyline points={points(line)} fill="none" stroke="#ffc400" strokeOpacity={0.55} strokeWidth={(wide + 9) * px} strokeLinejoin="round" strokeLinecap="round" />}
      {open && line.length === 2 ? <>
        {stroke(a, b, 11, "rgba(10,12,16,.75)")}
        {[[0, post], [long - post, long]].map(([from, to], i) => <g key={i}>{stroke(at(from! - edge), at(to! + edge), 21, DARK)}{stroke(at(from!), at(to!), 17, color)}</g>)}
        {Array.from({ length: dashes }, (_, i) => { const c = post + (gap * (i + 0.5)) / dashes, half = (gap / dashes) * 0.29; return stroke(at(c - half), at(c + half), 7, color, i); })}
      </> : <>
        {drawn.map((l, i) => <polyline key={`edge ${i}`} points={points(l)} fill="none" stroke={DARK} strokeWidth={(wide + 4) * px} strokeLinejoin="round" strokeLinecap="round" />)}
        {drawn.map((l, i) => <polyline key={i} points={points(l)} fill="none" stroke={color} strokeWidth={wide * px} strokeLinejoin="round" strokeLinecap={cap} strokeDasharray={open ? `${6 * px} ${5 * px}` : undefined} />)}
        {built === "window" && <polyline points={points(line)} fill="none" stroke={DARK} strokeWidth={2.5 * px} />}
      </>}
      {locked && <g transform={`translate(${mid.x} ${mid.y}) scale(${px})`}><circle r={12} fill={DARK} stroke={color} strokeWidth={2.5} /><rect x={-5} y={-1.5} width={10} height={7.5} rx={1.5} fill={color} /><path d="M-3.2 -1.5 V-3.8 A3.2 3.2 0 0 1 3.2 -3.8 V-1.5" fill="none" stroke={color} strokeWidth={2} /></g>}
    </g>
  );
}
