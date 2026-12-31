/** What's around a level's picture: one color, kept as text like #34422f. */
export const isColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);
/** The color that was typed, with or without its #, once it's all there. */
export const colorTyped = (s: string): string | null => { const c = `#${s.trim().replace(/^#/, "")}`.toLowerCase(); return isColor(c) ? c : null; };
/** The color these pixels are together, four numbers each as a canvas has them; nothing where there's nothing to see. */
export function colorOfPixels(data: ArrayLike<number>): string | null {
  let [r, g, b, all] = [0, 0, 0, 0];
  for (let i = 0; i + 3 < data.length; i += 4) { const a = data[i + 3]!; r += data[i]! * a; g += data[i + 1]! * a; b += data[i + 2]! * a; all += a; }
  return all < 255 * 0.5 * (data.length / 4) ? null : `#${[r, g, b].map((n) => Math.round(n / all).toString(16).padStart(2, "0")).join("")}`;
}
/** That color as dark as the level is with no lights on, 0 to 1, as LevelLight has it: light on the level doesn't reach past its picture. */
export const inTheDark = (color: string, without: number): string => { const of = 1 - 0.75 * (1 - Math.min(1, Math.max(0, without))); return `#${[1, 3, 5].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * of).toString(16).padStart(2, "0")).join("")}`; };
