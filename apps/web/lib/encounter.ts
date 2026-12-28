import type { Sight } from "@wanderlust/contracts";

type Encounter = NonNullable<Sight["encounter"]>;
const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);

/** "Round 2 · 6 of 9 ready", or how far the round is once it’s being played: a draw is in the second about to come. */
export const roundWords = (e: Encounter) => (e.second !== null ? `Round ${e.round} · second ${e.second + (e.deciding ? 1 : 0)} of ${e.seconds}` : `Round ${e.round} · ${e.who.filter((w) => w.ready).length} of ${e.who.length} ready`);
/** Who it waits for; nothing when it waits for nobody. */
export function waitingWords(e: Encounter) {
  if (e.deciding) return e.tie ? "It’s up to you who goes first." : "The GM is deciding who goes first.";
  if (e.waits) return "Waiting for a roll or an answer.";
  const still = e.second === null ? e.who.filter((w) => !w.ready).map((w) => w.name) : [];
  return still.length ? `Waiting on ${list(still)}.` : "";
}
/** What the GM has to decide: "Ada and Ben both want the same spot. Who goes first?" */
export const tieWords = (t: NonNullable<Encounter["tie"]>) => `${list(t.who.map((w) => w.name))} ${t.who.length > 2 ? "all" : "both"} want ${t.over} in the same second. Who goes first?`;
/** What the GM is told before a round is played without everyone: who has nothing planned, or that some were still planning. */
export function anywayWords(e: Encounter) {
  const still = e.who.filter((w) => !w.ready), nothing = still.filter((w) => !w.planned).map((w) => w.name), some = still.filter((w) => w.planned).map((w) => w.name);
  return [nothing.length ? `${list(nothing)} will do nothing this round.` : "", some.length ? `${list(some)} will do what they've planned so far.` : ""].filter(Boolean).join(" ");
}
/** How much of the round a plan uses: "5 of 6 seconds planned". */
export const usedWords = (e: Encounter) => `${e.plan.reduce((n, p) => n + p.seconds, 0)} of ${e.seconds} seconds planned`;
/** Why one can't be finished in the round. */
export const tooLong = (p: Encounter["plan"][number], e: Encounter) => (p.fits ? "" : p.from >= e.seconds ? "The round will be over before this begins." : `Only ${e.seconds - p.from} of its ${p.seconds} seconds fit, so it will be abandoned.`);
