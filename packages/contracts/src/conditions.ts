import { z } from "zod";

/** A condition's test as the canvas edits it. The API turns it into the system's own formula, so there is no second copy. */
const word = z.string().regex(/^[A-Za-z_]\w*$/).max(60);
export type ConditionValue =
  | { is: "path"; root: string; path: string[] }
  | { is: "number"; value: number } | { is: "text"; value: string } | { is: "yes"; value: boolean } | { is: "nothing" }
  | { is: "call"; fn: string; args: ConditionValue[] }
  | { is: "count"; of: ConditionValue }
  | { is: "calc"; op: "+" | "-" | "*" | "/" | "??"; a: ConditionValue; b: ConditionValue };
const CompareOp = z.enum(["==", "!=", ">", ">=", "<", "<="]);
export type ConditionTest =
  | { is: "all" | "any"; of: ConditionTest[] }
  | { is: "not"; of: ConditionTest }
  | { is: "compare"; op: z.infer<typeof CompareOp>; a: ConditionValue; b: ConditionValue }
  | { is: "check"; fn: string; args: ConditionValue[] }
  | { is: "set"; of: ConditionValue }
  | { is: "some"; list: ConditionValue; item: string; of: ConditionTest };
const root = z.union([word, z.literal("")]); // "" is a part not chosen yet: the save says so in words
const Value: z.ZodType<ConditionValue> = z.lazy(() => z.discriminatedUnion("is", [
  z.object({ is: z.literal("path"), root, path: z.array(word).max(6) }),
  z.object({ is: z.literal("number"), value: z.number().finite() }),
  z.object({ is: z.literal("text"), value: z.string().max(100) }),
  z.object({ is: z.literal("yes"), value: z.boolean() }),
  z.object({ is: z.literal("nothing") }),
  z.object({ is: z.literal("call"), fn: root, args: z.array(Value).max(8) }),
  z.object({ is: z.literal("count"), of: Value }),
  z.object({ is: z.literal("calc"), op: z.enum(["+", "-", "*", "/", "??"]), a: Value, b: Value }),
]));
const Test: z.ZodType<ConditionTest> = z.lazy(() => z.discriminatedUnion("is", [
  z.object({ is: z.enum(["all", "any"]), of: z.array(Test).max(20) }),
  z.object({ is: z.literal("not"), of: Test }),
  z.object({ is: z.literal("compare"), op: CompareOp, a: Value, b: Value }),
  z.object({ is: z.literal("check"), fn: root, args: z.array(Value).max(8) }),
  z.object({ is: z.literal("set"), of: Value }),
  z.object({ is: z.literal("some"), list: Value, item: word, of: Test }),
]));

/** A condition as a graph of nodes from its inputs to one yes or no. A wire names the node it comes from; anything else is a value written on the input. */
const Lit = z.union([z.number().finite(), z.string().max(100), z.boolean(), z.null(), z.array(z.never()).max(0)]);
const GraphIn = z.union([
  z.object({ from: z.string().max(60), port: z.string().max(40).optional(), all: z.boolean().optional() }).strict(),
  z.object({ value: Lit }).strict(), z.object({ open: z.literal(true) }).strict(),
]);
export const ConditionGraph = z.object({ nodes: z.array(z.object({
  id: z.string().min(1).max(60), x: z.number().finite(), y: z.number().finite(), in: z.array(GraphIn).max(30),
  kind: z.enum(["inputs", "result", "all", "any", "none", "compare", "calc", "branch", "else", "read", "lookup", "count", "each", "some", "every", "no", "filter", "list", "call"]),
  op: z.enum(["==", "!=", ">", ">=", "<", "<=", "+", "-", "*", "/"]).optional(), fn: word.optional(), item: word.optional(),
  path: z.array(word).max(6).optional(), cases: z.array(Lit).max(20).optional(),
})).max(200) });
export type ConditionGraph = z.infer<typeof ConditionGraph>;

/** What an example says, by what the test reads ("c.health.current"); anything unsaid is asked for, never assumed. */
const Facts = z.record(z.string().max(300), z.union([z.number().finite(), z.string().max(100), z.boolean(), z.null()]));
export const ConditionExample = z.object({ name: z.string().trim().min(1).max(100), facts: Facts, expect: z.boolean() });
export type ConditionExample = z.infer<typeof ConditionExample>;
/** Something a test reads: an example answers each in turn. */
const Need = z.object({ key: z.string(), words: z.string(), answer: z.enum(["yesno", "number", "text", "count", "set"]), choices: z.array(z.string()).optional() });
export type ConditionNeed = z.infer<typeof Need>;
export const ConditionResult = z.object({
  /** Everything the test read, in order; `need` is the one not answered yet. */
  asked: z.array(Need),
  got: z.boolean().nullable(), passes: z.boolean(), why: z.string().optional(),
  need: Need.nullable(),
});
export type ConditionResult = z.infer<typeof ConditionResult>;

