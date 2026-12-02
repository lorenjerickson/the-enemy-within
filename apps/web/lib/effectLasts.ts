import { durationRounds, type Duration } from "@tew/engine/effects";

/**
 * The effect form's and sentence builder's "how long" answer, until E6-6 asks for instant, permanent or n of a unit:
 * so many rounds, while equipped or always. The last two are both permanent (whatever grants an effect says when it's
 * active: an item while equipped, a creature innately), so a permanent effect reads back as "always".
 */
export type FormLasts = "rounds" | "equipped" | "always";

/** A duration as the form's answer: its kind and (for rounds) how many. */
export const formLasts = (d: Duration | undefined): { lasts: FormLasts; rounds: number } =>
  d === "permanent" ? { lasts: "always", rounds: 1 } : { lasts: "rounds", rounds: Math.max(1, (d && durationRounds(d)) || 1) };

/** The form's answer as a duration. */
export const durationOfForm = (lasts: FormLasts, rounds: number): Duration => (lasts === "rounds" ? { n: Math.max(1, rounds), unit: "rounds" } : "permanent");
