import type { Declarable, Declare } from "@wanderlust/contracts";

/** An event of the system's that a player is declaring, and what they've given for it so far. */
export type Declaring = { event: string; given: Declare["given"] };
type Ask = Declarable["asks"][number];

/** An active action, and how much of its time is used: "Song: 3 of 6 seconds". */
export const doingWords = (d: { words: string; second: number; seconds: number }) => `${d.words}: ${d.second} of ${d.seconds} ${d.seconds === 1 ? "second" : "seconds"}`;
/** What's still to give, in the order the event carries it. */
export const nextAsk = (can: Declarable, now: Declaring): Ask | undefined => can.asks.find((a) => !(a.name in now.given));
/** What they're told to do for it: "Target: click someone or a spot on the map." */
export function askWords(a: Ask): string {
  const ways = [...(a.token ? ["someone"] : []), ...(a.spot ? ["a spot on the map"] : [])];
  const click = ways.length ? "click " + ways.join(" or ") : "", choose = a.options.length ? "choose one below" : "";
  return `${a.label}: ${a.type ? (a.type === "int" ? "type a number" : "type it") : [click, choose].filter(Boolean).join(", or ")}.`;
}
/** What a typed value is given as; nothing while it isn't one. */
export function typedValue(a: Ask, text: string): number | string | undefined {
  if (a.type === "text") return text.trim() || undefined;
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(text.trim()) ? Number(text) : undefined;
}
