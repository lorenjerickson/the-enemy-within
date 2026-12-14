import { z } from "zod";
import { EquipSlot } from "./f2c.ts";

/**
 * F3b's contracts: a character's gear (G0a C5; BACKLOG 44). What's in each of its creature's slots, and in each
 * container its contents, as stacks with counts. A campaign character's gear is part of its definition (one of its own
 * values); held items as instances come with the Tavern and play. Zod only; the rules are the engine's (gear.ts).
 */

const Id = z.uuid();

/** Some of one item: how many, and if it's a container, what's in it (stacks again; a container holds only smaller containers). */
export type Stack = { item: string; count: number; contents: Stack[] };
export const Stack: z.ZodType<Stack> = z.lazy(() => z.object({
  item: Id,
  count: z.number().int().min(1).max(9999),
  contents: z.array(Stack).max(200),
}));

/** What's in each slot (a slot not named, or null, is empty). */
export const Gear = z.partialRecord(EquipSlot, Stack.nullable());
export type Gear = z.infer<typeof Gear>;
