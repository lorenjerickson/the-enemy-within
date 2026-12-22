/**
 * V1 (docs/figma-journeys.md, "V1 in detail"): what a system designer does to a bundle, as data. A designer starts a
 * system from nothing (the platform's own concepts) or as an independent copy of any system they can see, changes its
 * attributes, and sees a sample character built from it. Every change is checked whole (validate.ts) before it's kept.
 */
import { loadSystem, type Bundle } from "./interpreter.ts";
import { possession as gear } from "../gear.ts";
import { validateBundle } from "./validate.ts";

type Loose = Record<string, unknown>;
const clone = <T>(x: T): T => structuredClone(x);

/** The platform's own concepts, with no rules: what "Nothing yet" starts from. */
export function scratchBundle(id: string, name: string, platform: unknown): Bundle {
  return {
    $format: "wanderlust.system-bundle/0.1",
    system: { id, name, version: "0.1.0", summary: "", requiresPlatform: clone(platform) },
    lists: { attribute: { values: [] }, skill: { byAttribute: {} } },
    kinds: { character: { extends: "platform:character", fields: { attributes: { type: "map<attribute, int>", default: 10 } } } },
    formulas: {},
    events: {},
    rules: [],
    specs: [],
  } as unknown as Bundle;
}

/** An independent copy: the same system under a new id and name; nothing links it to its source. */
export function copyBundle(source: Bundle, id: string, name: string): Bundle {
  const b = clone(source) as unknown as { system: Loose };
  b.system = { ...b.system, id, name, version: "0.1.0" };
  return b as unknown as Bundle;
}

const lists = (b: Bundle) => ((b as unknown as Loose).lists ?? {}) as Loose;
export const attributesOf = (b: Bundle): string[] => [...((lists(b).attribute as { values?: string[] } | undefined)?.values ?? [])];

const words = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const nice = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** A name as words: "attackBonus" is "attack bonus". */
export const asWords = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

/** Where a system uses an attribute, in the designer's words: its skills, formulas, rules and examples. */
export function attributeUsers(b: Bundle, attribute: string): string[] {
  const x = b as unknown as Loose;
  const out: string[] = [];
  const skills = (lists(b).skill as { byAttribute?: Record<string, string[]> } | undefined)?.byAttribute?.[attribute] ?? [];
  if (skills.length) out.push(`the skill${skills.length > 1 ? "s" : ""} ${words(skills)}`);
  const mentions = (v: unknown) => { const s = JSON.stringify(v); return s.includes(`"${attribute}"`) || s.includes(`'${attribute}'`) || s.includes(`\\"${attribute}\\"`); };
  const formulas = Object.entries((x.formulas ?? {}) as Loose).filter(([, f]) => mentions(f)).map(([sig]) => asWords(/^(\w+)/.exec(sig)?.[1] ?? sig));
  if (formulas.length) out.push(`the formula${formulas.length > 1 ? "s" : ""} ${words(formulas)}`);
  const rules = ((x.rules ?? []) as { id?: string; name?: string }[]).filter(mentions).map((r) => r.name ?? asWords((r.id ?? "a rule").replace(/[._]/g, " ")));
  if (rules.length) out.push(`the rule${rules.length > 1 ? "s" : ""} ${words(rules)}`);
  const specs = ((x.specs ?? []) as { name?: string }[]).filter(mentions);
  if (specs.length) out.push(specs.length === 1 ? `the example "${specs[0]!.name ?? ""}"` : `${specs.length} examples, including "${specs[0]!.name ?? ""}"`);
  return out;
}

/**
 * A system with its attributes set to `next` (in order). A new name is added; a name that's gone was removed or
 * renamed, and is refused while anything uses it, naming what does. Answers the new bundle, or the refusals.
 */
export function withAttributes(b: Bundle, next: string[]): { ok: true; bundle: Bundle } | { ok: false; problems: string[] } {
  const clean = next.map((x) => x.trim().toLowerCase());
  const problems: string[] = [];
  if (clean.some((x) => !x)) problems.push("An attribute needs a name.");
  else if (clean.some((x) => !/^[a-z][a-z ]{0,29}$/.test(x))) problems.push("An attribute's name is letters and spaces, up to 30.");
  const dup = clean.find((x, i) => clean.indexOf(x) !== i);
  if (dup) problems.push(`${nice(dup)} is there twice.`);
  for (const gone of attributesOf(b).filter((a) => !clean.includes(a))) {
    const users = attributeUsers(b, gone);
    if (users.length) problems.push(`${nice(gone)} is used by ${words(users)}, so it can't be removed or renamed yet.`);
  }
  if (problems.length) return { ok: false, problems };
  const out = clone(b);
  const l = lists(out);
  l.attribute = { ...((l.attribute ?? {}) as Loose), values: clean };
  const checked = validateBundle(out as never);
  return checked.length ? { ok: false, problems: checked } : { ok: true, bundle: out };
}

