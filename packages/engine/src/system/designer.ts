/**
 * V1 (docs/figma-journeys.md, "V1 in detail"): what a system designer does to a bundle, as data. A designer starts a
 * system from nothing (the platform's own concepts) or as an independent copy of any system they can see, changes its
 * attributes, and sees a sample character built from it. Every change is checked whole (validate.ts) before it's kept.
 */
import { loadSystem, type Bundle } from "./interpreter.ts";
import { possession as gear } from "../gear.ts";
import { validateBundle } from "./validate.ts";
import { turnOfTheCentury as tew } from "./bundles.ts";

type Loose = Record<string, unknown>;
const clone = <T>(x: T): T => structuredClone(x);

/** The platform's own concepts, with no rules: what "Nothing yet" starts from. */
export function scratchBundle(id: string, name: string, platform: unknown, measures: Measures = "imperial"): Bundle {
  return {
    $format: "wanderlust.system-bundle/0.1",
    // V4a: a system from nothing measures as its designer chose, and has no token's space until they set one.
    system: { id, name, version: "0.1.0", summary: "", requiresPlatform: clone(platform), measures, tokenSpace: null },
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
export const nice = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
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

type Fields = Record<string, { type?: string; default?: number; values?: string[]; link?: boolean }>;
const kindsOf = (b: Bundle) => ((b as unknown as Loose).kinds ?? {}) as Record<string, { extends?: string; name?: string; mine?: boolean; fields?: Fields }>;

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
  const events = Object.entries((x.events ?? {}) as Record<string, Ev & { owner?: string }>);
  // V3: an event sits under its owner's kind; one with no owner yet, under its first role's kind (the SD2 design note).
  const ownerKind = (e: Ev & { owner?: string }) => (e.owner ? e.roles?.[e.owner]?.kind : Object.values(e.roles ?? {})[0]?.kind);
  const kinds = Object.entries(kindsOf(b)).map(([id, k]) => ({
    id, name: k.name ?? nice(asWords(id)), mine: !!k.mine,
    platform: !!k.extends && (platform.kinds ?? []).includes(k.extends),
    fields: Object.entries(k.fields ?? {}).map(([name, f]) => ({ name, type: String(f.type ?? ""), ...(f.values ? { values: f.values } : {}), ...(f.link ? { link: true } : {}) })),
    events: events.filter(([, e]) => { const o = ownerKind(e); return o === id || (id === "character" && o === "creature"); })
      .map(([name, e]) => ({
        name, rules: reacting(name), phrase: phraseOf(b, name), owner: e.owner ?? null,
        roles: Object.entries(e.roles ?? {}).map(([role, r]) => ({ role, kind: r.kind === "creature" ? "character" : String(r.kind ?? ""), optional: r.count === "optional" })),
        fields: Object.entries(e.fields ?? {}).map(([field, type]) => ({ field, type: String(type) })),
        written: writtenRules(b).filter((r) => r.when === name).map((r) => ({ id: r.id, name: r.name ?? r.id })),
      })),
  }));
  return {
    kinds,
    platformEvents: (platform.events ?? []).map((name) => ({ name, rules: reacting(name) })),
    counts: { kinds: kinds.length, events: events.length, rules: rules.length, examples: ((x.specs ?? []) as unknown[]).length },
  };
}

// ── V3 (docs/figma-journeys.md, "V3 in detail"): a kind of my own, its data, and what can happen to it ─────────────

const ARTICLES = new Set(["a", "an", "the", "is", "are", "its", "their", "his", "her", "it"]);
/** A kind's id from its name: "Omen" is "omen", "Lost Relic" is "lostRelic". */
export const idFrom = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/).filter(Boolean).map((w, i) => (i ? nice(w) : w)).join("");
/** An event's name from its phrase: "an omen is revealed" is OmenRevealed. */
export const eventNameFrom = (phrase: string) => phrase.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/).filter((w) => w && !ARTICLES.has(w)).map(nice).join("");

