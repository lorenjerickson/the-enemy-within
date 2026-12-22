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
export const CreateSystem = z.object({ name: z.string().trim().min(1).max(80), from: z.string().min(1).optional() });
export type CreateSystem = z.infer<typeof CreateSystem>;

/** GET /systems/:id: what the system's own view shows (the domain model, read only but for attributes, and the sample character). */
export const SystemView = z.object({
  id: z.string(),
  name: z.string(),
  revision: z.number().int().positive(),
  startedFrom: z.object({ id: z.string(), name: z.string() }).nullable(),
  attributes: z.array(z.object({ name: z.string(), usedBy: z.array(z.string()) })),
  kinds: z.array(z.object({ id: z.string(), platform: z.boolean(), fields: z.array(Field), events: z.array(z.object({ name: z.string(), rules: Count })) })),
  platformEvents: z.array(z.object({ name: z.string(), rules: Count })),
  counts: z.object({ kinds: Count, events: Count, rules: Count, examples: Count }),
  sample: z.object({ attributes: z.array(z.object({ name: z.string(), value: z.number() })), data: z.array(Field) }),
});
export type SystemView = z.infer<typeof SystemView>;

/** PATCH /systems/:id: rename it. */
export const RenameSystem = z.object({ name: z.string().trim().min(1).max(80), revision: z.number().int().positive() });
export type RenameSystem = z.infer<typeof RenameSystem>;

/** PUT /systems/:id/attributes: the attributes in order; one gone is removed or renamed (refused while in use). */
export const SetAttributes = z.object({ attributes: z.array(z.string().max(60)).max(40), revision: z.number().int().positive() });
export type SetAttributes = z.infer<typeof SetAttributes>;
