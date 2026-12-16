import { z } from "zod";

/**
 * U3 (Q4): how many of each thing a world or a campaign holds, by its navigation item, for the side navigation's
 * counts. Rules counts actions and scripts; a world's Characters its professions, a campaign's its characters and
 * professions. An item the scope has no such thing for is left out.
 */
export const AreaCounts = z.record(z.string(), z.number().int().nonnegative());
export type AreaCounts = z.infer<typeof AreaCounts>;
