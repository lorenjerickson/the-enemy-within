/**
 * The effect editor as an interview (backlog V): the answers, which questions follow from them, and the effect's
 * timing (its lifecycle) to answers and back. The rules themselves are the sentence builder's (`Filled`), carried as
 * they are. Pure: the screen (EffectInterview.tsx) and the tests use it.
 */
import type { Attribute } from "@/lib/attributes";
import { NEW_EFFECT_LIFECYCLE, describeDuration, type Duration, type Lifecycle, type TimeUnit } from "@tew/engine/effects";
import { lifecycleSentences, type Filled } from "@/lib/effectGrammar";

export type EndsOn = "damage" | "attack" | "trigger" | "concentration";
export const ENDS_ON: [EndsOn, string][] = [["damage", "they take damage"], ["attack", "they attack"], ["trigger", "one of its triggers fires"], ["concentration", "the source stops concentrating"]];

export interface Answers {
  name: string;
  description: string;
  duration: "instant" | "permanent" | "for"; // how long (E6-6): instant, permanent, or for n of a unit
  n: number;
  unit: TimeUnit;
  rules: Filled[]; // what it does: the sentence builder's rules
  resist: boolean; // a save as it lands
  resistAttr: Attribute;
  resistDc: number;
  resistOutcome: "negates" | "halves";
  shake: boolean; // a save to end it
  shakeAttr: Attribute;
  shakeDc: number;
  shakeWhen: "end" | "start" | "damaged";
  shakeAction: boolean; // they can also spend their action on it
  endsOn: EndsOn[];
  again: "refresh" | "stack" | "ignore";
  stackLimit: number; // 0: no limit
}

export type Question = "name" | "duration" | "rules" | "resist" | "shake" | "ends" | "again";

/** The questions, in order, for these answers: the timing ones for anything that isn't instant. */
export function questions(a: Answers): Question[] {
  return ["name", "duration", "rules", ...(a.duration !== "instant" ? (["resist", "shake", "ends", "again"] as const) : [])];
}

type Saved = Partial<Lifecycle & { duration: Duration; name: string; description: string }>;

/** The answers for a saved effect (or a new one), and its rules as sentences. */
export function answersFromEffect(e: Saved = {}, rules: Filled[] = []): Answers {
  const d = { ...NEW_EFFECT_LIFECYCLE, ...Object.fromEntries(Object.entries(e).filter(([, v]) => v !== undefined && v !== null)) } as Required<Lifecycle> & Saved;
  return {
    name: e.name ?? "", description: e.description ?? "", duration: typeof e.duration === "object" || !e.duration ? "for" : e.duration, // a new one: for 1 round
    n: typeof e.duration === "object" ? e.duration.n : 1, unit: typeof e.duration === "object" ? e.duration.unit : "rounds", rules,
    resist: !!d.applySaveAttr, resistAttr: (d.applySaveAttr || "fortitude") as Attribute, resistDc: d.applySaveDc, resistOutcome: d.applySaveOutcome,
    shake: !!d.saveAttr, shakeAttr: (d.saveAttr || "fortitude") as Attribute, shakeDc: d.saveDc, shakeWhen: d.saveWhen, shakeAction: !!d.saveAction,
    endsOn: ENDS_ON.map(([k]) => k).filter((k) => (k === "damage" ? d.endsOnDamage : k === "attack" ? d.endsOnAttack : k === "trigger" ? d.endsOnTrigger : d.concentration)),
    again: d.reapply, stackLimit: d.stackLimit,
  };
}

/** The effect's timing from the answers (an instant one has no saves, endings or stacking). */
export function lifecycleFromAnswers(a: Answers): Required<Lifecycle> & { duration: Duration } {
  const rounds = a.duration !== "instant"; // (it lingers: its timing counts)
  const on = (k: EndsOn) => rounds && a.endsOn.includes(k);
  return {
    duration: a.duration === "for" ? { n: Math.max(1, a.n), unit: a.unit } : a.duration,
    applySaveAttr: rounds && a.resist ? a.resistAttr : "", applySaveDc: rounds && a.resist ? a.resistDc : 12, applySaveOutcome: rounds && a.resist ? a.resistOutcome : "negates",
    saveAttr: rounds && a.shake ? a.shakeAttr : "", saveDc: rounds && a.shake ? a.shakeDc : 12, saveWhen: rounds && a.shake ? a.shakeWhen : "end",
    saveAction: rounds && a.shake && a.shakeAction,
    endsOnDamage: on("damage"), endsOnAttack: on("attack"), endsOnTrigger: on("trigger"), concentration: on("concentration"),
    reapply: rounds ? a.again : "refresh", stackLimit: rounds && a.again === "stack" ? a.stackLimit : 0,
  };
}

