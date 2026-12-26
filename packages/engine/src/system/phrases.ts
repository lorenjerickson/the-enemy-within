/** How the system names what happens in it: an event's own words, or ones guessed from its name. */

export const nice = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A name as words: "attackBonus" is "attack bonus". */
export const asWords = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

/** The name a rule reads something by: "health before" is healthBefore. */
export const keyOf = (name: string) => (/^[A-Za-z_]\w*$/.test(name.trim()) ? name.trim()
  : name.trim().toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/^[0-9 ]+/, "").split(/\s+/).filter(Boolean).map((w, i) => (i ? nice(w) : w)).join(""));

/** An event in the system's words: its own phrase, or one guessed from its name and who it's about. */
export function phraseOf(b: { events?: unknown }, name: string): string {
  const e = ((b.events ?? {}) as Record<string, { phrase?: string; owner?: string; roles?: Record<string, { kind?: string }> }>)[name];
  if (e?.phrase) return e.phrase;
  const roles = Object.entries(e?.roles ?? {});
  const about = e?.owner ?? ["target", "subject"].find((r) => roles.some(([n]) => n === r)) ?? roles[0]?.[0];
  const kind = about ? e?.roles?.[about]?.kind : undefined;
  const who = kind === "creature" || kind === "character" ? "a character" : kind ? `${article(asWords(kind))} ${asWords(kind)}` : "something";
  const w = asWords(name).split(" "), last = w.pop()!;
  // A name is a noun, then what was done to it: "DamageDealt" is "damage is dealt", "Downed" is "a character is downed".
  const done = /(ed|en|wn|lt|ught|ade|ound|hit|set)$/.test(last) && !["down", "own"].includes(last);
  return !done ? asWords(name) : w.length ? `${w.join(" ")} ${/s$/.test(w.at(-1)!) && !/ss$/.test(w.at(-1)!) ? "are" : "is"} ${last}` : `${who} is ${last}`;
}
export const article = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");
export const aThing = (name: string) => `${article(name.toLowerCase())} ${name}`;