type Fields = Record<string, { type?: string; default?: number }>;
const kindsOf = (b: Bundle) => ((b as unknown as Loose).kinds ?? {}) as Record<string, { extends?: string; fields?: Fields }>;

/** A sample character as the system defines it: each attribute at its default, and the character's other data. */
export function sampleCharacter(b: Bundle): { attributes: { name: string; value: number }[]; data: { name: string; type: string }[] } {
  const fields = kindsOf(b).character?.fields ?? {};
  const value = fields.attributes?.default ?? 10;
  return {
    attributes: attributesOf(b).map((name) => ({ name, value })),
    data: Object.entries(fields).filter(([k]) => k !== "attributes").map(([name, f]) => ({ name, type: String(f.type ?? "") })),
  };
}

/** What a system is made of, read only (V1): its kinds, each with its data and the events that name it, and counts. */
export function domainOf(b: Bundle) {
  const x = b as unknown as Loose;
  const platform = ((x.system as Loose).requiresPlatform ?? {}) as { kinds?: string[]; events?: string[] };
  const rules = (x.rules ?? []) as { when?: string | string[] }[];
  const reacting = (e: string) => rules.filter((r) => (Array.isArray(r.when) ? r.when : [r.when]).includes(e)).length;
  const events = Object.entries((x.events ?? {}) as Record<string, { roles?: Record<string, { kind?: string }> }>);
  const kinds = Object.entries(kindsOf(b)).map(([id, k]) => ({
    id,
    platform: !!k.extends && (platform.kinds ?? []).includes(k.extends),
    fields: Object.entries(k.fields ?? {}).map(([name, f]) => ({ name, type: String(f.type ?? "") })),
    // Until events name their owning role (V3, the SD2 design note), an event sits under its first role's kind.
    events: events.filter(([, e]) => { const first = Object.values(e.roles ?? {})[0]?.kind; return first === id || (id === "character" && first === "creature"); })
      .map(([name]) => ({ name, rules: reacting(name) })),
  }));
  return {
    kinds,
    platformEvents: (platform.events ?? []).map((name) => ({ name, rules: reacting(name) })),
    counts: { kinds: kinds.length, events: events.length, rules: rules.length, examples: ((x.specs ?? []) as unknown[]).length },
  };
}

// ── V2 (docs/figma-journeys.md, "V2 in detail"): one rule from a sentence, examples, the sandbox ──────────────────

/** A value in a sentence: something the event carries, something the character holds, or a number. */
export type Operand = { event: string } | { character: string } | { number: number };
export type Comparison = "more" | "less" | "equal" | "atLeast" | "atMost";
/** A rule as the designer builds it from choices (frame 4): when, if, then one value changes, and what players see. */
export type Sentence = {
  name: string;
  when: string;
  /** The event's role the rule is about (the character dealt damage: "target"). */
  who: string;
  if?: { left: Operand; is: Comparison; right: Operand };
  change: { value: string; way: "lose" | "gain" | "becomes"; amount: Operand };
  told?: string;
};
export const COMPARISON_WORDS: Record<Comparison, string> = { more: "is more than", less: "is less than", equal: "equals", atLeast: "is at least", atMost: "is at most" };
const COMPARISON_OP: Record<Comparison, string> = { more: ">", less: "<", equal: "==", atLeast: ">=", atMost: "<=" };

type Ev = { roles?: Record<string, { kind?: string; count?: string }>; fields?: Record<string, string>; say?: string };
const eventsOf = (b: Bundle) => ((b as unknown as Loose).events ?? {}) as Record<string, Ev>;
const holdsNumbers = (b: Bundle) => [...attributesOf(b), ...Object.entries(kindsOf(b).character?.fields ?? {}).filter(([, f]) => f.type === "int").map(([k]) => k)];
const isAttribute = (b: Bundle, v: string) => attributesOf(b).includes(v);
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "rule";

/** The values in scope for a rule on an event, in words: its roles, its fields, and what the character holds. */
export function valuesInScope(b: Bundle, when: string, who: string) {
  const e = eventsOf(b)[when];
  if (!e) return null;
  return {
    roles: Object.entries(e.roles ?? {}).map(([name, r]) => ({ name, kind: r.kind ?? "", optional: r.count === "optional" })),
    fields: Object.entries(e.fields ?? {}).map(([name, type]) => ({ name, type, number: type === "int" })),
    holds: holdsNumbers(b),
    who,
  };
}

