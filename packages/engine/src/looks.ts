/** The looks an area, aura or map effect can have on the map (drawn by the app: apps/web/lib/effects.ts). */
export const EFFECT_KINDS = ["rain", "snow", "wind", "fog", "clouds", "fire", "lightning", "poison", "acid", "necrotic", "radiant", "psychic", "force", "oil"] as const;
export type EffectKind = (typeof EFFECT_KINDS)[number];