/** An event in the system's words: its own phrase, or one guessed from its name and who it's about. */
export function phraseOf(b: Bundle, name: string): string {
  const e = eventsOf(b)[name] as (Ev & { phrase?: string; owner?: string }) | undefined;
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
const article = (w: string) => (/^[aeiou]/.test(w) ? "an" : "a");

/** The system with a kind of my own added: a name, no data yet; the platform's kinds stay as they are. */
export function withKind(b: Bundle, name: string): { ok: true; bundle: Bundle; id: string } | { ok: false; problems: string[] } {
  const id = idFrom(name);
  if (!name.trim()) return { ok: false, problems: ["A kind needs a name."] };
  if (!/^[a-z][a-zA-Z0-9]{0,29}$/.test(id)) return { ok: false, problems: ["A kind's name is letters, numbers and spaces, up to 30."] };
  if (kindsOf(b)[id] || id === "creature" || Object.values(kindsOf(b)).some((k) => (k.name ?? "").toLowerCase() === name.trim().toLowerCase()))
    return { ok: false, problems: [`There's already a kind called ${nice(name.trim())}.`] };
  const out = clone(b) as unknown as Loose;
  out.kinds = { ...(out.kinds as Loose), [id]: { name: nice(name.trim()), mine: true, fields: {} } };
  const checked = validateBundle(out as never);
  return checked.length ? { ok: false, problems: checked } : { ok: true, bundle: out as unknown as Bundle, id };
}

/** A field as the designer gives it: a name, and a type in words' terms (a kind's id for a link). */
export type FieldIn = { name: string; type: "int" | "text" | "bool" | "enum" | string; values?: string[] };
const FIELD_TYPES = new Set(["int", "text", "bool", "enum"]);
/** Where a kind's field is used: the rules and examples that name it. */
export function fieldUsers(b: Bundle, field: string): string[] {
  const re = new RegExp(`(\\.|")${field}(\\b|")`);
  const rules = rulesOf(b).filter((r) => re.test(JSON.stringify({ ...r, written: undefined }))).map((r) => `the rule ${r.name ?? asWords(String(r.id).split(".").pop()!)}`);
  const ex = examplesOf(b).filter((e) => re.test(JSON.stringify(e.given)));
  return [...rules, ...(ex.length ? [`${ex.length} example${ex.length > 1 ? "s" : ""}`] : [])];
}

/**
 * A kind's data, as a whole new list (V1's attributes' shape): added, renamed, reordered, removed. A field a rule or
 * example uses can't be removed or renamed; the platform's kinds can't change here. Checked whole.
 */
export function withFields(b: Bundle, kind: string, next: FieldIn[]): { ok: true; bundle: Bundle } | { ok: false; problems: string[] } {
  const k = kindsOf(b)[kind];
  if (!k) return { ok: false, problems: ["There's no such kind."] };
  if (!k.mine) return { ok: false, problems: [`${nice(k.name ?? kind)} came with the system you started from; its data changes in a later step.`] };
  const problems: string[] = [];
  const ids = next.map((f) => idFrom(f.name));
  if (next.some((f) => !f.name.trim())) problems.push("A field needs a name.");
  const dup = ids.find((x, i) => x && ids.indexOf(x) !== i);
  if (dup) problems.push(`${article(asWords(k.name ?? kind))} ${asWords(k.name ?? kind)} already has ${nice(asWords(dup))}.`.replace(/^./, (c) => c.toUpperCase()));
  for (const f of next) {
    if (!FIELD_TYPES.has(f.type) && !kindsOf(b)[f.type] && f.type !== "character") problems.push(`${nice(f.name)}: there's no kind ${f.type} to link to.`);
    if (f.type === "enum" && !(f.values ?? []).filter((v) => v.trim()).length) problems.push(`${nice(f.name)}: say the choices it's one of.`);
  }
  for (const gone of Object.keys(k.fields ?? {}).filter((x) => !ids.includes(x))) {
    const users = fieldUsers(b, gone);
    if (users.length) problems.push(`${nice(asWords(gone))} is used by ${words(users)}, so it can't be removed or renamed yet.`);
  }
  if (problems.length) return { ok: false, problems };
  const out = clone(b) as unknown as Loose;
  const fields = Object.fromEntries(next.map((f, i) => [ids[i], f.type === "enum" ? { type: "enum", values: f.values!.map((v) => v.trim()).filter(Boolean) }
    : FIELD_TYPES.has(f.type) ? { type: f.type } : { type: f.type === "character" ? "character" : f.type, link: true }]));
  (out.kinds as Loose)[kind] = { ...k, fields };
  const checked = validateBundle(out as never);
  return checked.length ? { ok: false, problems: checked } : { ok: true, bundle: out as unknown as Bundle };
}

/** An event as the designer writes it: its phrase, the kind it happens to (the owner), who else takes part, what it carries. */
export type EventIn = { phrase: string; owner: { role: string; kind: string }; others: { role: string; kind: string; optional?: boolean }[]; fields: { name: string; type: "int" | "text" | "bool" }[] };
const roleKind = (k: string) => (k === "character" ? "creature" : k);

/** The system with an event of my own added, or one of mine changed (same name). Checked whole. */
export function withEvent(b: Bundle, e: EventIn, existing?: string): { ok: true; bundle: Bundle; name: string } | { ok: false; problems: string[] } {
  const problems: string[] = [];
  const name = existing ?? eventNameFrom(e.phrase);
  if (!e.phrase.trim()) problems.push("An event needs words: what happens, e.g. \"an omen is revealed\".");
  else if (!name) problems.push("Say what happens in a few words, e.g. \"an omen is revealed\".");
  const all = eventsOf(b) as Record<string, Ev & { mine?: boolean }>;
  if (!existing && all[name]) problems.push(`There's already an event "${phraseOf(b, name)}".`);
  if (existing && !all[existing]?.mine) problems.push("That event came with the system you started from; only its words change here.");
  const roles = [e.owner, ...e.others].map((r) => ({ ...r, role: idFrom(r.role) }));
  const rdup = roles.map((r) => r.role).find((x, i, xs) => xs.indexOf(x) !== i);
  if (rdup) problems.push(`Two take part as ${asWords(rdup)}: give each its own name.`);
  for (const r of roles) if (!kindsOf(b)[r.kind] && r.kind !== "character") problems.push(`There's no kind ${r.kind}.`);
  for (const f of e.fields) if (!["int", "text", "bool"].includes(f.type)) problems.push(`${nice(f.name)}: a number, words, or yes or no.`);
  if (existing) for (const gone of Object.keys(all[existing]?.fields ?? {}).filter((f) => !e.fields.some((x) => idFrom(x.name) === f))) {
    const users = rulesOf(b).filter((r) => r.when === existing && JSON.stringify(r).includes(gone));
    if (users.length) problems.push(`${nice(asWords(gone))} is used by the rule ${users.map((u) => u.name ?? u.id).join(", ")}, so it can't be removed yet.`);
  }
  if (problems.length) return { ok: false, problems };
  const out = clone(b) as unknown as Loose;
  out.events = { ...(out.events as Loose), [name]: {
    mine: true, phrase: e.phrase.trim(), owner: roles[0]!.role,
    roles: Object.fromEntries(roles.map((r, i) => [r.role, { kind: roleKind(r.kind), count: i > 0 && e.others[i - 1]?.optional ? "optional" : "one" }])),
    fields: Object.fromEntries(e.fields.map((f) => [idFrom(f.name), f.type])),
    say: e.phrase.trim().charAt(0).toUpperCase() + e.phrase.trim().slice(1) + ".",
  } };
  const checked = validateBundle(out as never);
  return checked.length ? { ok: false, problems: checked } : { ok: true, bundle: out as unknown as Bundle, name };
}

/** Any event's words (the copy's too): the phrase the rule's sentence, Reacts to and the sandbox read. */
export function withPhrase(b: Bundle, event: string, phrase: string): { ok: true; bundle: Bundle } | { ok: false; problems: string[] } {
  if (!eventsOf(b)[event]) return { ok: false, problems: ["There's no such event."] };
  if (!phrase.trim()) return { ok: false, problems: ["An event needs words: what happens."] };
  const out = clone(b) as unknown as Loose;
  (out.events as Record<string, Loose>)[event] = { ...(out.events as Record<string, Loose>)[event], phrase: phrase.trim() };
  return { ok: true, bundle: out as unknown as Bundle };
}

// ── V2 (docs/figma-journeys.md, "V2 in detail"): one rule from a sentence, examples, the sandbox ──────────────────

/** A value in a sentence: something the event carries, something the character holds, or a number. */
/** V3: `thing` is another role of the event (the omen), `value` a number its kind holds (Strength). */
/** V3b: `choice` is a value of one of the system's lists (brine), compared with what the event carries ("is", "is not"). */
export type Operand = { event: string } | { character: string } | { number: number } | { thing: string; value: string } | { choice: string };
export type Comparison = "more" | "less" | "equal" | "atLeast" | "atMost" | "is" | "isNot";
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
export const COMPARISON_WORDS: Record<Comparison, string> = { more: "is more than", less: "is less than", equal: "equals", atLeast: "is at least", atMost: "is at most", is: "is", isNot: "is not" };
const COMPARISON_OP: Record<Comparison, string> = { more: ">", less: "<", equal: "==", atLeast: ">=", atMost: "<=", is: "==", isNot: "!=" };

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
    // V3b: a field typed by one of the system's lists ("damageType?") offers that list's values.
    fields: Object.entries(e.fields ?? {}).map(([name, type]) => { const l = listOfType(b, type); return { name, type, number: type === "int", ...(l ? { list: l, choices: listValues(b, l) } : {}) }; }),
    holds: holdsNumbers(b),
    who,
    /** V3: the numbers each other thing taking part holds (the omen's Strength). */
    others: Object.entries(e.roles ?? {}).filter(([n, r]) => n !== who && r.kind && kindsOf(b)[r.kind]?.mine)
      .map(([role, r]) => ({ role, kind: r.kind!, numbers: Object.entries(kindsOf(b)[r.kind!]!.fields ?? {}).filter(([, f]) => f.type === "int").map(([f]) => f) })),
  };
}

