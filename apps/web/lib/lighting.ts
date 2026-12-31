/** A light's falloff in words, 0 (soft) to 24 (sharp). */
export function falloffWords(k: number): string {
  return k <= 2 ? "soft, like a lantern" : k <= 12 ? "a lamp" : "sharp, like a candle";
}