/** The timing as the "how long it lasts" sentences the server reads (as the old form posted). */
export const lifecyclePosted = (a: Answers): Filled[] => lifecycleSentences(lifecycleFromAnswers(a));

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const WHEN: Record<Answers["shakeWhen"], string> = { end: "at the end of each round", start: "at the start of each round", damaged: "when they take damage" };

/** Each answer in a few words, for the list of answers (click one to go back to it). ruleText: a rule as a sentence. */
export function answerLine(q: Question, a: Answers, ruleText: (r: Filled) => string = () => "a rule"): [string, string] {
  switch (q) {
    case "name": return ["Name", a.name || "—"];
    case "duration": return ["Lasts", a.duration === "permanent" ? "Permanent" : a.duration === "instant" ? "Instant" : describeDuration({ n: a.n, unit: a.unit })];
    case "rules": return ["What it does", a.rules.length ? a.rules.map(ruleText).join("; ") : "—"];
    case "resist": return ["Resisted as it lands", a.resist ? `${cap(a.resistAttr)} DC ${a.resistDc}: ${a.resistOutcome === "halves" ? "half as long" : "avoids it"}` : "No"];
    case "shake": return ["Shaken off", a.shake ? `${cap(a.shakeAttr)} DC ${a.shakeDc} ${WHEN[a.shakeWhen]}${a.shakeAction ? ", or with their action" : ""}` : "No"];
    case "ends": return ["Also ends when", a.endsOn.length ? a.endsOn.map((k) => ENDS_ON.find(([x]) => x === k)![1]).join(", ") : "Nothing else"];
    case "again": return ["Put on again", a.again === "stack" ? `Stacks${a.stackLimit ? ` (up to ${a.stackLimit})` : ""}` : a.again === "ignore" ? "Nothing happens" : "Starts over"];
  }
}

const YOU_ENDS: Record<EndsOn, string> = { damage: "you take damage", attack: "you attack", trigger: "one of its triggers fires", concentration: "the source stops concentrating on it" };
const SHAKE_WHEN: Record<Answers["shakeWhen"], string> = { end: "At the end of each round", start: "At the start of each round", damaged: "Whenever you take damage" };
const throwOf = (attr: Attribute, dc: number) => `${cap(attr)} saving throw against a DC ${dc}`;
const listed = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`);

/**
 * The effect's card, from the point of view of whoever it's put on ("Your speed is halved for 3 rounds, unless you
 * make a successful Fortitude saving throw against a DC 12."). `rules`: its rules as the builder's sentences (already
 * second person: "Your speed is halved.").
 */
export function effectCard(a: Answers, rules: string[]): string[] {
  const said = rules.map((r) => r.trim().replace(/\.$/, "")).filter(Boolean);
  const rounds = a.duration !== "instant"; // (it lingers: its timing counts)
  const what = said.length ? said.map((s, i) => (i ? s.charAt(0).toLowerCase() + s.slice(1) : s)).join("; ") : "It does nothing yet";
  const lasts = a.duration === "for" ? ` for ${describeDuration({ n: a.n, unit: a.unit })}` : "";
  const resist = rounds && a.resist ? (a.resistOutcome === "halves" ? `, or half as long if you make a successful ${throwOf(a.resistAttr, a.resistDc)}` : `, unless you make a successful ${throwOf(a.resistAttr, a.resistDc)}`) : "";
  // One rule: the timing rides on it ("Your speed is halved for 3 rounds, unless…"); several: a sentence of its own.
  const out = said.length > 1 ? [`${what}.`, ...(lasts || resist ? [`It lasts${lasts}${resist}.`] : [])] : [`${what}${lasts}${resist}.`];
  if (rounds && a.shake) out.push(`${SHAKE_WHEN[a.shakeWhen]} you can end the effect with a ${throwOf(a.shakeAttr, a.shakeDc)}${a.shakeAction ? ", or spend your action to try" : ""}.`);
  if (rounds && a.endsOn.length) out.push(`It ends early if ${listed(a.endsOn.map((k) => YOU_ENDS[k]))}.`);
  if (rounds && a.again === "stack") out.push(`If it's put on you again, another one runs alongside${a.stackLimit ? ` (up to ${a.stackLimit})` : ""}.`);
  if (rounds && a.again === "ignore") out.push("Putting it on you again does nothing while it lasts.");
  return out;
}