const operandExpr = (b: Bundle, o: Operand) =>
  "number" in o ? String(o.number) : "event" in o ? o.event : isAttribute(b, o.character) ? `character.attributes.${o.character.replace(/ /g, "_")}` : `character.${o.character}`;

/** A bundle rule from a sentence; the sentence rides on it (`written`) so the rule reads back in the same words. */
export function ruleFromSentence(b: Bundle, s: Sentence, id?: string) {
  const amount = operandExpr(b, s.change.amount);
  const step: Loose = { change: `character.${s.change.value}` };
  if (s.change.way === "becomes") step.to = amount; else step.by = s.change.way === "lose" ? `0 - (${amount})` : amount;
  if (s.told?.trim()) step.say = s.told.trim().replace(/[{}]/g, "");
  const kind = eventsOf(b)[s.when]?.roles?.[s.who]?.kind ?? "creature";
  return {
    id: id ?? `mine.${slug(s.name)}`, name: s.name.trim(), when: s.when,
    inputs: { character: { kind, from: s.who } },
    ...(s.if ? { if: `${operandExpr(b, s.if.left)} ${COMPARISON_OP[s.if.is]} ${operandExpr(b, s.if.right)}` } : {}),
    then: [step], written: s,
  };
}

/** A sentence in words, as frame 4 reads it. */
export function sentenceWords(s: Sentence): string[] {
  const op = (o: Operand) => ("number" in o ? String(o.number) : "event" in o ? `the ${asWords(o.event)}` : `their ${asWords(o.character)}`);
  const amount = op(s.change.amount);
  return [
    `When ${asWords(s.who) === "target" ? "a character" : `the ${asWords(s.who)}`} ${eventVerb(s.when)},`,
    ...(s.if ? [`if ${op(s.if.left)} ${COMPARISON_WORDS[s.if.is]} ${op(s.if.right)},`] : []),
    s.change.way === "becomes" ? `their ${asWords(s.change.value)} becomes ${amount}` : `they ${s.change.way} ${amount} ${asWords(s.change.value)}`,
    ...(s.told?.trim() ? [`and are told: "${s.told.trim()}"`] : []),
  ];
}
/** "DamageDealt" read as what happens to the one it's about: "is dealt damage". */
export const eventVerb = (when: string) => { const w = asWords(when).split(" "); const last = w.pop()!; return w.length && /(ed|t|n)$/.test(last) ? `is ${last} ${w.join(" ")}` : asWords(when); };

type SystemRule = { id: string; name?: string; when: string | string[]; written?: Sentence };
export const rulesOf = (b: Bundle) => ((b as unknown as Loose).rules ?? []) as SystemRule[];
export const writtenRules = (b: Bundle) => rulesOf(b).filter((r) => r.written);

/** The system with this rule added, or replaced (same id): checked whole, as every system is when it loads. */
export function withRule(b: Bundle, s: Sentence, id?: string): { ok: true; bundle: Bundle; id: string } | { ok: false; problems: string[] } {
  const problems: string[] = [];
  if (!s.name.trim()) problems.push("A rule needs a name.");
  if (!eventsOf(b)[s.when]) problems.push(`${nice(asWords(s.when))} isn't something that can happen in this system.`);
  else if (!eventsOf(b)[s.when]!.roles?.[s.who]) problems.push(`${nice(asWords(s.when))} isn't about a ${asWords(s.who)}.`);
  if (!holdsNumbers(b).includes(s.change.value)) problems.push(`A character holds no number called ${asWords(s.change.value)}.`);
  const fields = eventsOf(b)[s.when]?.fields ?? {};
  for (const o of [s.if?.left, s.if?.right, s.change.amount]) {
    if (o && "event" in o && fields[o.event] !== "int") problems.push(`${nice(asWords(s.when))} carries no number called ${asWords(o.event)}.`);
    if (o && "character" in o && !holdsNumbers(b).includes(o.character)) problems.push(`A character holds no number called ${asWords(o.character)}.`);
  }
  const rule = ruleFromSentence(b, s, id);
  // A new rule never replaces one: its name (and so its id) must be its own.
  if (!id && rulesOf(b).some((r) => r.id === rule.id || (r.name ?? "").toLowerCase() === rule.name.toLowerCase())) problems.push(`There's already a rule called ${rule.name}. Give this one another name.`);
  if (problems.length) return { ok: false, problems };
  const out = clone(b) as unknown as Loose;
  const at = rulesOf(b).findIndex((r) => r.id === rule.id);
  out.rules = at >= 0 ? rulesOf(b).map((r, i) => (i === at ? rule : r)) : [...rulesOf(b), rule];
  const checked = validateBundle(out as never);
  return checked.length ? { ok: false, problems: checked } : { ok: true, bundle: out as unknown as Bundle, id: rule.id };
}

