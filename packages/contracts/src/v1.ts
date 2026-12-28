import { ConditionView, ConditionVocabulary, FilterView, FormulaView } from "./conditions.ts";
import { z } from "zod";

/**
 * V1's API contracts (docs/figma-journeys.md, "V1 in detail"): a system designer's own systems. They start one from
 * nothing or from any system they have access to, change its attributes, and see a sample character built from it.
 */
const Count = z.number().int().nonnegative();
const Field = z.object({ name: z.string(), type: z.string() });

/** GET /systems/mine: one of my systems, newest first. */
export const MySystem = z.object({
  id: z.string(),
  name: z.string(),
  startedFrom: z.object({ id: z.string(), name: z.string() }).nullable(),
  attributes: Count,
  rules: Count,
  updatedAt: z.string(),
});
export type MySystem = z.infer<typeof MySystem>;

/** GET /systems/starting-points: what New system can start from: the shared systems and my own. */
export const StartingPoint = z.object({ id: z.string(), name: z.string(), line: z.string(), mine: z.boolean() });
export type StartingPoint = z.infer<typeof StartingPoint>;

/** POST /systems: a new system, from a starting point's id, or from nothing (`from` left out). */
/** V4a: a system from nothing chooses how it measures (a copy carries its source's). */
export const Measures = z.enum(["imperial", "metric"]);
export const CreateSystem = z.object({ name: z.string().trim().min(1).max(80), from: z.string().min(1).optional(), measures: Measures.optional() });
export type CreateSystem = z.infer<typeof CreateSystem>;

/** GET /systems/:id: what the system's own view shows (the domain model, read only but for attributes, and the sample character). */
import { Diagram } from "./diagram.ts";
export const SystemView = z.object({
  diagram: Diagram.optional(),
  id: z.string(),
  name: z.string(),
  revision: z.number().int().positive(),
  startedFrom: z.object({ id: z.string(), name: z.string() }).nullable(),
  attributes: z.array(z.object({ name: z.string(), usedBy: z.array(z.string()) })),
  kinds: z.array(z.object({
    id: z.string(), name: z.string(), mine: z.boolean(), platform: z.boolean(),
    fields: z.array(Field.extend({ values: z.array(z.string()).optional(), link: z.boolean().optional() })),
    /** V3: each event under its owner's kind, in the system's words, with who takes part and what it carries. */
    events: z.array(z.object({
      name: z.string(), rules: Count, phrase: z.string(), owner: z.string().nullable(),
      roles: z.array(z.object({ role: z.string(), kind: z.string(), optional: z.boolean() })),
      fields: z.array(z.object({ field: z.string(), type: z.string() })),
      written: z.array(z.object({ id: z.string(), name: z.string() })),
    })),
  })),
  platformEvents: z.array(z.object({ name: z.string(), rules: Count })),
  counts: z.object({ kinds: Count, events: Count, rules: Count, examples: Count }),
  sample: z.object({ attributes: z.array(z.object({ name: z.string(), value: z.number() })), data: z.array(Field) }),
  /** V3b: the system's own lists (frame 9): each value with what uses it, the platform's marked; only some are changed now. */
  lists: z.array(z.object({
    id: z.string(), name: z.string(), editable: z.boolean(), platform: z.array(z.string()),
    values: z.array(z.object({ value: z.string(), users: z.array(z.string()) })),
    groups: z.array(z.object({ group: z.string(), from: z.string().optional(), targets: z.array(z.object({ value: z.string(), label: z.string() })) })).optional(),
  })),
  /** The system's lists of plain values, as the canvas draws them: `mine` made there; `editable` ones say what uses each value. */
  enums: z.array(z.object({ id: z.string(), name: z.string(), mine: z.boolean(), editable: z.boolean(), values: z.array(z.object({ value: z.string(), users: z.array(z.string()) })) })),
  /** The system's named yes/no tests, and what one can be built from. */
  conditions: z.array(ConditionView),
  /** Its named picks from a list. */
  filters: z.array(FilterView),
  /** Its drawn formulas: what something comes to, worked out from what it's given. */
  formulas: z.array(FormulaView),
  vocabulary: ConditionVocabulary,
  /** V4a: how the system measures: its distances and weights, predefined from the choice, and one token's space (its own). */
  measurement: z.object({
    measures: Measures, unit: z.string(), weightUnit: z.string(), tokenSpace: z.number().nullable(),
    distances: z.array(z.object({ name: z.string(), unit: z.string(), base: z.number() })),
    weights: z.array(z.object({ name: z.string(), unit: z.string(), base: z.number() })),
  }),
  /** V2: the rules written in the designer's words, each with the event it reacts to and whether all its examples pass. */
  written: z.array(z.object({ id: z.string(), name: z.string(), when: z.string(), examples: Count, passing: Count })),
  /** Every rule the system holds: its name and the entity events that trigger it. `written` ones open in their own editor. */
  /** The rules drawn on the canvas, by their handler card: null when it runs in play, else the block in the way and why. */
  drawn: z.array(z.object({ card: z.string(), problem: z.object({ card: z.string(), words: z.string() }).nullable(), note: z.string().optional() })).default([]),
  rules: z.array(z.object({ id: z.string(), name: z.string(), written: z.boolean(), when: z.array(z.object({ entity: z.string(), event: z.string() })) })),
});
export type SystemView = z.infer<typeof SystemView>;

