import type { SystemView } from "@wanderlust/contracts";

type Kind = SystemView["kinds"][number];
const words = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase();
const nice = (s: string) => { const w = words(s); return w.charAt(0).toUpperCase() + w.slice(1); };
const article = (w: string) => (/^[aeiou]/i.test(w) ? "an" : "a");

/** V3: the types a kind's data can be, in a designer's words (a link to another kind is the fifth). */
export const TYPES: [string, string][] = [["int", "a number"], ["text", "words"], ["bool", "yes or no"], ["enum", "one of a list"]];
export const kindName = (id: string, kinds: Kind[]) => kinds.find((k) => k.id === id)?.name ?? nice(id);
/** A field's type in the designer's words: "a number", "one of: faint, clear, dire", "a Character (link)". */
export const fieldWords = (f: Kind["fields"][number], kinds: Kind[]) =>
  f.type === "enum" ? `one of: ${(f.values ?? []).join(", ")}` : TYPES.find(([t]) => t === f.type)?.[1]
    ?? (f.link || kinds.some((k) => k.id === f.type) ? `${article(kindName(f.type, kinds))} ${kindName(f.type, kinds)} (link)` : words(f.type));