// Examples: given/when/then, run on the system's own interpreter with the sandbox's platform.

/** One thing given for an example or the sandbox: a character by name, with the values it holds. */
export type Given = { character: string; values?: Record<string, number>; health?: { max: number; current: number; temporary: number } };
export type Then = { value: string; of: string; is: number } | { told: string } | { event: string; with?: Record<string, unknown> };
export type Example = { name: string; rule?: string; given: Given[]; when: { event: string; with: Record<string, unknown> }; then: Then[] };
export type ExampleResult = { name: string; passes: boolean; expected: string[]; got: string[]; ran: boolean; why?: string; reads?: string };

type Thing = { name: string; attributes: Record<string, number>; statuses: never[]; mods: never[]; items: never[]; concentratingOn: never[]; health: { max: number; current: number; temporary: number }; [k: string]: unknown };

/** Things built from the system: each attribute at the character's default, then the values given. */
export function thingsFrom(b: Bundle, given: Given[]): Thing[] {
  const sample = sampleCharacter(b);
  return given.map((g) => ({
    name: g.character,
    attributes: { ...Object.fromEntries(sample.attributes.map((a) => [a.name.replace(/ /g, "_"), a.value])), ...Object.fromEntries(Object.entries(g.values ?? {}).filter(([k]) => isAttribute(b, k)).map(([k, v]) => [k.replace(/ /g, "_"), v])) },
    ...Object.fromEntries(Object.entries(g.values ?? {}).filter(([k]) => !isAttribute(b, k))),
    statuses: [], mods: [], items: [], concentratingOn: [],
    health: { ...(g.health ?? { max: 20, current: 20, temporary: 0 }) },
  }));
}

/** The sandbox's platform: nothing worn, nothing hidden; it folds what changes a thing (health, ValueChanged). */
export function sandboxPlatform(things: Thing[], possession: Record<string, unknown> = gear as unknown as Record<string, unknown>) {
  return {
    modifiers: () => [], worn: () => [], sees: () => true, creatures: () => things, effectsOn: () => [], keptUpBy: () => [],
    alive: (c: unknown) => (c as Thing).health.current > 0, ...possession,
  };
}
export function fold(e: { type: string; [k: string]: unknown }) {
  if (e.type === "ValueChanged") { const t = e.thing as Thing; if (t.attributes && (e.value as string).replace(/ /g, "_") in t.attributes) t.attributes[(e.value as string).replace(/ /g, "_")] = e.to as number; else t[e.value as string] = e.to; }
  if (e.type === "HealthChanged") { const t = e.subject as Thing; t.health = { ...t.health, current: e.current as number, temporary: e.temporary as number }; }
}

/** What an event says, in the system's own words, with each thing by its name. */
export function eventWords(b: Bundle, e: { type: string; [k: string]: unknown }, fill: (words: string, e: { type: string; [k: string]: unknown }) => string): string {
  if (e.type === "ValueChanged") return `${(e.thing as Thing).name}: ${nice(asWords(e.value as string))} ${e.from} → ${e.to}.`;
  const say = eventsOf(b)[e.type]?.say;
  try { return say ? fill(say, e) : nice(asWords(e.type)) + "."; } catch { return nice(asWords(e.type)) + "."; }
}

export type LogLine = { event: string; words: string; told?: { who: string; words: string }; rule?: string };

/**
 * Something made to happen to things built from the system (the sandbox, and an example's "when"): every event it
 * leads to, in the system's words, and the things after. Nothing is kept; a rule that waits on a roll stops there.
 */
export function happen(b: Bundle, things: Thing[], when: { event: string; with: Record<string, unknown> }) {
  const sys = loadSystem(b, sandboxPlatform(things) as never, { fold: fold as never });
  const byName = (v: unknown) => (typeof v === "string" ? things.find((t) => t.name === v) ?? v : v);
  const roles = eventsOf(b)[when.event]?.roles ?? {};
  const ev = { type: when.event, ...Object.fromEntries(Object.entries(when.with).map(([k, v]) => [k, k in roles ? byName(v) : v])) };
  const run = sys.handle(ev);
  const log: LogLine[] = run.events.map((e) => ({
    event: e.type, words: eventWords(b, e, sys.words),
    ...(e.type === "ValueChanged" && e.told ? { told: { who: (e.thing as Thing).name, words: String(e.told) } } : {}),
    ...(e.type === "ValueChanged" ? { rule: String(e.by) } : {}),
  }));
  return { log, events: run.events, things, rejected: run.rejected?.say ?? null };
}

