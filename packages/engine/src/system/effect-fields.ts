/** What an effect has, and each of its layers, as the engine reads it: see effects-built-in.ts. */
export const SHAPES = ["dot", "soft dot", "streak", "shard", "ring", "zigzag"] as const;
export type LayerShape = (typeof SHAPES)[number];

/** What the engine reads each field of an effect, or of one of its layers, for. */
export const FX_FIELDS = ["name", "type", "blocks", "blockedBy", "media", "loops", "volume", "fallOff", "intensity", "layers",
  "shape", "colors", "amount", "life", "sizeAtStart", "sizeAtEnd", "opacityAtStart", "opacityAtEnd", "speed", "direction", "spread", "drag", "spin", "variation", "glows", "middle", "effects", "harmful"] as const;
export type FxField = (typeof FX_FIELDS)[number];
/** From what each number can be to what. Sizes are in the map's unit, and a turn in degrees. */
export const FX_FROM_TO = {
  volume: [0, 1], fallOff: [0, 1], intensity: [0, 2], amount: [0, 300], life: [0.1, 8], sizeAtStart: [0, 12], sizeAtEnd: [0, 12], opacityAtStart: [0, 1], opacityAtEnd: [0, 1],
  speed: [0, 20], direction: [0, 360], spread: [0, 360], drag: [0, 1], spin: [-360, 360], variation: [0, 1],
} as const;
export type FxNumber = keyof typeof FX_FROM_TO;
