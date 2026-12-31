import type { HeldBlank, HeldList } from "@wanderlust/contracts";
import type { Area } from "@wanderlust/engine/system/area";
import { asWords } from "@wanderlust/engine/system/phrases";

/** What the ground is on a level, for the map editor's Terrain layer. */
/** Whether it's ground: what it blocks stops at its edge, and it's no danger. */
export const grounds = (c: { danger?: HeldList["can"][number]["danger"]; blanks: HeldBlank[] } | undefined): boolean => !!c && !c.danger && c.blanks.some((b) => b.ground);
/** How a sort of ground is told from the others: a color, and small marks all over it. A hazard's are stripes, so it has none of those. */
export type Look = { color: string; marks: "waves" | "dots" | "tufts" | "stones" };
const LOOKS: [RegExp, Look][] = [
  [/lava|magma/, { color: "#ff7a3c", marks: "waves" }], [/water|river|lake|sea|pond|deep|stream/, { color: "#5fa8d8", marks: "waves" }], [/swamp|marsh|bog/, { color: "#8a9a5b", marks: "waves" }],
  [/ice|snow|frozen/, { color: "#bfe6f5", marks: "dots" }], [/sand|desert|beach/, { color: "#e0c27a", marks: "dots" }], [/mud|dirt|earth|path|road/, { color: "#b98a5a", marks: "dots" }],
  [/grass|growth|forest|wood|brush|bush|plant|jungle/, { color: "#7fb069", marks: "tufts" }], [/rock|stone|rubble|gravel|mountain|cave/, { color: "#a7a39b", marks: "stones" }],
];
const OTHERS = ["#c9b3ff", "#f2a7c3", "#8fd9b6", "#f0b36a", "#9db4ff"], MARKS = ["dots", "stones", "tufts", "waves"] as const;
/** What its word brings to mind, or a look of its own. */
export function lookOf(sort: string): Look {
  const is = sort.toLowerCase(), n = [...is].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  return LOOKS.find(([says]) => says.test(is))?.[1] ?? { color: OTHERS[n % OTHERS.length]!, marks: MARKS[n % MARKS.length]! };
}
/** Terrain in a few words, for its row: "Undergrowth, blocks vision". `blocks`: as they're kept, each with its enum. */
export const terrainWords = (sort: string | null, area: Area | null, blocks: string[]): string => {
  const says = [...(sort ? [sort] : []), ...(area ? [] : ["not placed"]), ...(blocks.length ? [`blocks ${blocks.length > 1 ? `${blocks.length} things` : asWords(blocks[0]!.split("/").at(-1)!)}`] : [])].join(", ");
  return says.slice(0, 1).toUpperCase() + says.slice(1);
};