const Input = z.object({ id: z.string().max(40), name: z.string().max(40), type: z.string().max(60) });
export const ConditionDraft = z.object({ name: z.string().max(100), inputs: z.array(Input).max(8), /** Null leaves the formula as it is. */ graph: ConditionGraph.nullable(), examples: z.array(ConditionExample).max(40) });
export type ConditionDraft = z.infer<typeof ConditionDraft>;
export const SaveCondition = z.object({ condition: ConditionDraft, revision: z.number().int().positive() });
export const RemoveCondition = z.object({ revision: z.number().int().positive() });
export const TryCondition = z.object({ id: z.string().max(60).optional(), condition: ConditionDraft, facts: Facts, expect: z.boolean() });
export type TryCondition = z.infer<typeof TryCondition>;

export const ConditionView = z.object({
  id: z.string(), name: z.string(), inputs: z.array(Input.extend({ canvas: z.string() })),
  /** Null when the formula has parts the canvas can't draw yet; `rows` always reads it. */
  graph: ConditionGraph.nullable(), rows: z.array(z.object({ depth: z.number(), text: z.string() })),
  /** The platform itself uses it, so its inputs stay and it can't be removed. */
  platform: z.boolean(), usedBy: z.array(z.string()),
  examples: z.array(z.object({ example: ConditionExample, result: ConditionResult })),
});
export type ConditionView = z.infer<typeof ConditionView>;

// ── Filters: a named pick from a list, kept as the system's own formula like a condition ──

const Keep = z.array(z.string().max(300)).max(20);
/** An example says who's in the list, by what the test reads, and which of them are kept. */
export const FilterExample = z.object({ name: z.string().trim().min(1).max(100), facts: Facts, keep: Keep });
export type FilterExample = z.infer<typeof FilterExample>;
export const FilterResult = z.object({ got: Keep.nullable(), passes: z.boolean(), items: z.array(z.object({ key: z.string(), words: z.string() })), asked: z.array(Need), need: Need.nullable(), why: z.string().optional() });
export type FilterResult = z.infer<typeof FilterResult>;
export const FilterDraft = z.object({ name: z.string().max(100), inputs: z.array(Input).max(8), list: Value, item: word, test: Test.nullable(), first: z.boolean(), examples: z.array(FilterExample).max(40) });
export type FilterDraft = z.infer<typeof FilterDraft>;
export const SaveFilter = z.object({ filter: FilterDraft, revision: z.number().int().positive() });
export const TryFilter = z.object({ id: z.string().max(60).optional(), filter: FilterDraft, facts: Facts, keep: Keep });
export type TryFilter = z.infer<typeof TryFilter>;
export const FilterView = z.object({
  id: z.string(), name: z.string(), inputs: z.array(Input.extend({ canvas: z.string() })), output: z.object({ name: z.string(), type: z.string() }),
  item: z.string(), first: z.boolean(), list: Value.nullable(), test: Test.nullable(), rows: z.array(z.object({ depth: z.number(), text: z.string() })), usedBy: z.array(z.string()),
  examples: z.array(z.object({ example: FilterExample, result: FilterResult })),
});
export type FilterView = z.infer<typeof FilterView>;

const Path = z.object({ path: z.array(z.string()), label: z.string(), type: z.string(), choices: z.array(z.string()).optional(), maybe: z.boolean().optional() });
const Block = z.object({ fn: z.string(), label: z.string(), group: z.enum(["platform", "condition", "filter", "system"]), inputs: z.array(z.object({ name: z.string(), type: z.string() })), gives: z.string(), maybe: z.boolean().optional(), rolls: z.boolean().optional() });
export const ConditionVocabulary = z.object({
  types: z.array(z.object({ id: z.string(), label: z.string(), canvas: z.string() })),
  facts: z.array(z.object({ fn: z.string(), label: z.string(), inputs: z.array(z.string()), gives: z.enum(["yesno", "number", "list"]), of: z.string().optional() })),
  formulas: z.array(z.object({ fn: z.string(), label: z.string(), inputs: z.array(z.string()), of: z.string().optional(), filter: z.boolean().optional(), first: z.boolean().optional() })),
  paths: z.record(z.string(), z.array(Path)),
  /** What a condition's graph can use as one closed block. */
  blocks: z.array(Block),
});
export type ConditionVocabulary = z.infer<typeof ConditionVocabulary>;
