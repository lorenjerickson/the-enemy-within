/**
 * V1 (docs/figma-journeys.md, "V1 in detail"): what a system designer does to a bundle, as data. A designer starts a
 * system from nothing (the platform's own concepts) or as an independent copy of any system they can see, changes its
 * attributes, and sees a sample character built from it. Every change is checked whole (validate.ts) before it's kept.
 */
import type { Bundle } from "./interpreter.ts";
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
