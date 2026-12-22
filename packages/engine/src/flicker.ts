/**
 * W3b: a light's flicker over time (Loren, 2026-12-22: "flickering refers generally to any effect that causes a light
 * source to be anything other than a steady glow … light effects should be stackable"). Not random in each browser: a
 * fixed timeline from the light's id, the effect's place in its list and the time, so everyone at the table sees the
 * same flare at the same moment, and a replay shows it again. Pure: no clock, no screen.
 */

export type LightEffect =
  | { kind: "onoff"; bias: number; rate: number }
  | { kind: "brightness"; amount: number; frequency: number; duration: number }
  | { kind: "temperature"; colours: string[]; frequency: number; duration: number };

/** A light at a moment: whether it's lit, how strong (0 to 1, never more than it's set to), its colour, how far it reaches. */
export type LightNow = { on: boolean; strength: number; colour: string; reach: number };

/** How often sight looks again while lights flicker, in milliseconds (Loren, 2026-12-22: "agreed"). */
export const SIGHT_STEP_MS = 250;

/** A number from 0 to 1 for a light, an effect and a step: the same everywhere, every time. */
export function draw(id: string, effect: number, step: number): number {
  let h = 2166136261 ^ effect;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (step | 0), 2654435761) ^ Math.imul((step / 4294967296) | 0, 40503);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const ease = (u: number) => u * u * (3 - 2 * u);

/** A value that moves to a new target `frequency` times a second, each move taking `duration` seconds. */
function wander(id: string, i: number, t: number, frequency: number, duration: number, at: (u: number) => number): number {
  const n = Math.floor(t * frequency), into = t - n / frequency, take = Math.min(duration, 1 / frequency);
  const to = at(draw(id, i, n)), from = at(draw(id, i, n - 1));
  return take <= 0 || into >= take ? to : from + (to - from) * ease(into / take);
}

const rgb = (c: string) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16));
const hex = (v: number[]) => `#${v.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("")}`;

/**
 * A light at `ms` (milliseconds on the shared clock). On/off effects gate it (any off, it's off); brightness effects
 * multiply and only dim; the last temperature effect sets the colour. Its reach shrinks as it dims, as the old app's
 * did (a 55% flame reached about 85% as far), and never grows past its range.
 */
export function lightNow(l: { id: string; colour: string; effects?: LightEffect[] }, ms: number): LightNow {
  const t = ms / 1000;
  let on = true, strength = 1, colour = l.colour;
  (l.effects ?? []).forEach((e, i) => {
    if (e.kind === "onoff") { if (e.rate > 0 && draw(l.id, i, Math.floor(t * e.rate)) >= e.bias) on = false; }
    else if (e.kind === "brightness") strength *= wander(l.id, i, t, e.frequency, e.duration, (u) => 1 - Math.max(0, Math.min(1, e.amount)) * u);
    else {
      const choices = [l.colour, ...e.colours], pick = (u: number) => Math.min(choices.length - 1, Math.floor(u * choices.length));
      const n = Math.floor(t * e.frequency), into = t - n / e.frequency, take = Math.min(e.duration, 1 / e.frequency);
      const to = rgb(choices[pick(draw(l.id, i, n))]!), from = rgb(choices[pick(draw(l.id, i, n - 1))]!);
      const k = take <= 0 || into >= take ? 1 : ease(into / take);
      colour = hex(from.map((f, j) => f + (to[j]! - f) * k));
    }
  });
  return { on, strength: on ? strength : 0, colour, reach: on ? Math.cbrt(strength) : 0 };
}

/** Whether a light flickers at all. */
export const flickers = (l: { effects?: LightEffect[] }) => (l.effects ?? []).length > 0;

/** The sight step a moment falls in: sight uses the light as it is at the start of its step. */
export const sightMoment = (ms: number) => Math.floor(ms / SIGHT_STEP_MS) * SIGHT_STEP_MS;

/** Kelvin to a colour, for the temperature picker (Tanner Helland's fit, 1,000 K to 12,000 K). */
export function kelvin(k: number): string {
  const t = Math.max(1000, Math.min(12000, k)) / 100;
  const r = t <= 66 ? 255 : 329.698727446 * (t - 60) ** -0.1332047592;
  const g = t <= 66 ? 99.4708025861 * Math.log(t) - 161.1195681661 : 288.1221695283 * (t - 60) ** -0.0755148492;
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return hex([r, g, b]);
}
