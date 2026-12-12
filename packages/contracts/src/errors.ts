import { z } from "zod";

// The API's errors (G0e API-3). Every failed request answers with exactly one of these.
export const ApiError = z.discriminatedUnion("error", [
  // The rules said no: a reason code for code, a sentence for the screen.
  z.object({ error: z.literal("refused"), reason: z.string().min(1), message: z.string().min(1) }),
  // The caller lacks the right.
  z.object({ error: z.literal("forbidden"), message: z.string().min(1) }),
  // Missing, or outside the caller's world: existence is never leaked.
  z.object({ error: z.literal("not-found"), message: z.string().min(1) }),
  // A stale base revision (API-9); or something still in use (G6: `details` says what uses it, MediaInUse).
  z.object({ error: z.literal("conflict"), message: z.string().min(1), current: z.number().int().nonnegative().optional(), details: z.record(z.string(), z.unknown()).optional() }),
  // The run's queue is full or the user's rate is spent (EV8a).
  z.object({ error: z.literal("busy"), message: z.string().min(1), retryAfterSeconds: z.number().int().positive() }),
  // Failed the contract.
  z.object({ error: z.literal("invalid"), message: z.string().min(1), issues: z.array(z.object({ path: z.string(), message: z.string() })) }),
]);
export type ApiError = z.infer<typeof ApiError>;
export type ApiErrorKind = ApiError["error"];
