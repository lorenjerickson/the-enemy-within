/**
 * Effects copied into each use (the frozen app's backlog W, F2c): an item (later a creature, a rank) holds a literal
 * copy of the library's effect, and the GM may change only how strong it is, how long it lasts and how hard it is to
 * escape: its name, its duration, its save DCs, and the numbers in its rules (dice, amounts, feet, DCs). Never which
 * save, whether there is one, damage types, what ends it, stacking, or the rules' wording. Works on an authored
 * effect's fields (rules as filled sentences, F2a). Pure: the API's checks and the Tune panel use it.
 */
import type { Duration } from "@wanderlust/domain";
import { EFFECT_SENTENCE, render, type Filled, type Slot } from "./effectGrammar.ts";
import { isDiceFormula } from "./itemTypes.ts";

/** What tuning reads and writes of an authored effect (the rest is carried as it is). */
export type TunableEffect = { name: string; rules: Filled[]; duration: Duration; applySaveAttr: string; applySaveDc: number; saveAttr: string; saveDc: number };

/** One thing a copy may change: where it is (`path`), what to call it, and its value now. */
export type Tunable = { path: string; label: string; kind: "text" | "dice" | "number"; value: string | number; min?: number; max?: number };

const isAmount = (v: string) => isDiceFormula(v.replace(/^[+-]/, "")) || /^[+-]?\d+$/.test(v);

/** The number and dice blanks a rule's sentence takes, along the path its choices take. */
function blanksOf(f: Filled): Extract<Slot, { kind: "dice" | "number" | "amount" }>[] {
  const out: Extract<Slot, { kind: "dice" | "number" | "amount" }>[] = [];
  const walk = (slots: Slot[]) => {
    for (const s of slots) {
      if (s.kind === "optional") { if (f[s.id] !== undefined) walk(s.slots); }
      else if (s.kind === "choice") walk((s.options.find((o) => o.value === f[s.id]) ?? s.options[0]!).next ?? []);
      else if (s.kind === "dice" || s.kind === "number" || (s.kind === "amount" && isAmount(String(f[s.id] ?? "")))) { if (f[s.id] !== undefined && f[s.id] !== "") out.push(s); }
    }
  };
  walk(EFFECT_SENTENCE);
  return out;
}

const capital = (s: string) => s[0]!.toUpperCase() + s.slice(1);

/** What this effect's copy may change, each labelled with the rule it sits in. */
export function tunablesOf(e: TunableEffect): Tunable[] {
  const out: Tunable[] = [{ path: "name", label: "Name", kind: "text", value: e.name }];
  if (typeof e.duration === "object") out.push({ path: "duration.n", label: `${capital(e.duration.unit)} it lasts`, kind: "number", value: e.duration.n, min: 1, max: 600 });
  if (e.applySaveAttr) out.push({ path: "applySaveDc", label: "DC of the save as it lands", kind: "number", value: e.applySaveDc, min: 1, max: 40 });
  if (e.saveAttr) out.push({ path: "saveDc", label: "DC of the save to shake it off", kind: "number", value: e.saveDc, min: 1, max: 40 });
  e.rules.forEach((r, i) => {
    let said: string;
    try { said = render(r).replace(/\.$/, ""); } catch { said = `Rule ${i + 1}`; }
    for (const s of blanksOf(r)) {
      out.push({ path: `rules.${i}.${s.id}`, label: `${said} (${s.label})`, kind: s.kind === "number" ? "number" : "dice", value: r[s.id]!, ...(s.kind === "number" ? { min: s.min, max: s.max } : {}) });
    }
  });
  return out;
}

/**
 * A copy with these changes (path → new value), each checked: only what `tunablesOf` lists, of its kind (dice a dice
 * formula or a number, numbers in range, a name not blank). Anything else is refused, saying which and why.
 */
export function tune<T extends TunableEffect>(e: T, changes: Record<string, string | number>): T {
  const allowed = new Map(tunablesOf(e).map((t) => [t.path, t]));
  const out = JSON.parse(JSON.stringify(e)) as T;
  for (const [path, raw] of Object.entries(changes)) {
    const t = allowed.get(path);
    if (!t) throw new Error(`"${path}" can't be changed in a copy`);
    let v: string | number;
    if (t.kind === "text") { v = String(raw).trim().slice(0, 120); if (!v) throw new Error("A name can't be blank"); }
    else if (t.kind === "dice") { v = String(raw).toLowerCase().replace(/\s/g, ""); if (!isAmount(v)) throw new Error(`${t.label}: dice (like 1d6) or a number`); }
    else { v = Number(raw); if (!Number.isFinite(v) || (t.min !== undefined && v < t.min) || (t.max !== undefined && v > t.max)) throw new Error(`${t.label}: a number${t.min !== undefined ? ` from ${t.min} to ${t.max}` : ""}`); }
    const [head, i, id] = path.split(".");
    if (head === "rules") out.rules[Number(i)]![id!] = v;
    else if (head === "duration") (out.duration as { n: number }).n = Number(v);
    else (out as Record<string, unknown>)[path] = v;
  }
  return out;
}

/** Whether a copy differs from the effect it came from, in anything it may change. */
export function isTuned(copy: TunableEffect, from: TunableEffect): boolean {
  const was = new Map(tunablesOf(from).map((t) => [t.path, t.value]));
  const now = tunablesOf(copy);
  return now.length !== was.size || now.some((t) => was.get(t.path) !== t.value);
}

/**
 * The copy a server keeps from one a form sent: only what a copy may change is taken from `posted` (each checked by
 * `tune`), onto `base` (the copy so far, or the library's when it's newly added). Anything else in `posted` is ignored.
 */
export function retune<T extends TunableEffect>(base: T, posted: TunableEffect): T {
  const now = new Map(tunablesOf(posted).map((t) => [t.path, t.value]));
  return tune(base, Object.fromEntries(tunablesOf(base).filter((t) => now.has(t.path) && now.get(t.path) !== t.value).map((t) => [t.path, now.get(t.path)!])));
}
