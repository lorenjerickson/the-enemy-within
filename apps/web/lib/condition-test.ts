import type { FilterDraft, FilterView, ConditionDraft, ConditionTest, ConditionValue, ConditionView, ConditionVocabulary } from "@wanderlust/contracts";

/** What a test can name where it stands: the inputs, and each list's "it". */
export type Scope = { id: string; label: string; type: string }[];
type Vocabulary = Pick<ConditionVocabulary, "facts" | "formulas" | "paths">;

export const empty: ConditionValue = { is: "path", root: "", path: [] };
export const compare = (a: ConditionValue = empty): ConditionTest => ({ is: "compare", op: "==", a, b: { is: "number", value: 0 } });

export function draftOf(c?: ConditionView): ConditionDraft {
  return c ? { name: c.name, inputs: c.inputs.map(({ id, name, type }) => ({ id, name, type })), test: c.test, examples: c.examples.map((e) => e.example) }
    : { name: "", inputs: [{ id: "creature", name: "creature", type: "creature" }], test: compare(), examples: [] };
}

export function filterDraftOf(f?: FilterView): FilterDraft {
  return f ? { name: f.name, inputs: f.inputs.map(({ id, name, type }) => ({ id, name, type })), list: f.list ?? empty, item: f.item, test: f.test, first: f.first, examples: f.examples.map((e) => e.example) }
    : { name: "", inputs: [{ id: "creature", name: "creature", type: "creature" }], list: empty, item: "it", test: compare(), first: false, examples: [] };
}

export function inputId(name: string, taken: string[]) {
  const words = name.toLowerCase().replace(/[^a-z0-9 ]/g, "").split(/\s+/).filter(Boolean);
  const stem = (words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w)).join("").replace(/^[0-9]+/, "") || "input").slice(0, 26);
  for (let n = 1; ; n++) if (!taken.includes(n === 1 ? stem : stem + n)) return n === 1 ? stem : stem + n;
}

/** Everything of one thing a comparison can read, and its own list of choices when it has one. */
export function pathOf(v: ConditionValue, scope: Scope, words: Vocabulary) {
  if (v.is !== "path") return undefined;
  const type = scope.find((s) => s.id === v.root)?.type;
  return words.paths[type ?? ""]?.find((p) => p.path.join(".") === v.path.join("."));
}

/** What a list holds, so "it" offers the right values. */
export function heldBy(v: ConditionValue, words: Vocabulary, scope: Scope = []) {
  if (v.is === "path") return scope.find((s) => s.id === v.root)?.type === "creatures" ? "creature" : "any";
  if (v.is !== "call") return "any";
  return words.facts.find((f) => f.fn === v.fn)?.of ?? words.formulas.find((f) => f.fn === v.fn)?.of ?? "any";
}

/** A call with each input filled where only one thing of that type is at hand. */
export function callOf(fn: string, inputs: string[], scope: Scope): { fn: string; args: ConditionValue[] } {
  const used = new Set<string>();
  // Inside a list, a test is nearly always about "it".
  const near = [...scope].sort((a, b) => Number(b.label === "it") - Number(a.label === "it"));
  return { fn, args: inputs.map((type) => {
    if (type === "text") return { is: "text", value: "" } as const;
    const next = near.find((s) => s.type === type && !used.has(s.id));
    if (next) used.add(next.id);
    return { is: "path", root: next?.id ?? "", path: [] } as const;
  }) };
}

export function itemName(scope: Scope) {
  for (let n = 1; ; n++) if (!scope.some((s) => s.id === (n === 1 ? "it" : "it" + n))) return n === 1 ? "it" : "it" + n;
}