/** PATCH /systems/:id: rename it. */
export const RenameSystem = z.object({ name: z.string().trim().min(1).max(80), revision: z.number().int().positive() });
export type RenameSystem = z.infer<typeof RenameSystem>;

/** PUT /systems/:id/lists/:list: a list's values in order (V3b); one gone is removed or renamed (refused while in use). */
export const SetListValues = z.object({ values: z.array(z.string().max(60)).max(60), revision: z.number().int().positive() });
export type SetListValues = z.infer<typeof SetListValues>;

/** PUT /systems/:id/measurement: imperial or metric (V4a); PUT /systems/:id/token-space: one token's space, in its unit. */
export const SetMeasurement = z.object({ measures: Measures, revision: z.number().int().positive() });
export type SetMeasurement = z.infer<typeof SetMeasurement>;
export const SetTokenSpace = z.object({ value: z.number().finite(), revision: z.number().int().positive() });
export type SetTokenSpace = z.infer<typeof SetTokenSpace>;

/** PUT /systems/:id/attributes: the attributes in order; one gone is removed or renamed (refused while in use). */
export const SetAttributes = z.object({ attributes: z.array(z.string().max(60)).max(40), revision: z.number().int().positive() });
export type SetAttributes = z.infer<typeof SetAttributes>;

// ── V2: one rule from a sentence, its examples, the sandbox ─────────────────────────────────────────────────────

const Operand = z.union([z.object({ event: z.string() }), z.object({ character: z.string() }), z.object({ number: z.number().int().min(-999).max(999) }), z.object({ thing: z.string(), value: z.string() }), z.object({ choice: z.string().min(1).max(30) })]);
/** A rule as built from choices (frame 4). */
export const Sentence = z.object({
  name: z.string().trim().min(1).max(80),
  when: z.string().min(1),
  who: z.string().min(1),
  if: z.object({ left: Operand, is: z.enum(["more", "less", "equal", "atLeast", "atMost", "is", "isNot"]), right: Operand }).optional(),
  change: z.object({ value: z.string().min(1), way: z.enum(["lose", "gain", "becomes"]), amount: Operand }),
  told: z.string().max(300).optional(),
});
export type Sentence = z.infer<typeof Sentence>;
export const SaveRule = z.object({ sentence: Sentence, revision: z.number().int().positive() });
export type SaveRule = z.infer<typeof SaveRule>;

