/** The looks an area, aura or map effect can have on the map (drawn by the app: apps/web/lib/effects.ts). */
export const VFX_KINDS = ["rain", "snow", "wind", "fog", "clouds", "fire", "lightning", "poison", "acid", "necrotic", "radiant", "psychic", "force", "oil"] as const;
export type VfxKind = (typeof VFX_KINDS)[number];

/** Each look's name, as screens and the effect sentences say it (from the frozen app's EFFECT_LABELS). */
export const LOOK_LABELS: Record<VfxKind, string> = {
  rain: "Rain",
  snow: "Snow",
  wind: "Wind",
  fog: "Fog",
  clouds: "Clouds",
  fire: "Fire",
  lightning: "Electricity",
  poison: "Poison vapour",
  acid: "Acid pool",
  necrotic: "Necrotic gloom",
  radiant: "Radiant glow",
  psychic: "Psychic ripples",
  force: "Force shimmer",
  oil: "Oil sheen",
};
