/** How a level's picture measures, from how far across it is. */
const STEPS = [1, 2, 5];
/** A round distance that's about this long or a bit less: 1, 2 or 5 of some power of ten. */
export function roundLength(most: number): number {
  const ten = 10 ** Math.floor(Math.log10(most)), n = most / ten;
  return Number((STEPS.filter((s) => s <= n).at(-1)! * ten).toPrecision(1));
}
/** How far down it is, when it's this far across. */
export const downOf = (across: number, image: { width: number; height: number }): number => (across * image.height) / image.width;
/** A distance in words, to a tenth. */
export const far = (n: number, unit: string): string => `${(Math.round(n * 10) / 10).toLocaleString("en-US")} ${unit}`;