const operandExpr = (b: Bundle, o: Operand) =>
  "choice" in o ? `'${o.choice.replace(/'/g, "")}'` : "number" in o ? String(o.number) : "thing" in o ? `${o.thing}.${o.value}` : "event" in o ? o.event : isAttribute(b, o.character) ? `character.attributes.${o.character.replace(/ /g, "_")}` : `character.${o.character}`;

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
export function sentenceWords(s: Sentence, phrase?: string): string[] {
  const op = (o: Operand) => ("choice" in o ? o.choice : "number" in o ? String(o.number) : "thing" in o ? `the ${asWords(o.thing)}'s ${asWords(o.value)}` : "event" in o ? `the ${asWords(o.event)}` : `their ${asWords(o.character)}`);
  const amount = op(s.change.amount);
  return [
    phrase ? `When ${phrase}${/\bcharacter\b/.test(phrase) ? "" : ` (about the ${asWords(s.who)})`},` : `When ${asWords(s.who) === "target" ? "a character" : `the ${asWords(s.who)}`} ${eventVerb(s.when)},`,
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

/** Every rule by name, with the events that trigger it under the entity each belongs to; or the system's or platform's own. */
export function rulesListed(b: Bundle) {
  const kinds = kindsOf(b);
  const owner = (name: string) => {
    const e = eventsOf(b)[name] as (Ev & { owner?: string }) | undefined;
    const kind = e?.owner ? e.roles?.[e.owner]?.kind : Object.values(e?.roles ?? {})[0]?.kind;
    if (!e) return "Platform";
    if (!kind) return "System";
    return (kinds[kind] ?? (kind === "creature" ? kinds.character : undefined))?.name ?? nice(asWords(kind));
  };
  return rulesOf(b).map((r) => ({
    id: r.id, name: r.name ?? nice(asWords(r.id.replace(/[._]/g, " "))), written: !!r.written,
    when: [r.when].flat().map((event) => ({ entity: owner(event), event: phraseOf(b, event) })),
  }));
}

/** The system with this rule added, or replaced (same id): checked whole, as every system is when it loads. */
export function withRule(b: Bundle, s: Sentence, id?: string): { ok: true; bundle: Bundle; id: string } | { ok: false; problems: string[] } {
  const problems: string[] = [];
  if (!s.name.trim()) problems.push("A rule needs a name.");
  if (!eventsOf(b)[s.when]) problems.push(`${nice(asWords(s.when))} isn't something that can happen in this system.`);
  else if (!eventsOf(b)[s.when]!.roles?.[s.who]) problems.push(`${nice(asWords(s.when))} isn't about a ${asWords(s.who)}.`);
  if (!holdsNumbers(b).includes(s.change.value)) problems.push(`A character holds no number called ${asWords(s.change.value)}.`);
  const fields = eventsOf(b)[s.when]?.fields ?? {};
  // V3b: "is" and "is not" compare what the event carries from a list with a value of that list.
  const listed = !!s.if && (s.if.is === "is" || s.if.is === "isNot");
  if (s.if && listed) {
    const { left, right } = s.if;
    const l = "event" in left ? listOfType(b, fields[left.event] ?? "") : null;
    if (!("event" in left) || !l) problems.push(`"Is" compares something ${phraseOf(b, s.when)} carries from a list, such as its damage type.`);
    else if (!("choice" in right) || !listValues(b, l).includes(right.choice)) problems.push(`${"choice" in right ? nice(right.choice) : "That"} isn't one of the system's ${listName(l).toLowerCase()}.`);
  } else if (s.if && [s.if.left, s.if.right].some((o) => "choice" in o)) problems.push(`A value from a list is compared with "is" or "is not".`);
  if ("choice" in s.change.amount) problems.push("A value changes by a number.");
  for (const o of listed ? [s.change.amount] : [s.if?.left, s.if?.right, s.change.amount]) {
    if (o && "event" in o && fields[o.event] !== "int") problems.push(`${nice(asWords(s.when))} carries no number called ${asWords(o.event)}.`);
    if (o && "character" in o && !holdsNumbers(b).includes(o.character)) problems.push(`A character holds no number called ${asWords(o.character)}.`);
    if (o && "thing" in o) {
      const k = eventsOf(b)[s.when]?.roles?.[o.thing]?.kind;
      if (!k) problems.push(`No ${asWords(o.thing)} takes part in ${phraseOf(b, s.when)}.`);
      else if (kindsOf(b)[k]?.fields?.[o.value]?.type !== "int") problems.push(`${nice(asWords(kindsOf(b)[k]?.name ?? k))} holds no number called ${asWords(o.value)}.`);
    }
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
export type Given = { character: string; kind?: string; values?: Record<string, number>; health?: { max: number; current: number; temporary: number } };
export type Then = { value: string; of: string; is: number } | { told: string } | { event: string; with?: Record<string, unknown> };
export type Example = { name: string; rule?: string; given: Given[]; when: { event: string; with: Record<string, unknown> }; then: Then[] };
export type ExampleResult = { name: string; passes: boolean; expected: string[]; got: string[]; ran: boolean; why?: string; reads?: string };

type Thing = { name: string; attributes: Record<string, number>; statuses: never[]; mods: never[]; items: never[]; concentratingOn: never[]; health: { max: number; current: number; temporary: number }; [k: string]: unknown };

/** Things built from the system: each attribute at the character's default, then the values given. */
export function thingsFrom(b: Bundle, given: Given[]): Thing[] {
  const sample = sampleCharacter(b);
  return given.map((g) => (g.kind && g.kind !== "character" ? sampleOf(b, g.kind, g.character, g.values) : {
    name: g.character,
    attributes: { ...Object.fromEntries(sample.attributes.map((a) => [a.name.replace(/ /g, "_"), a.value])), ...Object.fromEntries(Object.entries(g.values ?? {}).filter(([k]) => isAttribute(b, k)).map(([k, v]) => [k.replace(/ /g, "_"), v])) },
    ...Object.fromEntries(Object.entries(g.values ?? {}).filter(([k]) => !isAttribute(b, k))),
    statuses: [], mods: [], items: [], concentratingOn: [],
    health: { ...(g.health ?? { max: 20, current: 20, temporary: 0 }) },
  }));
}

/** V3: a sample thing of any other kind: each field at a plain value (0, "", no, a list's first), then the values given. */
function sampleOf(b: Bundle, kind: string, name: string, values: Record<string, number> = {}): Thing {
  const fields = kindsOf(b)[kind]?.fields ?? {};
  const plain = (f: { type?: string; values?: string[] }) => (f.type === "int" ? 0 : f.type === "bool" ? false : f.type === "enum" ? f.values?.[0] ?? "" : f.type === "text" ? "" : null);
  return { name, kind, attributes: {}, statuses: [], mods: [], items: [], concentratingOn: [], health: { max: 0, current: 0, temporary: 0 },
    ...Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, plain(f as never)])), ...values };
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

export type LogLine = { event: string; words: string; told?: { who: string; words: string }; rule?: string; ruleName?: string };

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
    // V3b (Loren, 2026-12-23): a change names the rule that made it, where the rule has a name ("Brine stings").
    ...(e.type === "ValueChanged" ? { rule: String(e.by), ...(rulesOf(b).find((r) => r.id === String(e.by))?.name ? { ruleName: rulesOf(b).find((r) => r.id === String(e.by))!.name } : {}) } : {}),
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
      const g = ex.given[0], val = (o: Operand) => ("choice" in o ? o.choice : "number" in o ? o.number : "thing" in o ? ex.given.find((x) => x.character === ex.when.with[o.thing])?.values?.[o.value] ?? 0 : "event" in o ? ex.when.with[o.event] : g?.values?.[o.character] ?? thingsFrom(b, [{ character: "x" }])[0]!.attributes[o.character.replace(/ /g, "_")]);
      const op = (o: Operand) => ("choice" in o ? o.choice : "number" in o ? String(o.number) : "thing" in o ? `the ${asWords(o.thing)}'s ${nice(asWords(o.value))}` : "event" in o ? `the ${asWords(o.event)}` : `their ${nice(asWords(o.character))}`);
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
  // V3b: what the event carries from a list must be one of that list's values.
  for (const [k, v] of Object.entries(ex.when.with)) {
    const l = listOfType(b, eventsOf(b)[ex.when.event]?.fields?.[k] ?? "");
    if (l && v !== undefined && v !== "" && !listValues(b, l).includes(String(v))) problems.push(`${nice(String(v))} isn't one of the system's ${listName(l).toLowerCase()}.`);
  }
  for (const g of ex.given) for (const k of Object.keys(g.values ?? {})) {
    const kind = g.kind && g.kind !== "character" ? kindsOf(b)[g.kind] : undefined;
    if (g.kind && g.kind !== "character" && !kind) problems.push(`There's no kind ${g.kind}.`);
    else if (kind ? kind.fields?.[k]?.type !== "int" : !holdsNumbers(b).includes(k)) problems.push(`${kind ? `${article(asWords(kind.name ?? g.kind!))} ${asWords(kind.name ?? g.kind!)}` : "A character"} holds no number called ${asWords(k)}.`.replace(/^./, (c) => c.toUpperCase()));
  }
  if (problems.length) return { ok: false, problems };
  const out = clone(b) as unknown as Loose;
  const all = [...(((out.specs ?? []) as Example[]))];
  const mine = all.map((s, i) => [s, i] as const).filter(([s]) => s.rule === ex.rule);
  if (at === undefined) all.push(ex); else if (mine[at]) all[mine[at]![1]] = ex; else return { ok: false, problems: ["There's no such example."] };
  out.specs = all;
  return { ok: true, bundle: out as unknown as Bundle };
}

// ── V3b (docs/figma-journeys.md, "V3b in detail"): the system's own lists ───────────────────────────────────────

/** The platform's time (platform physics): every system's durations start with these, and no system changes them. */
export const PLATFORM_DURATIONS = ["minute", "hour", "day"] as const;
type ModifierGroup = { name: string; each?: string; value?: string; label?: string; values?: { value: string; label: string }[]; after?: { value: string; label: string }[] };
/** `mine`: an enum the designer made on the canvas, under its own `name`. */
type ListDef = { name?: string; mine?: boolean; values?: string[]; groups?: ModifierGroup[] };
/** What a system made before V3b lacks, filled from Turn of the Century when it's read, and written on its next save. */
const DEFAULT_LISTS = (tew as unknown as { lists: Record<string, ListDef> }).lists;
const LIST_NAMES: Record<string, string> = { damageType: "Damage types", durationUnit: "Durations", modifierTarget: "What modifiers change" };
/** The lists a designer changes now; durations and what modifiers change wait for effects (Loren, 2026-12-22, question 1). */
export const EDITABLE_LISTS = ["damageType"];
export const listName = (id: string) => LIST_NAMES[id] ?? nice(asWords(id));
const listDef = (b: Bundle, id: string): ListDef => (lists(b)[id] as ListDef | undefined) ?? DEFAULT_LISTS[id] ?? {};
export const listValues = (b: Bundle, id: string): string[] => [...(listDef(b, id).values ?? [])];
/** A field's type when it's one of the system's lists ("damageType?" is the damage types), else null. */
export const listOfType = (b: Bundle, type: string) => { const id = type.replace(/\?$/, ""); return id in LIST_NAMES && listDef(b, id).values ? id : null; };
/** Durations as a world uses them: the platform's, then the system's own. */
export const durationsOf = (b: Bundle) => [...PLATFORM_DURATIONS, ...listValues(b, "durationUnit")];

/** Where a list's value is used, in the designer's words: rules that name it, and examples that use it. */
export function listUsers(b: Bundle, list: string, value: string): string[] {
  const out: string[] = [];
  const named = (r: SystemRule) => (r.written ? JSON.stringify(r.written.if ?? {}).includes(`"choice":"${value}"`) : JSON.stringify(r).includes(`'${value}'`));
  const rules = rulesOf(b).filter(named).map((r) => r.name ?? asWords(r.id.replace(/[._]/g, " ")));
  if (rules.length) out.push(`the rule${rules.length > 1 ? "s" : ""} ${words(rules)}`);
  const tests = Object.values((b as unknown as { formulas?: Record<string, { expr: string; condition?: { name: string; enums?: unknown[] }; filter?: { name: string; enums?: unknown[] } }> }).formulas ?? {})
    .flatMap((f) => { const m = f.condition ?? f.filter; return m?.enums?.includes(list) && f.expr.includes(`'${value}'`) ? [m.name] : []; });
  if (tests.length) out.push(words(tests));
  const field = `"${list}":"${value}"`;
  const specs = examplesOf(b).filter((x) => JSON.stringify(x).includes(field));
  if (specs.length) out.push(specs.length === 1 ? `the example "${specs[0]!.name}"` : `${specs.length} examples`);
  return out;
}

/** What modifiers can change, by group: built from the system's own lists (each attribute, skill, movement) and its fixed targets. */
export function modifierTargetsOf(b: Bundle): { group: string; from?: string; targets: { value: string; label: string }[] }[] {
  const each = (from: string) => (from === "skill"
    ? [...new Set(Object.values(((lists(b).skill ?? DEFAULT_LISTS.skill) as { byAttribute?: Record<string, string[]> }).byAttribute ?? {}).flat())].sort()
    : from === "attribute" ? attributesOf(b) : listValues(b, from));
  const fill = (t: string, v: string) => t.replace("{v}", v).replace("{V}", nice(v));
  return (listDef(b, "modifierTarget").groups ?? []).map((g) => ({
    group: g.name, ...(g.each ? { from: g.each } : {}),
    targets: [...(g.values ?? []), ...(g.each ? each(g.each).map((v) => ({ value: fill(g.value ?? "{v}", v), label: fill(g.label ?? "{V}", v) })) : []), ...(g.after ?? [])],
  }));
}

/** The system's lists as the designer sees them (frame 9): each value with what uses it; platform values marked. */
export function listsOf(b: Bundle) {
  return [
    { id: "damageType", name: listName("damageType"), editable: true, platform: [] as string[], values: listValues(b, "damageType").map((v) => ({ value: v, users: listUsers(b, "damageType", v) })) },
    { id: "durationUnit", name: listName("durationUnit"), editable: false, platform: [...PLATFORM_DURATIONS] as string[], values: listValues(b, "durationUnit").map((v) => ({ value: v, users: [] as string[] })) },
    { id: "modifierTarget", name: listName("modifierTarget"), editable: false, platform: [] as string[], values: [] as { value: string; users: string[] }[], groups: modifierTargetsOf(b) },
    // The enums a designer made on the canvas are lists like any other.
    ...Object.keys(lists(b)).filter((id) => listDef(b, id).mine).map((id) => ({ id, name: listDef(b, id).name ?? listName(id), editable: true, platform: [] as string[], values: listValues(b, id).map((v) => ({ value: v, users: listUsers(b, id, v) })) })),
  ];
}

/**
 * The system with a list's values set to `next` (in order), like attributes: a new value is added; one that's gone was
 * removed or renamed, and is refused while anything uses it, naming what does. The lists a system lacked are written too.
 */
export function withListValues(b: Bundle, list: string, next: string[]): { ok: true; bundle: Bundle } | { ok: false; problems: string[] } {
  const mine = !!listDef(b, list).mine;
  if (!(list in LIST_NAMES) && !mine) return { ok: false, problems: [`This system has no list called ${asWords(list)}.`] };
  if (!EDITABLE_LISTS.includes(list) && !mine) return { ok: false, problems: [`You can't change ${listName(list).toLowerCase()} yet.`] };
  const one = mine ? `value of ${listDef(b, list).name}` : listName(list).toLowerCase().replace(/s$/, "");
  const clean = next.map((x) => x.trim().toLowerCase());
  const problems: string[] = [];
  if (clean.some((x) => !x)) problems.push(`A ${one} needs a name.`);
  else if (clean.some((x) => !/^[a-z][a-z ]{0,29}$/.test(x))) problems.push(`A ${one}'s name is letters and spaces, up to 30.`);
  const dup = clean.find((x, i) => x && clean.indexOf(x) !== i);
  if (dup) problems.push(`${nice(dup)} is there twice.`);
  for (const gone of listValues(b, list).filter((v) => !clean.includes(v))) {
    const users = listUsers(b, list, gone);
    if (users.length) problems.push(`${nice(gone)} is used by ${words(users)}, so it can't be removed or renamed. To free it, change ${users.length > 1 ? "them" : "it"} to another ${one}.`);
  }
  if (problems.length) return { ok: false, problems };
  const out = clone(b);
  const l = lists(out);
  if (!(out as unknown as Loose).lists) (out as unknown as Loose).lists = l;
  for (const id of Object.keys(LIST_NAMES)) if (!l[id] && DEFAULT_LISTS[id]) l[id] = clone(DEFAULT_LISTS[id]);
  l[list] = { ...((l[list] ?? {}) as Loose), values: clean };
  const checked = validateBundle(out as never);
  return checked.length ? { ok: false, problems: checked } : { ok: true, bundle: out };
}

/**
 * V4a (Loren, 2026-12-23): a system declares a measurement system, imperial or metric. Its distances and weights are
 * predefined from it, and everything built on it stores and calculates in its base unit (the foot or the meter, the
 * pound or the kilogram). The other units are fixed multiples, used only to name an amount. No grids, anywhere.
 */
export type Measures = "imperial" | "metric";
export const MEASUREMENT = {
  imperial: {
    unit: "ft", weightUnit: "lb",
    distances: [{ name: "inches", unit: "in", base: 1 / 12 }, { name: "feet", unit: "ft", base: 1 }, { name: "yards", unit: "yd", base: 3 }, { name: "miles", unit: "mi", base: 5280 }],
    weights: [{ name: "ounces", unit: "oz", base: 1 / 16 }, { name: "pounds", unit: "lb", base: 1 }, { name: "tons", unit: "ton", base: 2000 }],
  },
  metric: {
    unit: "m", weightUnit: "kg",
    distances: [{ name: "decimeters", unit: "dm", base: 0.1 }, { name: "meters", unit: "m", base: 1 }, { name: "kilometers", unit: "km", base: 1000 }],
    weights: [{ name: "grams", unit: "g", base: 0.001 }, { name: "kilograms", unit: "kg", base: 1 }, { name: "metric tons", unit: "t", base: 1000 }],
  },
} as const;
const FEET_PER_METER = 1 / 0.3048;
/** The most a token's space can be: 100 ft, or 30 m. */
const TOKEN_SPACE_MAX: Record<Measures, number> = { imperial: 100, metric: 30 };
type SystemMeta = { measures?: Measures; tokenSpace?: number | null };
const meta = (b: Bundle) => (b as unknown as { system: SystemMeta }).system;
const TEW_META = (tew as unknown as { system: SystemMeta }).system;

/**
 * How a system measures. A system made before V4a reads Turn of the Century's (imperial, a token's space of 5 ft), as its
 * lists do, and writes it on its next save; one from nothing has its designer's choice and no token's space until set.
 */
export function measurementOf(b: Bundle) {
  const m = meta(b);
  const measures: Measures = m.measures ?? TEW_META.measures ?? "imperial";
  const tokenSpace = m.tokenSpace === undefined ? (m.measures ? null : TEW_META.tokenSpace ?? null) : m.tokenSpace;
  const def = MEASUREMENT[measures];
  return {
    // Kept exact, so switching to metric and back gives the same space; a view rounds it (Loren, 2026-12-23).
    measures, unit: def.unit, weightUnit: def.weightUnit, tokenSpace,
    distances: def.distances.map((d) => ({ ...d })), weights: def.weights.map((w) => ({ ...w })),
  };
}

const withMeta = (b: Bundle, patch: SystemMeta) => {
  const out = clone(b);
  const m = meta(b), now = measurementOf(b);
  (out as unknown as { system: SystemMeta }).system = { ...meta(out), measures: now.measures, tokenSpace: m.tokenSpace === undefined ? now.tokenSpace : m.tokenSpace, ...patch };
  return out;
};

/**
 * The system measuring in `measures`. Its token's space, if set, keeps its size (5 ft becomes 1.52 m, and back again). It can
 * change until a world plays on the system; no world plays on a designer's own system until sharing (V8), which locks it.
 */
export function withMeasurement(b: Bundle, measures: string): { ok: true; bundle: Bundle } | { ok: false; problems: string[] } {
  if (measures !== "imperial" && measures !== "metric") return { ok: false, problems: ["A system measures in imperial or metric."] };
  const now = measurementOf(b);
  if (now.measures === measures) return { ok: true, bundle: withMeta(b, {}) };
  const t = meta(b).tokenSpace === undefined ? now.tokenSpace : meta(b).tokenSpace;
  const tokenSpace = t == null ? null : measures === "metric" ? t / FEET_PER_METER : t * FEET_PER_METER;
  return { ok: true, bundle: withMeta(b, { measures, tokenSpace }) };
}

/** The system with one token's space set, in its own unit: a number more than 0, up to 100 ft or 30 m. */
export function withTokenSpace(b: Bundle, value: number): { ok: true; bundle: Bundle } | { ok: false; problems: string[] } {
  const m = measurementOf(b);
  const max = TOKEN_SPACE_MAX[m.measures];
  if (!Number.isFinite(value) || value <= 0) return { ok: false, problems: ["A character token's space is a number more than 0."] };
  if (value > max) return { ok: false, problems: [`A character token's space is at most ${max} ${m.unit}.`] };
  return { ok: true, bundle: withMeta(b, { tokenSpace: value }) };
}

/**
 * What a world's GM chooses from, from the world's system (V3b, question 6): its damage types, durations (the
 * platform's, then the system's) and what modifiers change, by group. Every world plays on Turn of the Century until
 * sharing (V8), so a GM sees the same choices as before; the editors read them from here, not from the code.
 */
export function worldListsOf(b: Bundle) {
  return {
    damageTypes: listValues(b, "damageType"),
    durations: durationsOf(b),
    modifierTargets: modifierTargetsOf(b).map((g) => [g.group, g.targets.map((t) => [t.value, t.label] as [string, string])] as [string, [string, string][]]),
    measurement: (({ measures, unit, weightUnit, tokenSpace }) => ({ measures, unit, weightUnit, tokenSpace }))(measurementOf(b)),
  };
}