const expectWords = (t: Then) => ("of" in t ? `${t.of}'s ${nice(asWords(t.value))} becomes ${t.is}` : "told" in t ? `${t.told} is told why` : `${nice(asWords(String(t.event)))}`);

/** Runs an example: given things, when an event, then what should follow; answers what came out where it differs. */
export function runExample(b: Bundle, ex: Example): ExampleResult {
  let expected: string[] = [];
  try {
    expected = ex.then.map(expectWords);
    const things = thingsFrom(b, ex.given);
    const { log, events } = happen(b, things, ex.when);
    const got: string[] = [];
    let passes = true;
    for (const t of ex.then) {
      if ("value" in t) {
        const th = things.find((x) => x.name === t.of);
        const now = th ? Number(th.attributes[t.value.replace(/ /g, "_")] ?? th[t.value]) : NaN;
        if (now !== t.is) passes = false;
        got.push(`${t.of}'s ${nice(asWords(t.value))} is ${now}`);
      } else if ("told" in t) {
        const told = log.find((l) => l.told?.who === t.told);
        if (!told) passes = false;
        got.push(told ? `${t.told} is told: "${told.told!.words}"` : `${t.told} isn't told anything`);
      } else {
        // An expected event: the first of its type whose fields match those named (a thing by its name).
        const same = (v: unknown, w: unknown) => (v && typeof v === "object" && "name" in (v as object) ? (v as Thing).name === w : JSON.stringify(v) === JSON.stringify(w));
        const at = events.findIndex((e) => e.type === t.event && Object.entries(t.with ?? {}).every(([k, w]) => same(e[k], w)));
        const any = log.find((l) => l.event === t.event);
        if (at < 0) passes = false;
        got.push(at >= 0 ? log[at]!.words : any ? any.words : `no ${asWords(t.event)}`);
      }
    }
    // Why, in words: the rule's condition with this example's values in it.
    const s = writtenRules(b).find((r) => r.id === ex.rule)?.written;
    let reads: string | undefined;
    if (!passes && s?.if) {
      const g = ex.given[0], val = (o: Operand) => ("number" in o ? o.number : "event" in o ? ex.when.with[o.event] : g?.values?.[o.character] ?? thingsFrom(b, [{ character: "x" }])[0]!.attributes[o.character.replace(/ /g, "_")]);
      const op = (o: Operand) => ("number" in o ? String(o.number) : "event" in o ? `the ${asWords(o.event)}` : `their ${nice(asWords(o.character))}`);
      reads = `the rule reads "if ${op(s.if.left)} ${COMPARISON_WORDS[s.if.is]} ${op(s.if.right)}", and here that's ${val(s.if.left)} and ${val(s.if.right)}`;
    }
    return { name: ex.name, passes, expected, got, ran: true, ...(reads ? { reads } : {}) };
  } catch (e) {
    return { name: ex.name, passes: false, expected, got: [], ran: false, why: (e as Error).message };
  }
}

export const examplesOf = (b: Bundle, rule?: string) => (((b as unknown as Loose).specs ?? []) as Example[]).filter((s) => (rule ? s.rule === rule : true));

/** The system with an example of a rule added (at === undefined) or replaced, checked: its things and event must be the system's. */
export function withExample(b: Bundle, ex: Example, at?: number): { ok: true; bundle: Bundle } | { ok: false; problems: string[] } {
  const problems: string[] = [];
  if (!ex.name.trim()) problems.push("An example needs a name.");
  if (!eventsOf(b)[ex.when.event]) problems.push(`${nice(asWords(ex.when.event))} isn't something that can happen in this system.`);
  if (!ex.given.length) problems.push("An example needs someone it happens to.");
  for (const g of ex.given) for (const k of Object.keys(g.values ?? {})) if (!holdsNumbers(b).includes(k)) problems.push(`A character holds no number called ${asWords(k)}.`);
  if (problems.length) return { ok: false, problems };
  const out = clone(b) as unknown as Loose;
  const all = [...(((out.specs ?? []) as Example[]))];
  const mine = all.map((s, i) => [s, i] as const).filter(([s]) => s.rule === ex.rule);
  if (at === undefined) all.push(ex); else if (mine[at]) all[mine[at]![1]] = ex; else return { ok: false, problems: ["There's no such example."] };
  out.specs = all;
  return { ok: true, bundle: out as unknown as Bundle };
}