export const Given = z.object({ character: z.string().trim().min(1).max(40), kind: z.string().max(30).optional(), values: z.record(z.string(), z.number().int()).optional(), health: z.number().int().min(0).max(999).optional() });
export const Example = z.object({
  name: z.string().trim().min(1).max(120),
  given: z.array(Given).min(1).max(4),
  when: z.object({ event: z.string(), with: z.record(z.string(), z.union([z.string(), z.number()])) }),
  then: z.array(z.union([z.object({ value: z.string(), of: z.string(), is: z.number() }), z.object({ told: z.string() })])).min(1),
});
export type Example = z.infer<typeof Example>;
export const SaveExample = z.object({ example: Example, revision: z.number().int().positive() });

export const ExampleResult = z.object({ name: z.string(), passes: z.boolean(), expected: z.array(z.string()), got: z.array(z.string()), ran: z.boolean(), why: z.string().optional(), reads: z.string().optional() });
export type ExampleResult = z.infer<typeof ExampleResult>;

/** GET /systems/:id/rules/:rule: the rule's view (frame 4) and its examples with their results (frame 5). */
export const RuleView = z.object({
  system: z.object({ id: z.string(), name: z.string(), revision: z.number() }),
  id: z.string(),
  sentence: Sentence,
  words: z.array(z.string()),
  /** V3: the event it reacts to, in the system's words. */
  phrase: z.string(),
  script: z.string(),
  scope: z.object({
    roles: z.array(z.object({ name: z.string(), kind: z.string(), optional: z.boolean() })),
    fields: z.array(z.object({ name: z.string(), type: z.string(), number: z.boolean(), list: z.string().optional(), choices: z.array(z.string()).optional() })),
    holds: z.array(z.string()),
    who: z.string(),
    others: z.array(z.object({ role: z.string(), kind: z.string(), numbers: z.array(z.string()) })),
  }),
  examples: z.array(z.object({ example: Example, result: ExampleResult })),
});
export type RuleView = z.infer<typeof RuleView>;

/** GET /systems/:id/write?when=&who=: what a new rule on an event can use. */
export const RuleStart = z.object({ system: z.object({ id: z.string(), name: z.string(), revision: z.number() }), when: z.string(), who: z.string(), scope: RuleView.shape.scope, phrase: z.string() });
export type RuleStart = z.infer<typeof RuleStart>;

/** POST /systems/:id/sandbox/happen: something made to happen to sample characters; nothing is kept. */
export const Happen = z.object({ given: z.array(Given).min(1).max(4), event: z.string(), with: z.record(z.string(), z.union([z.string(), z.number()])) });
export type Happen = z.infer<typeof Happen>;
export const Happened = z.object({
  log: z.array(z.object({ event: z.string(), words: z.string(), told: z.object({ who: z.string(), words: z.string() }).optional(), rule: z.string().optional(), ruleName: z.string().optional() })),
  things: z.array(z.object({ name: z.string(), values: z.record(z.string(), z.number()), health: z.number() })),
  refused: z.string().nullable(),
});
export type Happened = z.infer<typeof Happened>;

// ── V3: a kind of my own, its data, and what can happen to it ──────────────────────────────────────────────────

export const AddKind = z.object({ name: z.string().trim().min(1).max(30), revision: z.number().int().positive() });
export const FieldIn = z.object({ name: z.string().trim().min(1).max(30), type: z.string().min(1), values: z.array(z.string().max(30)).max(20).optional() });
export type FieldIn = z.infer<typeof FieldIn>;
export const SetFields = z.object({ fields: z.array(FieldIn).max(40), revision: z.number().int().positive() });
export const EventIn = z.object({
  phrase: z.string().trim().min(1).max(80),
  owner: z.object({ role: z.string().min(1).max(30), kind: z.string().min(1) }),
  others: z.array(z.object({ role: z.string().min(1).max(30), kind: z.string().min(1), optional: z.boolean().optional() })).max(6),
  fields: z.array(z.object({ name: z.string().trim().min(1).max(30), type: z.enum(["int", "text", "bool"]) })).max(12),
});
export type EventIn = z.infer<typeof EventIn>;
export const SaveEvent = z.object({ event: EventIn, revision: z.number().int().positive() });
export const SetPhrase = z.object({ phrase: z.string().trim().min(1).max(80), revision: z.number().int().positive() });
